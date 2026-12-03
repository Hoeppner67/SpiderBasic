const FORMAT_VERSION = 1;
const MIN_PASSPHRASE_BYTES = 12;
const MAX_PASSPHRASE_BYTES = 1024;
const SQLITE_OK = 0;
const SQLITE_ROW = 100;
const SQLITE_DONE = 101;
const SQLITE_INTEGER = 1;
const SQLITE_FLOAT = 2;
const SQLITE_TEXT = 3;
const SQLITE_BLOB = 4;
const SQLITE_NULL = 5;
const SQLITE_TRANSIENT = -1;
const encoder = new TextEncoder();
const fileHeader = encoder.encode('SQLite format 3\0');
const managedSnapshotModules = new WeakSet();

function assertDataId(dataId) {
  if (typeof dataId !== 'string' || !/^[A-Za-z0-9._-]{1,128}$/.test(dataId)) {
    throw new TypeError('dataId must contain 1-128 ASCII letters, digits, dots, underscores, or hyphens.');
  }
}

function assertBytes(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.byteLength === 0) {
    throw new TypeError('Snapshot bytes must be a non-empty Uint8Array.');
  }
}

function toHex(bytes) {
  return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
}

function equalBytes(left, right) {
  if (left.byteLength !== right.byteLength) return false;
  for (let index = 0; index < left.byteLength; index++) {
    if (left[index] !== right[index]) return false;
  }
  return true;
}

async function digest(bytes) {
  return toHex(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)));
}

export class Phase0442Database {
  constructor(module, dbPtr) {
    this.module = module;
    this.dbPtr = dbPtr;
    this.closed = false;
  }

  getErrorMessage() {
    const pointer = this.module._sqlite3_errmsg(this.dbPtr);
    return pointer ? this.module.UTF8ToString(pointer) : 'Unknown SQLite error';
  }

  exec(sql, parameters = []) {
    this.run(sql, parameters, false);
  }

  query(sql, parameters = []) {
    return this.run(sql, parameters, true);
  }

