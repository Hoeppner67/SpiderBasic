import { createRequire } from 'node:module';
import { performance } from 'node:perf_hooks';
import { readFileSync } from 'node:fs';
import { init } from '../vendor/sqlcipher-wasm/lib/sqlite-api.mjs';

const requireSecurityLibrary = createRequire(new URL('../../../SecurityLibrary/package.json', import.meta.url));
const initSqlJs = requireSecurityLibrary('sql.js/dist/sql-wasm-inline.js');
const SQL = await initSqlJs();
const cipher = await init();
const fs = cipher.module.FS;
const path = '/comparison.db';
const password = 'comparison-only-synthetic-password';
const repeats = 5;

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function summarize(values) {
  const sorted = [...values].sort((a, b) => a - b);
  return {
    min: Number(sorted[0].toFixed(2)),
    median: Number(sorted[Math.floor(sorted.length / 2)].toFixed(2)),
    max: Number(sorted[sorted.length - 1].toFixed(2)),
  };
}

function removeFile() {
  if (fs.analyzePath(path).exists) fs.unlink(path);
}

function openCipher() {
  removeFile();
  const db = cipher.open(path, password);
  db.exec('CREATE TABLE sample(id INTEGER PRIMARY KEY, payload TEXT NOT NULL)');
  return db;
}

const cipherDb = openCipher();
cipherDb.query('INSERT INTO sample(payload) VALUES(?)', ['synthetic']);
cipherDb.close();
const encrypted = fs.readFile(path).slice();
removeFile();
let plainDb;
let rejection;
try {
  plainDb = new SQL.Database(encrypted);
  plainDb.exec('SELECT count(*) FROM sqlite_master');
} catch (error) {
  rejection = error instanceof Error ? error.message : String(error);
} finally {
  plainDb?.close();
}
assert(rejection && /file is not a database/i.test(rejection),
  `SQL.js did not reject encrypted data as expected: ${rejection ?? 'no error'}`);

const results = [];
for (const count of [100, 1000, 10000]) {
  for (const transaction of [false, true]) {
    for (const engine of ['sqljs', 'sqlcipher']) {
      const timings = [];
      let size;
      for (let iteration = -1; iteration < repeats; iteration += 1) {
        const db = engine === 'sqljs' ? new SQL.Database() : openCipher();
        try {
          if (engine === 'sqljs') {
            db.run('CREATE TABLE sample(id INTEGER PRIMARY KEY, payload TEXT NOT NULL)');
          }
          const execute = engine === 'sqljs'
            ? (sql, params = []) => db.run(sql, params)
            : (sql, params = []) => db.query(sql, params);
          const start = performance.now();
          if (transaction) execute('BEGIN');
          for (let i = 0; i < count; i += 1) {
            execute('INSERT INTO sample(payload) VALUES(?)', [`row-${i}`]);
          }
          if (transaction) execute('COMMIT');
          const elapsed = performance.now() - start;
          const actual = engine === 'sqljs'
            ? db.exec('SELECT count(*) FROM sample')[0].values[0][0]
            : Number(db.query('SELECT count(*) AS count FROM sample')[0].count);
          assert(actual === count, `${engine} stored ${actual} rows, expected ${count}`);
          if (iteration >= 0) {
            timings.push(elapsed);
            size = engine === 'sqljs' ? db.export().byteLength : fs.stat(path).size;
          }
        } finally {
          db.close();
          if (engine === 'sqlcipher') removeFile();
        }
      }
      results.push({ engine, count, transaction, samples: repeats, milliseconds: summarize(timings), fileBytes: size });
    }
  }
}

const version = new SQL.Database();
let sqljsSqlite;
try {
  sqljsSqlite = version.exec('SELECT sqlite_version()')[0].values[0][0];
} finally {
  version.close();
}
console.log(JSON.stringify({
  generatedAt: new Date().toISOString(),
  node: process.version,
  platform: `${process.platform}/${process.arch}`,
  sqljsVersion: JSON.parse(readFileSync(new URL('../../../SecurityLibrary/node_modules/sql.js/package.json', import.meta.url))).version,
  sqljsSqlite,
  encryptedFileRejected: rejection,
  warmups: 1,
  results,
}, null, 2));
