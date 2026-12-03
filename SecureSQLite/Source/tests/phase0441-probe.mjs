const report = { environment: 'browser', generatedAt: new Date().toISOString(), tests: [], journals: [], boundaries: [], performance: [], exports: {} };
const output = document.querySelector('#report');
const check = (condition, message) => { if (!condition) throw new Error(message); };
const equal = (actual, expected, message) => check(JSON.stringify(actual) === JSON.stringify(expected), `${message}: ${JSON.stringify(actual)}`);
const marker = 'PHASE0441-SYNTHETIC-äö😀-MARKER';
const header = new TextEncoder().encode('SQLite format 3\0');
const delay = () => new Promise(resolve => setTimeout(resolve, 0));
const key = crypto.getRandomValues(new Uint8Array(32));
const wrongKey = crypto.getRandomValues(new Uint8Array(32));
let sqlite;
let independent;
let serial = 0;
async function initializeSqlcipher() {
  const candidate = new URLSearchParams(location.search).get('candidate');
  if (candidate !== 'phase0442a' && candidate !== 'phase0442a-repro' &&
      candidate !== 'phase0442a3') {
    const { init } = await import('../vendor/sqlcipher-wasm/lib/sqlite-api.mjs');
    return init();
  }
  const [{ SQLiteAPI }, { default: initCandidate }] = await Promise.all([
    import('../vendor/sqlcipher-wasm/lib/sqlite-api.mjs'),
    import(candidate === 'phase0442a3'
      ? '../dist/phase0442a3/sqlcipher.mjs'
      : candidate === 'phase0442a-repro'
        ? '../custom-build/phase0442a-repro/dist/sqlcipher.mjs'
        : '../custom-build/phase0442a/dist/sqlcipher.mjs')
  ]);
  return new SQLiteAPI(await initCandidate());
}
const path = label => `/p0441-${label}-${++serial}.db`;
const exists = (api, name) => api.module.FS.analyzePath(name).exists;
const remove = (api, name) => { if (exists(api, name)) api.module.FS.unlink(name); };
const keyDatabase = (db, bytes) => {
  const hex = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
  db.exec(`PRAGMA key = "x'${hex}'"`);
};
const open = (api, name, bytes = key) => {
  const db = api.open(name);
  if (bytes) keyDatabase(db, bytes);
  return db;
};
const rows = db => db.query('SELECT id, text_value, hex(payload) AS payload, parent FROM child ORDER BY id');
const snapshot = (api, db, name, activeStatements = 0) => {
  check(db && !db.closed, 'database closed');
  check(api.module._sqlite3_get_autocommit(db.dbPtr) === 1, 'transaction active');
  check(db.query('PRAGMA journal_mode')[0].journal_mode === 'delete', 'unsupported journal');
  check(activeStatements === 0, 'statement active');
  return api.module.FS.readFile(name);
};
const schema = db => db.exec(`PRAGMA foreign_keys=ON;
  CREATE TABLE parent(id INTEGER PRIMARY KEY, label TEXT);
  CREATE TABLE child(id INTEGER PRIMARY KEY, text_value TEXT, payload BLOB, parent INTEGER REFERENCES parent(id));
  INSERT INTO parent VALUES(1,'synthetic parent')`);
