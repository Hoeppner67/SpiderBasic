import { init } from '../vendor/sqlcipher-wasm/lib/sqlite-api.mjs';

export function createAdapter(load = init) {
  const codes = Object.freeze({
    notInitialized: 1, initialization: 2, invalidDatabase: 3, closedDatabase: 4,
    parameter: 5, missingParameter: 6, column: 7, noQuery: 8, noRow: 9,
    sql: 10, unsupported: 11, type: 12, transaction: 13, internal: 14
  });
  class AdapterError extends Error {
    constructor(code, message) {
      super(message);
      this.code = code;
    }
  }
  const problem = (code, message) => new AdapterError(code, message);
  let state = 0;
  let sqlite;
  let error = '';
  let errorCode = 0;
  const databases = new Map();

  function failure(exception, code = codes.internal) {
    error = exception instanceof Error ? exception.message : String(exception);
    errorCode = exception instanceof AdapterError ? exception.code : code;
    return 0;
  }

  function execute(operation) {
    error = '';
    errorCode = 0;
    try {
      return operation();
    } catch (exception) {
      return failure(exception);
    }
  }

  function entry(id) {
    if (!Number.isSafeInteger(id) || id < 0 || id > 2147483647) throw problem(codes.invalidDatabase, 'Ungültige Datenbankkennung.');
    if (!databases.has(id)) throw problem(codes.closedDatabase, 'Datenbankkennung ist nicht geöffnet oder bereits geschlossen.');
    return databases.get(id);
  }

  function currentRow(current) {
    if (!current.result) throw problem(codes.noQuery, 'Keine aktive Abfrage.');
    if (current.index < 0 || current.index >= current.result.rows.length) throw problem(codes.noRow, 'Keine aktuelle Zeile.');
    return current.result.rows[current.index];
  }

  function valueAt(current, index) {
    const row = currentRow(current);
    if (!Number.isInteger(index) || index < 0 || index >= row.length) throw problem(codes.column, 'Ungültiger Spaltenindex.');
    return row[index];
  }

  function setParameter(id, index, value) {
    const current = entry(id);
    if (!Number.isSafeInteger(index) || index < 0 || index > 999) throw problem(codes.parameter, 'Ungültiger Parameterindex.');
    current.params.set(index, value);
    return 1;
  }

  function closeOne(id) {
    const current = entry(id);
    current.db.close();
    databases.delete(id);
    sqlite.module.FS.unlink(current.path);
  }

  function run(db, sql, params, wantsRows) {
    const module = sqlite.module;
    const sqlPtr = module.allocateUTF8(sql);
    const stmtPtr = module._malloc(4);
    const tailPtr = module._malloc(4);
    let stmt = 0;
    try {
      if (!sqlPtr || !stmtPtr || !tailPtr) throw problem(codes.internal, 'Speicher für SQL-Vorbereitung nicht verfügbar.');
      const rc = module._sqlite3_prepare_v2(db.dbPtr, sqlPtr, -1, stmtPtr, tailPtr);
      if (rc !== 0) throw problem(codes.sql, `SQL-Vorbereitung fehlgeschlagen: ${db.getErrorMessage()}`);
      stmt = module.getValue(stmtPtr, 'i32');
      if (!stmt) throw problem(codes.sql, 'Leere SQL-Anweisung.');
      if (module.UTF8ToString(module.getValue(tailPtr, 'i32')).trim()) {
        throw problem(codes.unsupported, 'Nur eine SQL-Anweisung pro Aufruf wird unterstützt.');
      }
      const count = module._sqlite3_bind_parameter_count(stmt);
      if (Array.from(params.keys()).some(index => index >= count)) {
        throw problem(codes.parameter, `Parameteranzahl oder -indizes stimmen nicht: erwartet ${count}.`);
      }
      if (params.size !== count || Array.from({ length: count }, (_, i) => params.has(i)).includes(false)) {
        throw problem(codes.missingParameter, `Parameteranzahl oder -indizes stimmen nicht: erwartet ${count}.`);
      }
      const columnCount = module._sqlite3_column_count(stmt);
      if (wantsRows ? columnCount === 0 : columnCount !== 0) {
        throw problem(codes.sql, wantsRows ? 'Abfrage liefert keine Spalten.' : 'Update darf keine Zeilen liefern.');
      }
      const values = Array.from({ length: count }, (_, i) => params.get(i));
      db.bindParameters(stmt, values.map(value => value && value.float === true ? value.value : value));
      for (let i = 0; i < values.length; i++) {
        if (values[i] && values[i].float === true) {
          if (module._sqlite3_bind_double(stmt, i + 1, values[i].value) !== 0) {
            throw problem(codes.parameter, `Parameterbindung fehlgeschlagen: ${db.getErrorMessage()}`);
          }
        }
      }
      const names = Array.from({ length: columnCount }, (_, i) => {
        const pointer = module._sqlite3_column_name(stmt, i);
        if (!pointer) throw problem(codes.internal, 'Spaltenname konnte nicht gelesen werden.');
        return module.UTF8ToString(pointer);
      });
      const rows = [];
      while (true) {
        const step = module._sqlite3_step(stmt);
        if (step === 101) break;
        if (step !== 100) throw problem(codes.sql, `SQL-Ausführung fehlgeschlagen: ${db.getErrorMessage()}`);
        rows.push(Array.from({ length: columnCount }, (_, i) => {
          const storageClass = module._sqlite3_column_type(stmt, i);
          return { ...db.readTypedValue(stmt, i), storageClass };
        }));
      }
      return { names, rows };
    } finally {
      if (stmt) module._sqlite3_finalize(stmt);
      module._free(tailPtr);
      module._free(stmtPtr);
      module._free(sqlPtr);
    }
  }

  return Object.freeze({
    startInitialize() {
      return execute(() => {
        if (state !== 0) throw problem(codes.initialization, 'Initialisierung wurde bereits gestartet.');
        state = 1;
        Promise.resolve().then(load).then(value => {
          sqlite = value;
          state = 2;
        }, exception => {
          failure(exception, codes.initialization);
          state = 3;
        });
        return 1;
      });
    },
    isReady: () => state === 2 ? 1 : 0,
    initializeStatus: () => state,
    error: () => error,
    errorCode: () => errorCode,
    open(id, buffer) {
      return execute(() => {
        if (state !== 2) throw problem(state === 3 ? codes.initialization : codes.notInitialized, 'SQLCipher ist nicht initialisiert.');
        if (buffer !== 0) throw problem(codes.unsupported, 'Datenbankpuffer werden nicht unterstützt.');
        const automatic = id === -1;
        if (automatic) {
          id = 100000;
          while (databases.has(id) && id < 2147483647) id++;
        }
        if (!Number.isSafeInteger(id) || id < 0 || id > 2147483647) throw problem(codes.invalidDatabase, 'Ungültige Datenbankkennung.');
        if (databases.has(id)) throw problem(codes.invalidDatabase, 'Datenbankkennung ist bereits geöffnet.');
        const path = `/phase042-${id}.db`;
        const fs = sqlite.module.FS;
        if (fs.analyzePath(path).exists) throw new Error('Temporäre Datenbankdatei existiert bereits.');
        if (!globalThis.crypto?.getRandomValues) throw new Error('Sichere Zufallsquelle fehlt.');
        const key = crypto.getRandomValues(new Uint8Array(32));
        let db;
        try {
          db = sqlite.open(path);
          const hex = Array.from(key, byte => byte.toString(16).padStart(2, '0')).join('');
          db.exec(`PRAGMA key = "x'${hex}'"`);
          db.query('SELECT count(*) FROM sqlite_master');
          if (!db.query('PRAGMA cipher_version')[0]?.cipher_version) {
            throw new Error('SQLCipher-Version nicht verfügbar.');
          }
          db.exec('CREATE TABLE phase042_key_probe(value INTEGER); DROP TABLE phase042_key_probe');
          const bytes = fs.readFile(path);
          const plainHeader = new TextEncoder().encode('SQLite format 3\0');
          if (bytes.length < 16 || plainHeader.every((byte, index) => bytes[index] === byte)) {
            throw new Error('Verschlüsselung nicht bestätigt.');
          }
          databases.set(id, { db, path, params: new Map(), result: null, index: -1, affected: 0 });
          return automatic ? id : 1;
        } catch {
          if (db) db.close();
          if (fs.analyzePath(path).exists) fs.unlink(path);
          throw new Error('Verschlüsselte Datenbank konnte nicht initialisiert werden.');
        } finally {
          key.fill(0);
        }
      });
    },
    close(id) {
      return execute(() => {
        if (state !== 2) throw problem(state === 3 ? codes.initialization : codes.notInitialized, 'SQLCipher ist nicht initialisiert.');
        if (id === -1) {
          for (const databaseId of databases.keys()) closeOne(databaseId);
        } else {
          closeOne(id);
        }
        return 1;
      });
    },
    isOpen(id) {
      error = '';
      errorCode = 0;
      return databases.has(id) ? 1 : 0;
    },
    setString(id, index, value) {
      return execute(() => {
        if (typeof value !== 'string') throw problem(codes.parameter, 'Ungültiger Textparameter.');
        return setParameter(id, index, value);
      });
    },
    setLong(id, index, value) {
      return execute(() => {
        if (!Number.isInteger(value) || value < -2147483648 || value > 2147483647) throw problem(codes.parameter, 'Ungültiger Ganzzahlparameter.');
        return setParameter(id, index, value);
      });
    },
    setQuad(id, index, value) {
      return execute(() => {
        if (!Number.isSafeInteger(value)) throw problem(codes.type, 'Quad ist nicht verlustfrei darstellbar.');
        return setParameter(id, index, value);
      });
    },
    setDouble(id, index, value) {
      return execute(() => {
        if (typeof value !== 'number' || !Number.isFinite(value)) throw problem(codes.type, 'Ungültiger Gleitkommaparameter.');
        return setParameter(id, index, { float: true, value });
      });
    },
    setFloat(id, index, value) {
      return execute(() => {
        if (typeof value !== 'number' || !Number.isFinite(value) || !Number.isFinite(Math.fround(value))) {
          throw problem(codes.type, 'Ungültiger Floatparameter.');
        }
        return setParameter(id, index, { float: true, value: Math.fround(value) });
      });
    },
    setNull(id, index) {
      return execute(() => setParameter(id, index, null));
    },
    update(id, sql) {
      return execute(() => {
        const current = entry(id);
        const params = current.params;
        current.params = new Map();
        run(current.db, sql, params, false);
        current.affected = current.db.getChanges();
        return 1;
      });
    },
    query(id, sql, flags = 0) {
      return execute(() => {
        const current = entry(id);
        const params = current.params;
        current.params = new Map();
        current.result = null;
        current.index = -1;
        if (flags !== 0 && flags !== 1) throw problem(codes.unsupported, 'Nicht unterstützte Cursoroption.');
        current.result = run(current.db, sql, params, true);
        return 1;
      });
    },
    affectedRows(id) {
      return execute(() => entry(id).affected);
    },
    firstRow(id) {
      return execute(() => {
        const current = entry(id);
        if (!current.result) throw problem(codes.noQuery, 'Keine aktive Abfrage.');
        current.index = 0;
        return current.result.rows.length > 0 ? 1 : 0;
      });
    },
    nextRow(id) {
      return execute(() => {
        const current = entry(id);
        if (!current.result) throw problem(codes.noQuery, 'Keine aktive Abfrage.');
        if (current.index < current.result.rows.length) current.index++;
        return current.index < current.result.rows.length ? 1 : 0;
      });
    },
    previousRow(id) {
      return execute(() => {
        const current = entry(id);
        if (!current.result) throw problem(codes.noQuery, 'Keine aktive Abfrage.');
        if (current.index >= 0) current.index--;
        return current.index >= 0 && current.index < current.result.rows.length ? 1 : 0;
      });
    },
    finishQuery(id) {
      return execute(() => {
        const current = entry(id);
        if (!current.result) throw problem(codes.noQuery, 'Keine aktive Abfrage.');
        current.result = null;
        current.index = -1;
        return 1;
      });
    },
    columns(id) {
      return execute(() => {
        const current = entry(id);
        currentRow(current);
        return current.result.names.length;
      });
    },
    columnName(id, index) {
      error = '';
      errorCode = 0;
      try {
        const current = entry(id);
        valueAt(current, index);
        return current.result.names[index];
      } catch (exception) {
        failure(exception);
        return '';
      }
    },
    columnIndex(id, name) {
      error = '';
      errorCode = 0;
      try {
        const current = entry(id);
        currentRow(current);
        if (typeof name !== 'string') throw problem(codes.column, 'Ungültiger Spaltenname.');
        const index = current.result.names.indexOf(name);
        if (index < 0) throw problem(codes.column, 'Spaltenname nicht gefunden.');
        return index;
      } catch (exception) {
        failure(exception);
        return -1;
      }
    },
    columnType(id, index) {
      return execute(() => valueAt(entry(id), index).storageClass);
    },
    checkNull(id, index) {
      return execute(() => valueAt(entry(id), index).type === 'null' ? 1 : 0);
    },
    getString(id, column) {
      error = '';
      errorCode = 0;
      try {
        const value = valueAt(entry(id), column);
        if (value.type !== 'string') throw problem(codes.type, 'Spalte enthält keinen Text.');
        return value.value;
      } catch (exception) {
        failure(exception);
        return '';
      }
    },
    getLong(id, column) {
      return execute(() => {
        const value = valueAt(entry(id), column);
        if (value.type !== 'number' || !Number.isInteger(value.value) || value.value < -2147483648 || value.value > 2147483647) {
          throw problem(codes.type, 'Spalte enthält keine 32-Bit-Ganzzahl.');
        }
        return value.value;
      });
    },
    getQuad(id, index) {
      return execute(() => {
        const value = valueAt(entry(id), index);
        if (value.storageClass !== 1 || value.type !== 'number' || !Number.isSafeInteger(value.value)) {
          throw problem(codes.type, 'Quad ist nicht verlustfrei darstellbar.');
        }
        return value.value;
      });
    },
    getDouble(id, index) {
      return execute(() => {
        const value = valueAt(entry(id), index);
        if (value.type !== 'number' || !Number.isFinite(value.value)) throw problem(codes.type, 'Spalte enthält keine darstellbare Zahl.');
        return value.value;
      });
    },
    getFloat(id, index) {
      return execute(() => {
        const value = valueAt(entry(id), index);
        if (value.type !== 'number' || !Number.isFinite(value.value) || !Number.isFinite(Math.fround(value.value))) {
          throw problem(codes.type, 'Spalte enthält keinen darstellbaren Float.');
        }
        return Math.fround(value.value);
      });
    },
    isTransactionActive(id) {
      return execute(() => sqlite.module._sqlite3_get_autocommit(entry(id).db.dbPtr) === 0 ? 1 : 0);
    },
    beginTransaction(id) {
      const result = this.update(id, 'BEGIN');
      if (!result && errorCode === codes.sql) errorCode = codes.transaction;
      return result;
    },
    commitTransaction(id) {
      const result = this.update(id, 'COMMIT');
      if (!result && errorCode === codes.sql) errorCode = codes.transaction;
      return result;
    },
    rollbackTransaction(id) {
      const result = this.update(id, 'ROLLBACK');
      if (!result && errorCode === codes.sql) errorCode = codes.transaction;
      return result;
    }
  });
}
