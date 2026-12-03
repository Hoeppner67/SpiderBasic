import assert from 'node:assert/strict';
import test from 'node:test';
import { init } from '../vendor/sqlcipher-wasm/lib/sqlite-api.mjs';

test('SQLCipher WASM core, encryption, key and in-memory file round trip', async () => {
  const sqlite = await init();
  const fs = sqlite.module.FS;
  const dbPath = '/node-smoke.db';
  const copiedPath = '/node-smoke-copy.db';
  const rawPath = '/node-smoke-raw.db';
  const tamperedPath = '/node-smoke-tampered.db';
  const password = 'node-only-evaluation-password';
  const marker = 'NODE-SYNTHETIC-9DF4A2';

  const remove = path => {
    if (fs.analyzePath(path).exists) fs.unlink(path);
  };
  [dbPath, copiedPath, rawPath, tamperedPath].forEach(remove);

  let db = sqlite.open(dbPath, password);
  const sqliteVersion = db.query('SELECT sqlite_version() AS version')[0].version;
  const cipherRow = db.query('PRAGMA cipher_version')[0];
  const cipherVersion = Object.values(cipherRow ?? {})[0];
  assert.match(sqliteVersion, /^\d+\.\d+\.\d+$/);
  assert.match(cipherVersion, /^4\.9\.0(?:\s|$)/);

  db.exec('PRAGMA foreign_keys = ON');
  db.exec('CREATE TABLE sample(id INTEGER PRIMARY KEY, text_value TEXT, nullable TEXT, payload BLOB)');
  db.exec(`CREATE TABLE classes(id INTEGER PRIMARY KEY, title TEXT NOT NULL);
    CREATE TABLE learners(
      id INTEGER PRIMARY KEY,
      class_id INTEGER NOT NULL REFERENCES classes(id),
      name TEXT NOT NULL
    )`);
  db.query('INSERT INTO classes(id, title) VALUES(?, ?)', [1, 'Mathematik']);
  db.query('INSERT INTO learners(id, class_id, name) VALUES(?, ?, ?)', [1, 1, 'Ada 🙂']);
  assert.deepEqual(db.query(
    'SELECT classes.title, learners.name FROM learners ' +
    'JOIN classes ON classes.id = learners.class_id WHERE learners.id = ?', [1]),
  [{ title: 'Mathematik', name: 'Ada 🙂' }]);
  assert.throws(() => db.query('INSERT INTO learners(class_id, name) VALUES(?, ?)', [999, 'invalid']));
  db.query('INSERT INTO sample(text_value, nullable, payload) VALUES(?, ?, x\'00FF\')',
    [marker, null]);
  const typed = db.queryTyped(
    'SELECT text_value, nullable, 9223372036854775807 AS large, payload FROM sample')[0];
  assert.equal(typed.text_value.value, marker);
  assert.equal(typed.nullable.type, 'null');
  assert.equal(typed.large.value, 9223372036854775807n);
  assert.deepEqual([...typed.payload.value], [0, 255]);
  assert.throws(() => db.query('SELECT ? AS value', [9223372036854775807n]),
    /Unsupported parameter type: bigint/);
  db.exec('BEGIN');
  db.query('INSERT INTO sample(text_value) VALUES(?)', ['commit']);
  db.exec('COMMIT');
  assert.equal(db.query('SELECT count(*) AS count FROM sample WHERE text_value = ?',
    ['commit'])[0].count, '1');
  db.exec('BEGIN');
  db.query('INSERT INTO sample(text_value) VALUES(?)', ['rollback']);
  db.exec('ROLLBACK');
  assert.equal(db.query('SELECT count(*) AS count FROM sample')[0].count, '2');

  const encrypted = fs.readFile(dbPath).slice();
  assert.notEqual(new TextDecoder().decode(encrypted.subarray(0, 16)), 'SQLite format 3\0');
  assert.equal(new TextDecoder().decode(encrypted).includes(marker), false);
  db.close();

  fs.writeFile(copiedPath, encrypted);
  db = sqlite.open(copiedPath, password);
  assert.equal(db.query('SELECT text_value FROM sample')[0].text_value, marker);
  assert.equal(db.query('PRAGMA integrity_check')[0].integrity_check, 'ok');
  assert.deepEqual(db.query('PRAGMA foreign_key_check'), []);
  assert.deepEqual(db.query('PRAGMA cipher_integrity_check'), []);
  db.close();

  for (const key of ['incorrect password', null]) {
    const rejected = sqlite.open(copiedPath, key);
    assert.throws(() => rejected.query('SELECT count(*) FROM sqlite_master'));
    rejected.close();
  }

  const rawKey = crypto.getRandomValues(new Uint8Array(32));
  const rawHex = Array.from(rawKey, byte => byte.toString(16).padStart(2, '0')).join('');
  db = sqlite.open(rawPath);
  db.exec(`PRAGMA key = "x'${rawHex}'"`);
  db.exec('CREATE TABLE raw_sample(value TEXT)');
  db.query('INSERT INTO raw_sample(value) VALUES(?)', [marker]);
  db.close();

  db = sqlite.open(rawPath);
  db.exec(`PRAGMA key = "x'${rawHex}'"`);
  assert.equal(db.query('SELECT value FROM raw_sample')[0].value, marker);
  db.close();
  db = sqlite.open(rawPath);
  const otherKey = crypto.getRandomValues(new Uint8Array(32));
  const otherHex = Array.from(otherKey, byte => byte.toString(16).padStart(2, '0')).join('');
  db.exec(`PRAGMA key = "x'${otherHex}'"`);
  assert.throws(() => db.query('SELECT count(*) FROM sqlite_master'));
  db.close();

  const altered = encrypted.slice();
  altered[100] ^= 0x01;
  fs.writeFile(tamperedPath, altered);
  db = sqlite.open(tamperedPath, password);
  assert.throws(() => db.query('SELECT count(*) FROM sqlite_master'));
  db.close();

  [dbPath, copiedPath, rawPath, tamperedPath].forEach(remove);
});
