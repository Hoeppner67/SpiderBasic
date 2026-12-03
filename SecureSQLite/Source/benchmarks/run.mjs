import { spawnSync } from 'node:child_process';
import { performance } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';
import { init } from '../vendor/sqlcipher-wasm/lib/sqlite-api.mjs';

const PASSWORD = 'benchmark-only-synthetic-password';
const RAW_KEY_HEX = '42'.repeat(32);
const REPEATS = 5;
const SIZES = [64 * 1024, 1024 ** 2, 8 * 1024 ** 2, 16 * 1024 ** 2, 32 * 1024 ** 2, 64 * 1024 ** 2];
const scriptPath = fileURLToPath(import.meta.url);

function summarize(values) {
  const sorted = [...values].sort((a, b) => a - b);
  return {
    min: Number(sorted[0].toFixed(2)),
    median: Number(sorted[Math.floor(sorted.length / 2)].toFixed(2)),
    max: Number(sorted[sorted.length - 1].toFixed(2)),
  };
}

function runFreshInitialization() {
  const result = spawnSync(process.execPath, [scriptPath, '--init-sample'], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  if (result.status !== 0) {
    throw new Error(`Fresh-process initialization failed: ${result.stderr || result.error}`);
  }
  return JSON.parse(result.stdout).elapsedMs;
}

function removeFile(fs, path) {
  if (fs.analyzePath(path).exists) fs.unlink(path);
}

async function sample(name, prepare, measure, cleanup) {
  const warmupState = await prepare();
  await measure(warmupState);
  await cleanup(warmupState);

  const timings = [];
  const details = [];
  for (let i = 0; i < REPEATS; i += 1) {
    const state = await prepare();
    const start = performance.now();
    details.push(await measure(state));
    timings.push(performance.now() - start);
    await cleanup(state);
  }
  return { name, samples: REPEATS, milliseconds: summarize(timings), details };
}

if (process.argv[2] === '--init-sample') {
  const start = performance.now();
  await init();
  console.log(JSON.stringify({ elapsedMs: performance.now() - start }));
} else {
  const initWarmup = runFreshInitialization();
  const initialization = [initWarmup];
  for (let i = 0; i < REPEATS; i += 1) initialization.push(runFreshInitialization());

  const sqlite = await init();
  const fs = sqlite.module.FS;
  const prefix = `/benchmark-${process.pid}`;
  const versionDb = sqlite.open(':memory:');
  const sqliteVersion = versionDb.query('SELECT sqlite_version() AS version')[0].version;
  const cipherVersion = Object.values(versionDb.query('PRAGMA cipher_version')[0] ?? {})[0];
  versionDb.close();
  const report = {
    environment: {
      date: new Date().toISOString(),
      platform: process.platform,
      architecture: process.arch,
      node: process.version,
      sqlite: sqliteVersion,
      cipher: cipherVersion,
      repeats: REPEATS,
      warmupRuns: 1,
      note: 'Node.js/MEMFS only; not a browser or SQL.js comparison.',
    },
    results: [],
  };

  const initDb = (path, key = PASSWORD) => {
    removeFile(fs, path);
    return sqlite.open(path, key);
  };

  const makePasswordDb = (path, rows = 1) => {
    const db = initDb(path);
    db.exec('CREATE TABLE sample(id INTEGER PRIMARY KEY, payload TEXT NOT NULL)');
    db.query('INSERT INTO sample(payload) VALUES(?)', ['benchmark']);
    if (rows > 1) {
      db.exec('BEGIN');
      for (let i = 1; i < rows; i += 1) {
        db.query('INSERT INTO sample(payload) VALUES(?)', [`row-${i}`]);
      }
      db.exec('COMMIT');
    }
    db.close();
  };

  report.results.push({
    name: 'module initialization in a fresh Node process',
    samples: REPEATS,
    milliseconds: summarize(initialization.slice(1)),
  });

  report.results.push(await sample(
    'database creation with passphrase (open, create table, close)',
    () => ({ path: `${prefix}-create.db` }),
    ({ path }) => {
      const db = initDb(path);
      db.exec('CREATE TABLE sample(id INTEGER PRIMARY KEY, payload TEXT)');
      db.close();
      return {};
    },
    ({ path }) => removeFile(fs, path),
  ));

  const passwordPath = `${prefix}-password.db`;
  makePasswordDb(passwordPath);
  report.results.push(await sample(
    'open and authenticate with passphrase',
    () => ({ path: passwordPath }),
    ({ path }) => {
      const db = sqlite.open(path, PASSWORD);
      const count = db.query('SELECT count(*) AS count FROM sample')[0].count;
      db.close();
      return { rowsRead: count };
    },
    () => {},
  ));
  removeFile(fs, passwordPath);

  const rawPath = `${prefix}-raw.db`;
  {
    removeFile(fs, rawPath);
    const db = sqlite.open(rawPath);
    db.exec(`PRAGMA key = "x'${RAW_KEY_HEX}'"`);
    db.exec('CREATE TABLE sample(id INTEGER PRIMARY KEY, payload TEXT)');
    db.query('INSERT INTO sample(payload) VALUES(?)', ['benchmark']);
    db.close();
  }
  report.results.push(await sample(
    'open and authenticate with 256-bit raw key',
    () => ({ path: rawPath }),
    ({ path }) => {
      const db = sqlite.open(path);
      db.exec(`PRAGMA key = "x'${RAW_KEY_HEX}'"`);
      const count = db.query('SELECT count(*) AS count FROM sample')[0].count;
      db.close();
      return { rowsRead: count };
    },
    () => {},
  ));
  removeFile(fs, rawPath);

  for (const count of [100, 1000, 10000]) {
    for (const transactional of [false, true]) {
      const name = `${count} inserts ${transactional ? 'in one transaction' : 'autocommit'}`;
      report.results.push(await sample(
        name,
        () => {
          const path = `${prefix}-insert.db`;
          const db = initDb(path);
          db.exec('CREATE TABLE sample(id INTEGER PRIMARY KEY, payload TEXT NOT NULL)');
          return { path, db };
        },
        ({ db }) => {
          if (transactional) db.exec('BEGIN');
          for (let i = 0; i < count; i += 1) {
            db.query('INSERT INTO sample(payload) VALUES(?)', [`row-${i}`]);
          }
          if (transactional) db.exec('COMMIT');
          db.close();
          return { rowsInserted: count };
        },
        ({ path }) => removeFile(fs, path),
      ));
    }
  }

  report.results.push(await sample(
    'SELECT all 10000 rows',
    () => {
      const path = `${prefix}-select.db`;
      makePasswordDb(path, 10000);
      return { path, db: sqlite.open(path, PASSWORD) };
    },
    ({ db }) => {
      const rows = db.query('SELECT id, payload FROM sample ORDER BY id');
      return { rowsRead: rows.length };
    },
    ({ path, db }) => {
      db.close();
      removeFile(fs, path);
    },
  ));

  report.results.push(await sample(
    'close an open database',
    () => {
      const path = `${prefix}-close.db`;
      const db = initDb(path);
      db.exec('CREATE TABLE sample(id INTEGER PRIMARY KEY)');
      return { path, db };
    },
    ({ db }) => {
      db.close();
      return {};
    },
    ({ path }) => removeFile(fs, path),
  ));

  const exportPath = `${prefix}-export.db`;
  makePasswordDb(exportPath, 1000);
  report.results.push(await sample(
    'export 1000-row database file from MEMFS',
    () => ({ path: exportPath }),
    ({ path }) => ({ exportedBytes: fs.readFile(path).slice().byteLength }),
    () => {},
  ));
  removeFile(fs, exportPath);

  const importSource = `${prefix}-import-source.db`;
  makePasswordDb(importSource, 1000);
  const importBytes = fs.readFile(importSource).slice();
  report.results.push(await sample(
    'import and authenticate 1000-row database file',
    () => ({ destination: `${prefix}-import-destination.db` }),
    ({ destination }) => {
      fs.writeFile(destination, importBytes);
      const db = sqlite.open(destination, PASSWORD);
      const rows = db.query('SELECT count(*) AS count FROM sample')[0].count;
      db.close();
      return { importedRows: rows, importedBytes: importBytes.byteLength };
    },
    ({ destination }) => removeFile(fs, destination),
  ));
  removeFile(fs, importSource);

  report.sizes = [];
  for (const targetBytes of SIZES) {
    const path = `${prefix}-size.db`;
    const sizeResult = await sample(
      `database size for ${targetBytes} payload bytes`,
      () => ({ path }),
      ({ path: dbPath }) => {
        const db = initDb(dbPath);
        db.exec('CREATE TABLE payloads(value BLOB NOT NULL)');
        db.query('INSERT INTO payloads(value) VALUES(zeroblob(?))', [targetBytes]);
        db.close();
        return { actualFileBytes: fs.stat(dbPath).size };
      },
      ({ path: dbPath }) => removeFile(fs, dbPath),
    );
    report.sizes.push({ targetPayloadBytes: targetBytes, ...sizeResult });
  }

  console.log(JSON.stringify(report, null, 2));
}