  run(sql, parameters, wantsRows) {
    if (this.closed) throw new Error('Database is closed.');
    if (typeof sql !== 'string' || !Array.isArray(parameters)) {
      throw new TypeError('SQL and parameter values have invalid types.');
    }

    const module = this.module;
    let sqlPointer = 0;
    let statementPointer = 0;
    let tailPointer = 0;
    let statement = 0;
    let failure;
    let rows = [];

    try {
      sqlPointer = module.allocateUTF8(sql);
      statementPointer = module._malloc(4);
      tailPointer = module._malloc(4);
      if (!sqlPointer || !statementPointer || !tailPointer) {
        throw new Error('Unable to allocate SQL statement memory.');
      }
      const prepareResult = module._sqlite3_prepare_v2(this.dbPtr, sqlPointer, -1, statementPointer, tailPointer);
      if (prepareResult !== SQLITE_OK) {
        throw new Error(`SQL prepare failed: ${this.getErrorMessage()}`);
      }
      statement = module.getValue(statementPointer, 'i32');
      if (!statement) throw new Error('SQL statement is empty.');
      const tail = module.getValue(tailPointer, 'i32');
      if (tail && module.UTF8ToString(tail).trim()) {
        throw new Error('Only one SQL statement is allowed per call.');
      }

      const parameterCount = module._sqlite3_bind_parameter_count(statement);
      if (parameters.length !== parameterCount) {
        throw new Error(`Expected ${parameterCount} SQL parameters, received ${parameters.length}.`);
      }
      for (let index = 0; index < parameters.length; index++) {
        const value = parameters[index];
        const parameter = index + 1;
        let result;
        if (value === null) {
          result = module._sqlite3_bind_null(statement, parameter);
        } else if (typeof value === 'string') {
          const valuePointer = module.allocateUTF8(value);
          if (!valuePointer) throw new Error('Unable to allocate SQL text parameter.');
          try {
            result = module._sqlite3_bind_text(
              statement, parameter, valuePointer, module.lengthBytesUTF8(value), SQLITE_TRANSIENT
            );
          } finally {
            module._free(valuePointer);
          }
        } else if (value instanceof Uint8Array) {
          const valuePointer = module._malloc(Math.max(value.byteLength, 1));
          if (!valuePointer) throw new Error('Unable to allocate SQL BLOB parameter.');
          try {
            if (value.byteLength > 0) module.HEAPU8.set(value, valuePointer);
            result = module._sqlite3_bind_blob(
              statement, parameter, valuePointer, value.byteLength, SQLITE_TRANSIENT
            );
          } finally {
            module._free(valuePointer);
          }
        } else if (typeof value === 'number' && Number.isFinite(value)) {
          result = Number.isSafeInteger(value)
            ? module._sqlite3_bind_int64(statement, parameter, BigInt(value))
            : module._sqlite3_bind_double(statement, parameter, value);
        } else {
          throw new TypeError(`Unsupported SQL parameter type: ${typeof value}.`);
        }
        if (result !== SQLITE_OK) throw new Error(`SQL parameter binding failed: ${this.getErrorMessage()}`);
      }

      const columnCount = module._sqlite3_column_count(statement);
      if (!wantsRows && columnCount !== 0) {
        throw new Error('SQL execution unexpectedly returned rows.');
      }
      const names = Array.from({ length: columnCount }, (_, index) => {
        const pointer = module._sqlite3_column_name(statement, index);
        return pointer ? module.UTF8ToString(pointer) : '';
      });
      rows = [];
      while (true) {
        const stepResult = module._sqlite3_step(statement);
        if (stepResult === SQLITE_DONE) break;
        if (stepResult !== SQLITE_ROW) throw new Error(`SQL execution failed: ${this.getErrorMessage()}`);
        rows.push(Object.fromEntries(names.map((name, index) => {
          const storageClass = module._sqlite3_column_type(statement, index);
          if (storageClass === SQLITE_NULL) return [name, null];
          if (storageClass === SQLITE_BLOB) {
            const pointer = module._sqlite3_column_blob(statement, index);
            const length = module._sqlite3_column_bytes(statement, index);
            return [name, module.HEAPU8.slice(pointer, pointer + length)];
          }
          if (storageClass === SQLITE_INTEGER || storageClass === SQLITE_FLOAT || storageClass === SQLITE_TEXT) {
            const pointer = module._sqlite3_column_text(statement, index);
            return [name, pointer ? module.UTF8ToString(pointer) : ''];
          }
          throw new Error(`Unsupported SQLite storage class: ${storageClass}.`);
        })));
      }
    } catch (error) {
      failure = error;
    } finally {
      try {
        if (statement) {
          const finalizeResult = module._sqlite3_finalize(statement);
          if (finalizeResult !== SQLITE_OK) {
            const finalizeError = new Error(`SQL finalize failed with ${finalizeResult}: ${this.getErrorMessage()}`);
            failure = failure
              ? new AggregateError([failure, finalizeError], 'SQL execution and statement finalization both failed.')
              : finalizeError;
          }
        }
      } catch (error) {
        failure = failure
          ? new AggregateError([failure, error], 'SQL execution and statement finalization both failed.')
          : error;
      } finally {
        if (tailPointer) module._free(tailPointer);
        if (statementPointer) module._free(statementPointer);
        if (sqlPointer) module._free(sqlPointer);
      }
    }

    if (failure) throw failure;
    return wantsRows ? rows : undefined;
  }
}

