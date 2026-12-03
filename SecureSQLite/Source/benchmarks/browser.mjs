import { init, SQLiteAPI } from '../vendor/sqlcipher-wasm/lib/sqlite-api.mjs';
import initSqlcipher from '../vendor/sqlcipher-wasm/dist/sqlcipher.mjs';

const password = 'benchmark-only-synthetic-password';
const rawKey = '42'.repeat(32);
const repeats = 5;
const sizes = [64 * 1024, 1024 ** 2, 8 * 1024 ** 2, 16 * 1024 ** 2, 32 * 1024 ** 2, 64 * 1024 ** 2];

function summary(values) {
  const sorted = [...values].sort((a, b) => a - b);
  return {
    min: Number(sorted[0].toFixed(2)),
    median: Number(sorted[Math.floor(sorted.length / 2)].toFixed(2)),
    max: Number(sorted[sorted.length - 1].toFixed(2)),
  };
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function probeRandomCase(keyed) {
  const sqlite = await init();
  const fs = sqlite.module.FS;
  const path = '/random-source-probe.db';
  const original = crypto.getRandomValues;
  const webCrypto = [];
  const deviceReads = [];
  const devices = ['/dev/random', '/dev/urandom'].map(name => {
    const operations = fs.getDevice(fs.lookupPath(name).node.rdev).stream_ops;
    return { name, operations, read: operations.read };
  });
  let phase = 'open';
  let db;
  crypto.getRandomValues = function (view) {
    webCrypto.push({ phase, bytes: view.byteLength });
    return original.call(crypto, view);
  };
  for (const device of devices) {
    device.operations.read = function (stream, buffer, offset, length, position) {
      deviceReads.push({ phase, device: device.name, bytes: length });
      return device.read.call(this, stream, buffer, offset, length, position);
    };
  }
  try {
    db = sqlite.open(path);
    phase = 'key';
    if (keyed) db.setKey('browser-random-probe-only');
    phase = 'create';
    db.exec('CREATE TABLE probe(value TEXT)');
    phase = 'insert';
    db.query('INSERT INTO probe(value) VALUES(?)', ['synthetic']);
    phase = 'close';
    db.close();
    db = undefined;
    assert(webCrypto.length > 0 && deviceReads.length > 0,
      'Kein Aufruf der WebCrypto-Zufallsquelle oder des Zufallsgeräts beobachtet.');
    return { webCrypto, deviceReads };
  } finally {
    crypto.getRandomValues = original;
    for (const device of devices) device.operations.read = device.read;
    if (db) db.close();
    if (fs.analyzePath(path).exists) fs.unlink(path);
  }
}

export async function probeRandomSource() {
  return {
    unkeyedControl: await probeRandomCase(false),
    keyedDatabase: await probeRandomCase(true),
  };
}

export async function probeRandomFailure() {
  const diagnostics = [];
  const module = await initSqlcipher({ printErr: message => diagnostics.push(String(message)) });
  const sqlite = new SQLiteAPI(module);
  const original = crypto.getRandomValues;
  let requests = 0;
  crypto.getRandomValues = () => {
    requests += 1;
    throw new Error('synthetic entropy failure');
  };
  try {
    let openError;
    try {
      const db = sqlite.open('/random-failure-probe.db');
      db.close();
    } catch (error) {
      openError = error instanceof Error ? error.message : String(error);
    }
    assert(requests > 0, 'Der simulierte Ausfall wurde nicht ausgelöst.');
    assert(openError && /^Failed to open database:/.test(openError),
      `Datenbankinitialisierung schlug nicht wie erwartet fehl: ${openError ?? 'kein Fehler'}`);
    assert(diagnostics.some(line => line.includes('sqlcipher_openssl_random: RAND_bytes() returned 0')),
      'Der OpenSSL-RAND-Fehler wurde nicht in den Providerdiagnosen beobachtet.');
    return { requests, openError, diagnostics };
  } finally {
    crypto.getRandomValues = original;
    const fs = module.FS;
    if (fs.analyzePath('/random-failure-probe.db').exists) fs.unlink('/random-failure-probe.db');
  }
}

export async function runBrowserBenchmark(progress = () => {}) {
  const results = [];
  const sizeResults = [];
  const record = async (target, name, prepare, measure, cleanup) => {
    progress(name);
    await new Promise(resolve => setTimeout(resolve, 0));
    const timings = [];
    const details = [];
    for (let i = -1; i < repeats; i += 1) {
      const state = await prepare();
      let completed = false;
      try {
        const start = performance.now();
        const detail = await measure(state);
        const elapsed = performance.now() - start;
        completed = true;
        if (i >= 0) {
          timings.push(elapsed);
          details.push(detail);
        }
      } finally {
        await cleanup(state, completed);
      }
    }
    target.push({ name, samples: repeats, milliseconds: summary(timings), details });
  };

  await record(results, 'Initialisierung einer neuen WASM-Instanz', () => ({}),
    async () => { await init(); return {}; }, () => {});

  const sqlite = await init();
  const fs = sqlite.module.FS;
  const remove = path => { if (fs.analyzePath(path).exists) fs.unlink(path); };
  const create = path => {
    remove(path);
    return sqlite.open(path, password);
  };
  const makeDb = (path, rows) => {
    const db = create(path);
    try {
      db.exec('CREATE TABLE sample(id INTEGER PRIMARY KEY, payload TEXT NOT NULL)');
      db.exec('BEGIN');
      for (let i = 0; i < rows; i += 1) {
        db.query('INSERT INTO sample(payload) VALUES(?)', [`row-${i}`]);
      }
      db.exec('COMMIT');
    } finally {
      db.close();
    }
  };
  const versionDb = sqlite.open(':memory:');
  let versions;
  try {
    versions = {
      sqlite: versionDb.query('SELECT sqlite_version() AS version')[0].version,
      cipher: Object.values(versionDb.query('PRAGMA cipher_version')[0])[0],
    };
  } finally {
    versionDb.close();
  }

  const path = '/browser-benchmark.db';
  const copy = '/browser-benchmark-copy.db';
  try {
    await record(results, 'Erstellen mit Passwort', () => ({}), () => {
      const db = create(path);
      db.exec('CREATE TABLE sample(id INTEGER PRIMARY KEY, payload TEXT)');
      db.close();
      return {};
    }, () => remove(path));

    makeDb(path, 1);
    await record(results, 'Öffnen und Authentifizieren mit Passwort', () => ({}), () => {
      const db = sqlite.open(path, password);
      try {
        const rows = db.query('SELECT count(*) AS count FROM sample')[0].count;
        assert(rows === '1', 'Unerwartete Zeilenzahl beim Öffnen.');
        return { rows };
      } finally { db.close(); }
    }, () => {});
    remove(path);

    {
      const db = sqlite.open(path);
      db.exec(`PRAGMA key = "x'${rawKey}'"`);
      db.exec('CREATE TABLE sample(id INTEGER PRIMARY KEY, payload TEXT)');
      db.query('INSERT INTO sample(payload) VALUES(?)', ['benchmark']);
      db.close();
    }
    await record(results, 'Öffnen und Authentifizieren mit Rohschlüssel', () => ({}), () => {
      const db = sqlite.open(path);
      try {
        db.exec(`PRAGMA key = "x'${rawKey}'"`);
        const rows = db.query('SELECT count(*) AS count FROM sample')[0].count;
        assert(rows === '1', 'Unerwartete Zeilenzahl beim Öffnen mit Rohschlüssel.');
        return { rows };
      } finally { db.close(); }
    }, () => {});
    remove(path);

    for (const count of [100, 1000, 10000]) {
      for (const transactional of [false, true]) {
        await record(results, `${count} Inserts ${transactional ? 'mit Transaktion' : 'Autocommit'}`, () => {
          const db = create(path);
          db.exec('CREATE TABLE sample(id INTEGER PRIMARY KEY, payload TEXT NOT NULL)');
          return db;
        }, db => {
          if (transactional) db.exec('BEGIN');
          for (let i = 0; i < count; i += 1) {
            db.query('INSERT INTO sample(payload) VALUES(?)', [`row-${i}`]);
          }
          if (transactional) db.exec('COMMIT');
          return { rowsInserted: count };
        }, (db, completed) => {
          try {
            if (completed) {
              const rows = db.query('SELECT count(*) AS count FROM sample')[0].count;
              assert(rows === String(count), 'Unerwartete Anzahl gespeicherter Zeilen.');
            }
          } finally {
            db.close();
            remove(path);
          }
        });
      }
    }

    await record(results, 'SELECT aller 10000 Zeilen einschließlich Authentifizierung', () => {
      makeDb(path, 10000);
      return sqlite.open(path, password);
    }, db => {
      const rows = db.query('SELECT id, payload FROM sample ORDER BY id').length;
      assert(rows === 10000, 'SELECT lieferte nicht 10000 Zeilen.');
      return { rows };
    }, db => { db.close(); remove(path); });

    await record(results, 'Verbindung schließen', () => {
      const db = create(path);
      db.exec('CREATE TABLE sample(id INTEGER PRIMARY KEY)');
      return db;
    }, db => { db.close(); return {}; }, () => remove(path));

    makeDb(path, 1000);
    await record(results, 'Export aus MEMFS mit 1000 Zeilen', () => ({}), () => {
      const data = fs.readFile(path).slice();
      return { bytes: data.byteLength };
    }, () => {});
    const bytes = fs.readFile(path).slice();
    await record(results, 'Import und Authentifizierung mit 1000 Zeilen', () => ({}), () => {
      fs.writeFile(copy, bytes);
      const db = sqlite.open(copy, password);
      try {
        const rows = db.query('SELECT count(*) AS count FROM sample')[0].count;
        assert(rows === '1000', 'Unerwartete Zeilenzahl beim Import.');
        return { rows, bytes: bytes.byteLength };
      } finally { db.close(); }
    }, () => remove(copy));
    remove(path);

    for (const size of sizes) {
      await record(sizeResults, `Dateigröße für ${size} Byte Nutzdaten`, () => ({}), () => {
        const db = create(path);
        db.exec('CREATE TABLE payloads(value BLOB NOT NULL)');
        db.query('INSERT INTO payloads(value) VALUES(zeroblob(?))', [size]);
        const length = db.query('SELECT length(value) AS length FROM payloads')[0].length;
        assert(length === String(size), 'BLOB-Länge weicht vom Ziel ab.');
        db.close();
        return { targetPayloadBytes: size, actualFileBytes: fs.stat(path).size };
      }, () => remove(path));
    }
  } finally {
    remove(path);
    remove(copy);
  }

  return {
    generatedAt: new Date().toISOString(),
    userAgent: navigator.userAgent,
    hardwareConcurrency: navigator.hardwareConcurrency,
    deviceMemory: navigator.deviceMemory ?? null,
    versions,
    repeats,
    warmups: 1,
    results,
    sizes: sizeResults,
  };
}