const insert = (db, id, text = marker) => db.query("INSERT INTO child VALUES(?, ?, x'0080FF00', 1)", [id, text]);
const assertIntegrity = db => {
  equal(db.query('PRAGMA integrity_check'), [{ integrity_check: 'ok' }], 'integrity_check');
  equal(db.query('PRAGMA foreign_key_check'), [], 'foreign_key_check');
  equal(db.query('PRAGMA cipher_integrity_check'), [], 'cipher_integrity_check');
};
const importSnapshot = (bytes, bytesKey = key) => {
  const name = path('import');
  independent.module.FS.writeFile(name, bytes);
  const db = open(independent, name, bytesKey);
  return { db, name };
};
const closeImport = ({ db, name }) => { db.close(); remove(independent, name); };
const compareImport = (bytes, expected) => {
  const imported = importSnapshot(bytes);
  try {
    equal(rows(imported.db), expected, 'imported records');
    equal(imported.db.query("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name").map(r => r.name), ['child', 'parent'], 'tables');
    check(imported.db.query('PRAGMA foreign_key_list(child)').some(r => r.table === 'parent'), 'foreign key definition');
    assertIntegrity(imported.db);
  } finally { closeImport(imported); }
};
async function test(id, description, fn) {
  const start = performance.now();
  try {
    const detail = await fn();
    report.tests.push({ id, description, status: 'PASSED', ms: performance.now() - start, ...(detail === undefined ? {} : { detail }) });
  } catch (error) {
    report.tests.push({ id, description, status: 'FAILED', ms: performance.now() - start, error: String(error.message || error) });
  }
  output.textContent = JSON.stringify(report, null, 2);
  await delay();
}
const mustThrow = (fn, label) => {
  let rejected = false;
  try { fn(); } catch { rejected = true; }
  check(rejected, `${label} was not rejected`);
};
const transactionState = (api, db, expected) => equal(api.module._sqlite3_get_autocommit(db.dbPtr), expected, 'autocommit');
const assessEncryption = (bytes, expected) => {
  check(bytes.length >= 8192, 'file too small');
  check(!header.every((b, i) => bytes[i] === b), 'plaintext header');
  check(!new TextDecoder().decode(bytes).includes(marker), 'plaintext marker');
  compareImport(bytes, expected);
  for (const badKey of [wrongKey, null]) {
    const copy = importSnapshot(bytes, badKey);
    try { mustThrow(() => copy.db.query('SELECT count(*) FROM sqlite_master'), 'wrong or absent key'); }
    finally { closeImport(copy); }
  }
  for (const variant of ['tampered', 'truncated']) {
    const damaged = variant === 'tampered' ? bytes.slice() : bytes.slice(0, bytes.length - 4096);
    if (variant === 'tampered') damaged[100] ^= 1;
    const copy = importSnapshot(damaged);
    try {
      mustThrow(() => { copy.db.query('SELECT * FROM sqlite_master'); assertIntegrity(copy.db); }, variant);
    } finally { closeImport(copy); }
  }
  const damagedPage = bytes.slice();
  damagedPage[4096 + 100] ^= 1;
  const pageCopy = importSnapshot(damagedPage);
  try {
    const cipherErrors = pageCopy.db.query('PRAGMA cipher_integrity_check');
    check(cipherErrors.length > 0, 'cipher_integrity_check did not report corrupted second page');
  } finally { closeImport(pageCopy); }
};