export function createPhase0442Api(module) {
  for (const name of [
    '_malloc', '_free', '_sqlite3_open', '_sqlite3_errmsg', '_sqlite3_prepare_v2',
    '_sqlite3_step', '_sqlite3_finalize', '_sqlite3_bind_parameter_count',
    '_sqlite3_bind_null', '_sqlite3_bind_text', '_sqlite3_bind_int64',
    '_sqlite3_bind_double', '_sqlite3_bind_blob', '_sqlite3_column_count',
    '_sqlite3_column_name', '_sqlite3_column_type', '_sqlite3_column_text',
    '_sqlite3_column_blob', '_sqlite3_column_bytes', '_sqlite3_get_autocommit',
    '_phase0442_set_key', '_phase0442_install_authorizer',
    '_phase0442_transaction_state', '_phase0442_open_statement_count',
    '_phase0442_close'
  ]) {
    if (typeof module?.[name] !== 'function') {
      throw new Error(`Phase 0.4.4.2 WASM export is missing: ${name}`);
    }
  }
  for (const name of ['allocateUTF8', 'getValue', 'UTF8ToString', 'lengthBytesUTF8']) {
    if (typeof module?.[name] !== 'function') {
      throw new Error(`Phase 0.4.4.2 WASM runtime method is missing: ${name}`);
    }
  }
  if (!(module.HEAPU8 instanceof Uint8Array) || !module.FS ||
      typeof module.FS.analyzePath !== 'function' || typeof module.FS.readFile !== 'function' ||
      typeof module.FS.writeFile !== 'function' || typeof module.FS.unlink !== 'function') {
    throw new Error('Phase 0.4.4.2 WASM filesystem or memory view is unavailable.');
  }

  return Object.freeze({
    module,
    open(filename) {
      if (typeof filename !== 'string' || filename.length === 0) {
        throw new TypeError('Database filename must be a non-empty string.');
      }
      const filenamePointer = module.allocateUTF8(filename);
      const databasePointer = module._malloc(4);
      if (!filenamePointer || !databasePointer) {
        if (filenamePointer) module._free(filenamePointer);
        if (databasePointer) module._free(databasePointer);
        throw new Error('Unable to allocate database-open memory.');
      }
      try {
        const result = module._sqlite3_open(filenamePointer, databasePointer);
        const dbPtr = module.getValue(databasePointer, 'i32');
        if (result !== SQLITE_OK || !dbPtr) {
          if (dbPtr) {
            const closeResult = module._phase0442_close(dbPtr);
            if (closeResult !== SQLITE_OK) {
              throw new Error(`Database open failed (${result}) and cleanup close failed (${closeResult}).`);
            }
          }
          throw new Error(`Database open failed with result ${result}.`);
        }
        return new Phase0442Database(module, dbPtr);
      } finally {
        module._free(databasePointer);
        module._free(filenamePointer);
      }
    }
  });
}

function verifyRecord(record, dataId, generation, expectedDigest) {
  if (!record || record.dataId !== dataId || record.generation !== generation ||
      record.formatVersion !== FORMAT_VERSION || typeof record.digest !== 'string' ||
      !/^[0-9a-f]{64}$/.test(record.digest) ||
      !(record.bytes instanceof ArrayBuffer) || record.bytes.byteLength === 0) {
    throw new Error('Stored snapshot metadata is invalid.');
  }
  if (expectedDigest !== undefined && record.digest !== expectedDigest) {
    throw new Error('Snapshot and IndexedDB head metadata do not match.');
  }
}

export class IndexedDbSnapshotStore {
  constructor({ indexedDB = globalThis.indexedDB, databaseName = 'spiderbasic-phase0442' } = {}) {
    if (!indexedDB) throw new Error('IndexedDB is unavailable.');
    this.indexedDB = indexedDB;
    this.databaseName = databaseName;
    this.database = null;
    this.opening = null;
  }

  async open() {
    if (this.database) return this.database;
    if (this.opening) return this.opening;

    this.opening = new Promise((resolve, reject) => {
      const request = this.indexedDB.open(this.databaseName, 1);
      let blocked = false;
      request.onupgradeneeded = () => {
        const database = request.result;
        if (!database.objectStoreNames.contains('snapshots')) {
          database.createObjectStore('snapshots', { keyPath: ['dataId', 'generation'] });
        }
        if (!database.objectStoreNames.contains('heads')) {
          database.createObjectStore('heads', { keyPath: 'dataId' });
        }
      };
      request.onerror = () => reject(request.error || new Error('Unable to open IndexedDB.'));
      request.onblocked = () => {
        blocked = true;
        reject(new Error('IndexedDB upgrade is blocked by another open connection.'));
      };
      request.onsuccess = () => {
        const database = request.result;
        if (blocked) {
          database.close();
          return;
        }
        database.onversionchange = () => {
          database.close();
          if (this.database === database) this.database = null;
        };
        this.database = database;
        resolve(database);
      };
    }).finally(() => {
      this.opening = null;
    });

    return this.opening;
  }

  async save(dataId, bytes) {
    assertDataId(dataId);
    assertBytes(bytes);
    const snapshotBytes = bytes.slice();
    const digestBytes = new Uint8Array(await crypto.subtle.digest('SHA-256', snapshotBytes));
    const snapshotDigest = toHex(digestBytes);
    const database = await this.open();

    const generation = await new Promise((resolve, reject) => {
      let candidate;
      let failure;
      const transaction = database.transaction(['snapshots', 'heads'], 'readwrite');
      const snapshots = transaction.objectStore('snapshots');
      const heads = transaction.objectStore('heads');
      const headRequest = heads.get(dataId);

      headRequest.onerror = () => {
        failure = headRequest.error || new Error('Unable to read the current snapshot head.');
        transaction.abort();
      };
      headRequest.onsuccess = () => {
        const head = headRequest.result;
        if (head && (!Number.isSafeInteger(head.generation) || head.generation < 1 ||
            !Number.isSafeInteger(head.highWater) || head.highWater < head.generation ||
            head.formatVersion !== FORMAT_VERSION || typeof head.digest !== 'string' ||
            !/^[0-9a-f]{64}$/.test(head.digest))) {
          failure = new Error('Stored snapshot head is invalid.');
          transaction.abort();
          return;
        }
        const highWater = head ? Math.max(head.highWater, head.generation) : 0;
        if (highWater >= Number.MAX_SAFE_INTEGER) {
          failure = new Error('Snapshot generation limit reached.');
          transaction.abort();
          return;
        }

        candidate = highWater + 1;
        const record = {
          dataId,
          generation: candidate,
          formatVersion: FORMAT_VERSION,
          digest: snapshotDigest,
          bytes: snapshotBytes.buffer.slice(0)
        };
        const putRequest = snapshots.put(record);
        putRequest.onerror = () => {
          failure = putRequest.error || new Error('Unable to write the snapshot record.');
          transaction.abort();
        };
        putRequest.onsuccess = () => {
          const readback = snapshots.get([dataId, candidate]);
          readback.onerror = () => {
            failure = readback.error || new Error('Unable to verify the written snapshot.');
            transaction.abort();
          };
          readback.onsuccess = () => {
            try {
              const stored = readback.result;
              verifyRecord(stored, dataId, candidate, snapshotDigest);
              const storedBytes = new Uint8Array(stored.bytes);
              if (!equalBytes(storedBytes, snapshotBytes)) {
                throw new Error('IndexedDB transaction read-back does not match the snapshot.');
              }
              heads.put({
                dataId,
                generation: candidate,
                highWater: candidate,
                digest: snapshotDigest,
                formatVersion: FORMAT_VERSION
              });
            } catch (error) {
              failure = error;
              transaction.abort();
            }
          };
        };
      };

      transaction.oncomplete = () => resolve(candidate);
      transaction.onabort = () => reject(failure || transaction.error || new Error('Snapshot transaction aborted.'));
      transaction.onerror = () => {
        failure = failure || transaction.error || new Error('Snapshot transaction failed.');
      };
    });

    const verified = await this.readGeneration(dataId, generation);
    if (verified.digest !== snapshotDigest || !equalBytes(verified.bytes, snapshotBytes)) {
      throw new Error('Committed snapshot failed read-back verification.');
    }
    return { generation };
  }