async function run() {
  sqlite = await initializeSqlcipher();
  independent = await initializeSqlcipher();
  const m = sqlite.module;
  for (const name of ['_sqlite3_get_autocommit', '_sqlite3_txn_state', '_sqlite3_set_authorizer',
    '_sqlite3_backup_init', '_sqlite3_backup_step', '_sqlite3_backup_finish', '_sqlite3_next_stmt',
    '_sqlite3_key', 'addFunction', 'removeFunction']) report.exports[name] = typeof m[name];
  const dbPath = path('main');
  const db = open(sqlite, dbPath);
  try {
    report.versions = {
      sqlite: db.query('SELECT sqlite_version() AS version')[0].version,
      sqlcipher: db.query('PRAGMA cipher_version')[0].cipher_version,
      relevantCompileOptions: db.query('PRAGMA compile_options').map(row => row.compile_options)
        .filter(option => option.includes('AUTHOR') || option.includes('LOAD_EXTENSION'))
    };
    await test('C01', 'Neuer verschlüsselter Datenbestand', () => {
      db.exec('PRAGMA journal_mode=DELETE');
      db.exec('CREATE TABLE initial_probe(value); DROP TABLE initial_probe');
      const empty = importSnapshot(snapshot(sqlite, db, dbPath));
      try {
        equal(empty.db.query("SELECT name FROM sqlite_master WHERE type='table'"), [], 'initial empty schema');
        assertIntegrity(empty.db);
      } finally { closeImport(empty); }
      schema(db);
      transactionState(sqlite, db, 1);
      compareImport(snapshot(sqlite, db, dbPath), []);
    });
    await test('C02', 'INSERT, mehrere COMMITs und Inhalt', () => {
      insert(db, 1);
      db.exec('BEGIN'); insert(db, 2, 'Zweite Zeile'); db.exec('COMMIT');
      db.exec('BEGIN IMMEDIATE'); insert(db, 3, 'Dritte Zeile'); db.exec('COMMIT');
      compareImport(snapshot(sqlite, db, dbPath), rows(db));
    });
    await test('C03', 'Offene Transaktion wird abgelehnt; ROLLBACK', () => {
      const before = rows(db);
      for (const begin of ['BEGIN', 'BEGIN IMMEDIATE', 'BEGIN EXCLUSIVE']) {
        db.exec(begin); transactionState(sqlite, db, 0); insert(db, 4, 'rollback');
        mustThrow(() => snapshot(sqlite, db, dbPath), 'open transaction');
        transactionState(sqlite, db, 0);
        db.exec('ROLLBACK'); transactionState(sqlite, db, 1);
        compareImport(snapshot(sqlite, db, dbPath), before);
      }
    });
    await test('C04', 'SAVEPOINT, RELEASE und ROLLBACK TO', () => {
      db.exec('SAVEPOINT outer_save'); transactionState(sqlite, db, 0);
      insert(db, 4, 'savepoint kept');
      db.exec('SAVEPOINT inner_save'); insert(db, 5, 'savepoint reverted');
      db.exec('ROLLBACK TO inner_save'); transactionState(sqlite, db, 0);
      mustThrow(() => snapshot(sqlite, db, dbPath), 'rollback to leaves transaction open');
      db.exec('RELEASE inner_save'); transactionState(sqlite, db, 0);
      db.exec('RELEASE outer_save'); transactionState(sqlite, db, 1);
      compareImport(snapshot(sqlite, db, dbPath), rows(db));
      equal(db.query('SELECT id FROM child WHERE id IN (4,5)'), [{ id: '4' }], 'savepoint result');
    });
    await test('C05', 'SQL-Fehler und automatischer Abbruch', () => {
      db.exec('BEGIN'); mustThrow(() => insert(db, 1), 'constraint failure');
      transactionState(sqlite, db, 0); mustThrow(() => snapshot(sqlite, db, dbPath), 'still open');
      db.exec('ROLLBACK');
      db.exec('BEGIN'); insert(db, 10, 'automatically rolled back');
      mustThrow(() => db.exec("INSERT OR ROLLBACK INTO child VALUES(1,'duplicate',NULL,1)"), 'rollback conflict');
      transactionState(sqlite, db, 1);
      check(!db.query('SELECT id FROM child WHERE id=10').length, 'automatic rollback');
      compareImport(snapshot(sqlite, db, dbPath), rows(db));
    });
    await test('C06', 'Materialisiertes Ergebnis und aktives Statement', () => {
      const materialized = rows(db);
      compareImport(snapshot(sqlite, db, dbPath), materialized);
      const sql = m.allocateUTF8('SELECT * FROM child');
      const ptr = m._malloc(4);
      let stmt = 0;
      try {
        check(sql && ptr, 'allocation');
        equal(m._sqlite3_prepare_v2(db.dbPtr, sql, -1, ptr, 0), 0, 'prepare');
        stmt = m.getValue(ptr, 'i32');
        equal(m._sqlite3_step(stmt), 100, 'step');
        transactionState(sqlite, db, 1);
        mustThrow(() => snapshot(sqlite, db, dbPath, 1), 'active statement');
      } finally {
        if (stmt) m._sqlite3_finalize(stmt);
        m._free(ptr); m._free(sql);
      }
      equal(materialized, rows(db), 'materialized result preserved');
      compareImport(snapshot(sqlite, db, dbPath), materialized);
    });
    await test('C07', 'Wiederholung und mehrere Datenbanken', () => {
      const otherPath = path('other');
      const other = open(sqlite, otherPath);
      try {
        other.exec('PRAGMA journal_mode=DELETE'); schema(other); insert(other, 99);
        const first = snapshot(sqlite, db, dbPath);
        compareImport(first, rows(db));
        compareImport(snapshot(sqlite, other, otherPath), rows(other));
        compareImport(snapshot(sqlite, db, dbPath), rows(db));
        const expectedOther = rows(other);
        other.close();
        assessEncryption(m.FS.readFile(otherPath), expectedOther);
      } finally { other.close(); remove(sqlite, otherPath); }
    });
    await test('S01', 'Verschlüsselung, Schlüssel, Manipulation, Kürzung', () => {
      const bytes = snapshot(sqlite, db, dbPath);
      assessEncryption(bytes, rows(db));
      return { bytes: bytes.length };
    });
    await test('F01', 'Ungültige Zustände und Dateifehler', () => {
      mustThrow(() => snapshot(sqlite, null, dbPath), 'missing database');
      mustThrow(() => snapshot(sqlite, db, '/missing-phase0441.db'), 'missing file');
      const closedPath = path('closed');
      const closed = open(sqlite, closedPath);
      closed.close();
      try { mustThrow(() => snapshot(sqlite, closed, closedPath), 'closed database'); }
      finally { remove(sqlite, closedPath); }
      db.exec('PRAGMA journal_mode=MEMORY');
      mustThrow(() => snapshot(sqlite, db, dbPath), 'journal');
      db.exec('PRAGMA journal_mode=DELETE');
      compareImport(snapshot(sqlite, db, dbPath), rows(db));
    });
    await test('J01', 'Journal-Modi und Wiederöffnung nach Commit/Rollback', () => {
      for (const requested of ['DELETE', 'TRUNCATE', 'PERSIST', 'MEMORY', 'WAL', 'OFF']) {
        const name = path(`journal-${requested.toLowerCase()}`);
        const j = open(sqlite, name);
        const observation = { requested };
        try {
          observation.active = j.query(`PRAGMA journal_mode=${requested}`)[0]?.journal_mode;
          schema(j);
          j.exec('BEGIN'); insert(j, 1, 'committed'); j.exec('COMMIT');
          observation.filesAfterCommit = ['','-journal','-wal','-shm'].filter(s => exists(sqlite, name + s)).map(s => s || 'main');
          j.exec('BEGIN'); insert(j, 2, 'rolled back');
          observation.filesDuringTransaction = ['','-journal','-wal','-shm'].filter(s => exists(sqlite, name + s)).map(s => s || 'main');
          observation.autocommitInTransaction = m._sqlite3_get_autocommit(j.dbPtr);
          j.exec('ROLLBACK');
          observation.liveRowsAfterRollback = rows(j);
          observation.filesAfterRollback = ['','-journal','-wal','-shm'].filter(s => exists(sqlite, name + s)).map(s => s || 'main');
          const copy = importSnapshot(m.FS.readFile(name));
          try { observation.importRows = rows(copy.db); }
          catch (error) { observation.importError = String(error.message); }
          finally { closeImport(copy); }
        } catch (error) { observation.error = String(error.message); }
        finally {
          j.close();
          for (const suffix of ['', '-journal', '-wal', '-shm']) remove(sqlite, name + suffix);
        }
        report.journals.push(observation);
      }
      const del = report.journals.find(item => item.requested === 'DELETE');
      check(del.active === 'delete' && !del.error && !del.importError, 'DELETE unavailable');
      equal(del.importRows, del.liveRowsAfterRollback, 'DELETE after rollback');
    });
    await test('B01', 'Sicherheitsrelevante SQL-Operationen', () => {
      const name = path('boundary');
      const attach = path('plain-attach');
      const vacuum = path('vacuum');
      const b = open(sqlite, name);
      const observe = (operation, fn) => {
        try { report.boundaries.push({ operation, outcome: 'accepted', detail: fn() }); }
        catch (error) { report.boundaries.push({ operation, outcome: 'error', error: String(error.message) }); }
      };
      try {
        b.exec('PRAGMA journal_mode=DELETE'); schema(b); insert(b, 1);
        observe('journal_mode', () => b.query('PRAGMA journal_mode=MEMORY'));
        b.exec('PRAGMA journal_mode=DELETE');
        observe('writable_schema', () => { b.exec('PRAGMA writable_schema=ON'); return b.query('PRAGMA writable_schema'); });
        b.exec('PRAGMA writable_schema=OFF');
        observe('load_extension', () => b.query("SELECT load_extension('missing')"));
        observe('ATTACH empty key and sqlcipher_export', () => {
          b.exec(`ATTACH DATABASE '${attach}' AS plain KEY ''`);
          b.query("SELECT sqlcipher_export('plain')");
          b.exec('DETACH DATABASE plain');
          const bytes = m.FS.readFile(attach);
          const plain = importSnapshot(bytes, null);
          try {
            equal(rows(plain.db), rows(b), 'plaintext export contents');
            return { plaintextHeader: header.every((v, i) => bytes[i] === v), bytes: bytes.length, unkeyedRead: true };
          } finally { closeImport(plain); }
        });
        observe('VACUUM INTO', () => {
          b.exec(`VACUUM INTO '${vacuum}'`);
          const bytes = m.FS.readFile(vacuum);
          assessEncryption(bytes, rows(b));
          return { plaintextHeader: header.every((v, i) => bytes[i] === v), bytes: bytes.length,
            originalKeyAndIntegrityValidated: true };
        });
        observe('key on opened database', () => {
          keyDatabase(b, wrongKey);
          return { originalDataStillReadable: b.query('SELECT count(*) AS n FROM child')[0].n === '1' };
        });
        observe('rekey', () => {
          const hex = Array.from(wrongKey, value => value.toString(16).padStart(2, '0')).join('');
          b.exec(`PRAGMA rekey = "x'${hex}'"`);
          const bytes = m.FS.readFile(name);
          const oldCopy = importSnapshot(bytes);
          try { mustThrow(() => oldCopy.db.query('SELECT * FROM child'), 'old key after rekey'); }
          finally { closeImport(oldCopy); }
          const newCopy = importSnapshot(bytes, wrongKey);
          try { return { newKeyReadsData: newCopy.db.query('SELECT count(*) AS n FROM child')[0].n === '1' }; }
          finally { closeImport(newCopy); }
        });
      } finally {
        b.close();
        for (const file of [name, attach, vacuum]) for (const suffix of ['', '-journal', '-wal', '-shm']) remove(sqlite, file + suffix);
      }
      check(report.boundaries.some(x => x.operation === 'ATTACH empty key and sqlcipher_export'), 'missing attach observation');
    });
    await test('P01', 'Snapshot-Laufzeit und Dateigrößen', async () => {
      for (const target of [65536, 1048576, 8388608, 16777216, 33554432, 67108864]) {
        const name = path('performance');
        const p = open(sqlite, name);
        try {
          p.exec('PRAGMA journal_mode=DELETE; CREATE TABLE sample(payload BLOB)');
          p.exec(`INSERT INTO sample VALUES(zeroblob(${target}))`);
          const start = performance.now();
          const bytes = snapshot(sqlite, p, name);
          const elapsedMs = performance.now() - start;
          const copy = importSnapshot(bytes);
          try {
            equal(copy.db.query('SELECT length(payload) AS length FROM sample')[0].length, String(target), 'performance import');
          } finally { closeImport(copy); }
          const closeStart = performance.now();
          p.close();
          const closeMs = performance.now() - closeStart;
          const closedStart = performance.now();
          const closedBytes = m.FS.readFile(name);
          const closedSnapshotMs = performance.now() - closedStart;
          const closedCopy = importSnapshot(closedBytes);
          try {
            equal(closedCopy.db.query('SELECT length(payload) AS length FROM sample')[0].length, String(target), 'closed performance import');
          } finally { closeImport(closedCopy); }
          report.performance.push({ targetPayloadBytes: target, fileBytes: bytes.length, snapshotMs: elapsedMs, closeMs, closedSnapshotMs,
            snapshotCopies: 1, jsHeapUsedBytes: performance.memory?.usedJSHeapSize ?? null });
        } finally { p.close(); remove(sqlite, name); }
        await delay();
      }
    });
  } finally {
    db.close(); remove(sqlite, dbPath);
  }
}

try {
  await run();
} catch (error) {
  report.tests.push({ id: 'HARNESS', status: 'FAILED', error: String(error.message || error) });
} finally {
  key.fill(0); wrongKey.fill(0);
  report.completedAt = new Date().toISOString();
  output.textContent = JSON.stringify(report, null, 2);
  document.body.dataset.phase0441State = report.tests.some(test => test.status === 'FAILED') ? 'FAILED' : 'PASSED';
}