  async loadLatest(dataId) {
    assertDataId(dataId);
    const database = await this.open();
    const result = await new Promise((resolve, reject) => {
      let head;
      let record;
      let failure;
      const transaction = database.transaction(['snapshots', 'heads'], 'readonly');
      const heads = transaction.objectStore('heads');
      const headRequest = heads.get(dataId);
      headRequest.onerror = () => {
        failure = headRequest.error || new Error('Unable to read the snapshot head.');
      };
      headRequest.onsuccess = () => {
        head = headRequest.result;
        if (!head) return;
        if (!Number.isSafeInteger(head.generation) || head.generation < 1 ||
            !Number.isSafeInteger(head.highWater) || head.highWater < head.generation ||
            head.formatVersion !== FORMAT_VERSION || typeof head.digest !== 'string' ||
            !/^[0-9a-f]{64}$/.test(head.digest)) {
          failure = new Error('Stored snapshot head is invalid.');
          return;
        }
        const recordRequest = transaction.objectStore('snapshots').get([dataId, head.generation]);
        recordRequest.onerror = () => {
          failure = recordRequest.error || new Error('Unable to read the current snapshot.');
        };
        recordRequest.onsuccess = () => { record = recordRequest.result; };
      };
      transaction.oncomplete = () => {
        if (failure) {
          reject(failure);
        } else if (!head) {
          reject(new Error('No snapshot is stored for this dataId.'));
        } else {
          try {
            verifyRecord(record, dataId, head.generation, head.digest);
            resolve({
              dataId,
              generation: head.generation,
              digest: record.digest,
              bytes: new Uint8Array(record.bytes)
            });
          } catch (error) {
            reject(error);
          }
        }
      };
      transaction.onerror = () => {
        failure = failure || transaction.error || new Error('Snapshot read transaction failed.');
      };
      transaction.onabort = () => reject(failure || transaction.error || new Error('Snapshot read transaction aborted.'));
    });

    if (await digest(result.bytes) !== result.digest) {
      throw new Error('Stored snapshot digest verification failed.');
    }
    return result;
  }

  async readGeneration(dataId, generation) {
    assertDataId(dataId);
    if (!Number.isSafeInteger(generation) || generation < 1) {
      throw new TypeError('generation must be a positive safe integer.');
    }
    const database = await this.open();
    const record = await new Promise((resolve, reject) => {
      const transaction = database.transaction('snapshots', 'readonly');
      const request = transaction.objectStore('snapshots').get([dataId, generation]);
      let value;
      let failure;
      request.onerror = () => {
        failure = request.error || new Error('Unable to read the requested snapshot generation.');
      };
      request.onsuccess = () => { value = request.result; };
      transaction.oncomplete = () => {
        try {
          verifyRecord(value, dataId, generation);
          resolve({ bytes: new Uint8Array(value.bytes), digest: value.digest });
        } catch (error) {
          reject(failure || error);
        }
      };
      transaction.onerror = () => {
        failure = failure || transaction.error || new Error('Snapshot generation read failed.');
      };
      transaction.onabort = () => reject(failure || transaction.error || new Error('Snapshot generation read aborted.'));
    });
    if (await digest(record.bytes) !== record.digest) {
      throw new Error('Stored snapshot digest verification failed.');
    }
    return record;
  }

  async close() {
    if (this.opening) await this.opening;
    if (this.database) {
      this.database.close();
      this.database = null;
    }
  }
}

function checkedClose(module, db) {
  if (!db || db.closed) return;
  const result = module._phase0442_close(db.dbPtr);
  if (result !== 0) {
    throw new Error(`SQLite close failed with result ${result}: ${db.getErrorMessage()}`);
  }
  db.closed = true;
}

function encodePassphrase(passphrase) {
  if (typeof passphrase !== 'string') throw new TypeError('Passphrase must be a string.');
  const bytes = encoder.encode(passphrase);
  if (bytes.byteLength < MIN_PASSPHRASE_BYTES || bytes.byteLength > MAX_PASSPHRASE_BYTES) {
    bytes.fill(0);
    throw new Error(`Passphrase must encode to ${MIN_PASSPHRASE_BYTES}-${MAX_PASSPHRASE_BYTES} UTF-8 bytes.`);
  }
  return bytes;
}

function applyPassphrase(module, db, passphrase) {
  const bytes = encodePassphrase(passphrase);
  let pointer = 0;
  try {
    pointer = module._malloc(bytes.byteLength);
    if (!pointer) throw new Error('Unable to allocate memory for the passphrase.');
    module.HEAPU8.set(bytes, pointer);
    const result = module._phase0442_set_key(db.dbPtr, pointer, bytes.byteLength);
    if (result !== 0) throw new Error(`SQLCipher rejected the passphrase with result ${result}.`);
  } finally {
    if (pointer) {
      module.HEAPU8.fill(0, pointer, pointer + bytes.byteLength);
      module._free(pointer);
    }
    bytes.fill(0);
  }
}

function checkCipherIntegrity(db) {
  const errors = db.query('PRAGMA cipher_integrity_check');
  if (errors.length !== 0) throw new Error(`SQLCipher integrity check failed: ${JSON.stringify(errors)}`);
  const integrity = db.query('PRAGMA integrity_check');
  if (integrity.length !== 1 || integrity[0].integrity_check !== 'ok') {
    throw new Error(`SQLite integrity check failed: ${JSON.stringify(integrity)}`);
  }
  const foreignKeys = db.query('PRAGMA foreign_key_check');
  if (foreignKeys.length !== 0) throw new Error(`Foreign-key check failed: ${JSON.stringify(foreignKeys)}`);
}

function removeFile(module, path) {
  for (const suffix of ['', '-journal', '-wal', '-shm']) {
    const name = path + suffix;
    if (module.FS.analyzePath(name).exists) module.FS.unlink(name);
  }
}

function assertDatabaseLayout(db) {
  const attached = db.query('PRAGMA database_list').map(row => row.name);
  if (!attached.includes('main') || attached.some(name => name !== 'main' && name !== 'temp')) {
    throw new Error(`Unexpected attached databases: ${JSON.stringify(attached)}`);
  }
  if (attached.includes('temp') &&
      db.query("SELECT name FROM temp.sqlite_master WHERE type IN ('table','index','view','trigger')").length !== 0) {
    throw new Error('Temporary SQLite objects are not allowed in a snapshot session.');
  }
}

export async function openSnapshotSession({
  initialize,
  passphrase,
  dataId,
  store,
  bytes = null
}) {
  if (typeof initialize !== 'function') throw new TypeError('A SQLCipher module initializer is required.');
  assertDataId(dataId);
  if (!store || typeof store.save !== 'function') throw new TypeError('An IndexedDB snapshot store is required.');
  if (bytes !== null) assertBytes(bytes);
  if (!globalThis.crypto || typeof globalThis.crypto.randomUUID !== 'function') {
    throw new Error('A secure random UUID source is unavailable.');
  }
  const module = await initialize();
  if (!module || (typeof module !== 'object' && typeof module !== 'function')) {
    throw new TypeError('The SQLCipher initializer did not return a WASM module.');
  }
  if (managedSnapshotModules.has(module)) {
    throw new Error('Each snapshot session requires its own SQLCipher WASM module instance.');
  }
  managedSnapshotModules.add(module);
  const api = createPhase0442Api(module);
  const path = `/phase0442-${globalThis.crypto.randomUUID()}.db`;
  if (module.FS.analyzePath(path).exists) throw new Error('Temporary database path already exists.');

  let db;
  try {
    if (bytes) module.FS.writeFile(path, bytes);
    db = api.open(path);
    applyPassphrase(module, db, passphrase);
    db.query('SELECT count(*) FROM sqlite_master');
    const cipherVersion = db.query('PRAGMA cipher_version')[0]?.cipher_version;
    if (typeof cipherVersion !== 'string' || cipherVersion.length === 0) {
      throw new Error('SQLCipher version could not be verified.');
    }
    const originalJournalMode = db.query('PRAGMA journal_mode')[0]?.journal_mode;
    if (bytes && originalJournalMode !== 'delete') {
      throw new Error(`Restored snapshot requires DELETE journal mode, got ${originalJournalMode}.`);
    }
    const journalMode = db.query('PRAGMA journal_mode=DELETE')[0]?.journal_mode;
    if (journalMode !== 'delete') throw new Error(`Unable to set DELETE journal mode: ${journalMode}.`);
    db.exec('PRAGMA foreign_keys=ON');
    if (db.query('PRAGMA foreign_keys')[0]?.foreign_keys !== '1') {
      throw new Error('SQLite foreign-key enforcement is unavailable.');
    }
    if (bytes) checkCipherIntegrity(db);
    assertDatabaseLayout(db);
    const authorizerResult = module._phase0442_install_authorizer(db.dbPtr);
    if (authorizerResult !== 0) throw new Error(`Unable to install SQL authorizer: ${authorizerResult}`);
  } catch (error) {
    if (db && !db.closed) {
      try {
        checkedClose(module, db);
      } catch (closeError) {
        throw new AggregateError([error, closeError], 'Database initialization failed and cleanup could not close it.');
      }
    }
    removeFile(module, path);
    throw error;
  }

  let closed = false;
  let closing = false;
  let snapshotQueue = Promise.resolve();

  function ensureOpen() {
    if (closed || closing || db.closed) throw new Error('Snapshot session is closed or closing.');
  }

  function assertSnapshotReady() {
    ensureOpen();
    if (module._sqlite3_get_autocommit(db.dbPtr) !== 1) {
      throw new Error('Snapshot refused while a transaction is active.');
    }
    if (module._phase0442_transaction_state(db.dbPtr) !== 0) {
      throw new Error('Snapshot refused while SQLite reports an active transaction.');
    }
    if (module._phase0442_open_statement_count(db.dbPtr) !== 0) {
      throw new Error('Snapshot refused while SQLite statements are active.');
    }
    const mode = db.query('PRAGMA journal_mode')[0]?.journal_mode;
    if (mode !== 'delete') throw new Error(`Snapshot requires DELETE journal mode, got ${mode}.`);
    assertDatabaseLayout(db);
    if (module._phase0442_open_statement_count(db.dbPtr) !== 0 ||
        module._sqlite3_get_autocommit(db.dbPtr) !== 1 ||
        module._phase0442_transaction_state(db.dbPtr) !== 0) {
      throw new Error('Snapshot readiness changed while checking the database.');
    }
    for (const suffix of ['-journal', '-wal', '-shm']) {
      if (module.FS.analyzePath(path + suffix).exists) {
        throw new Error(`Snapshot refused while an auxiliary database file exists: ${suffix}`);
      }
    }
    const snapshotBytes = module.FS.readFile(path);
    if (snapshotBytes.byteLength < 16 ||
        fileHeader.every((byte, index) => snapshotBytes[index] === byte)) {
      throw new Error('Snapshot does not have an encrypted SQLCipher file header.');
    }
    return snapshotBytes;
  }

  return Object.freeze({
    dataId,
    exec(sql, parameters = []) {
      ensureOpen();
      db.exec(sql, parameters);
    },
    query(sql, parameters = []) {
      ensureOpen();
      return db.query(sql, parameters);
    },
    snapshot() {
      const snapshotBytes = assertSnapshotReady();
      const save = snapshotQueue.then(() => store.save(dataId, snapshotBytes));
      snapshotQueue = save.then(() => undefined, () => undefined);
      return save;
    },
    async close() {
      if (closed) return;
      if (closing) throw new Error('Snapshot session close is already in progress.');
      closing = true;
      await snapshotQueue;
      try {
        checkedClose(module, db);
        removeFile(module, path);
        closed = true;
      } finally {
        closing = false;
      }
    }
  });
}
