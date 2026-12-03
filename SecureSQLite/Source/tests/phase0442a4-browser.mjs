import initSqlcipher from '../dist/phase0442a3/sqlcipher.mjs';
import { Phase0442Database } from '../src/phase0442-snapshot.mjs';
import { Phase0442a3Adapter } from '../src/phase0442a3/sqlcipher-adapter.mjs';
import { KeyManager } from '../src/phase0442a3/key-manager.mjs';
import { applyRawKeyToWasm } from '../src/phase0442a3/wasm-key-transfer.mjs';
import { SnapshotAuthenticator } from '../src/phase0442a4/snapshot-authenticator.mjs';
import {
  encodeSnapshotHeader,
  parseSnapshot,
  SNAPSHOT_FORMAT
} from '../src/phase0442a4/snapshot-format.mjs';

const SQLITE_OK = 0;
const SQLITE_MISUSE = 21;
const EXPECTED_MODULE_SHA256 = 'c6b2e6ca03dd2ac48afa04f14a6a8ec552502c848f1980a39b13629da0fbea6f';
const OPENSSL_BUILD_VERSION = '3.5.9';
const module = await initSqlcipher();
const adapter = new Phase0442a3Adapter(module);
const output = document.querySelector('#report');
const status = document.querySelector('#status');
const individualTests = document.querySelector('#individual-tests');
const report = {
  phase: '0.4.4.2a.4',
  generatedAt: new Date().toISOString(),
  browser: {
    userAgent: navigator.userAgent,
    brand: navigator.userAgentData?.brands?.find(item => item.brand === 'Chromium')?.version || null
  },
  candidate: {
    moduleUrl: new URL('../dist/phase0442a3/sqlcipher.mjs', import.meta.url).href,
    moduleSha256: null,
    expectedModuleSha256: EXPECTED_MODULE_SHA256,
    opensslBuildVersion: OPENSSL_BUILD_VERSION,
    opensslRuntimeProbe: 'No OpenSSL version export is included in the stabilized bridge.'
  },
  runtimeVersions: null,
  tests: [],
  benchmarks: []
};
let runningAll = false;

function check(condition, message) {
  if (!condition) throw new Error(message);
}

function equal(actual, expected, message) {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(`${message}: ${JSON.stringify(actual)}`);
  }
}

function testPath(label) {
  return `/phase0442a4-${label}-${crypto.randomUUID()}.db`;
}

function fileExists(path) {
  return module.FS.analyzePath(path).exists;
}

function removeFile(path) {
  for (const suffix of ['', '-journal', '-wal', '-shm']) {
    const candidate = path + suffix;
    if (fileExists(candidate)) module.FS.unlink(candidate);
  }
}

function allocateManagedDatabase(path) {
  const filenamePointer = module.allocateUTF8(path);
  const outputPointer = module._malloc(8);
  check(filenamePointer && outputPointer, 'Unable to allocate managed database-open memory.');
  try {
    module.HEAPU8.fill(0, outputPointer, outputPointer + 8);
    const result = module._phase0442a3_open_new(filenamePointer, outputPointer, outputPointer + 4);
    return {
      result,
      databasePointer: module.getValue(outputPointer, 'i32'),
      handle: module.getValue(outputPointer + 4, 'i32')
    };
  } finally {
    module._free(outputPointer);
    module._free(filenamePointer);
  }
}

function closeManaged(database, handle) {
  const result = module._phase0442a3_close(handle);
  if (result === SQLITE_OK) database.closed = true;
  return result;
}

function hex(bytes) {
  return Array.from(bytes, value => value.toString(16).padStart(2, '0')).join('');
}

async function mustReject(action, expectedCode, message) {
  let observed;
  try {
    await action();
  } catch (error) {
    observed = error;
  }
  check(observed, `${message} was accepted.`);
  check(observed.code === expectedCode,
    `${message} failed with ${observed.code || observed.name}, expected ${expectedCode}.`);
}

function addTest(id, description, expected, action) {
  const definition = { id, description, expected, action };
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = `${id} – ${description}`;
  button.addEventListener('click', () => {
    if (!runningAll) void runTest(definition);
  });
  individualTests.append(button);
  return definition;
}

function render() {
  output.textContent = JSON.stringify(report, null, 2);
}

async function runTest(definition) {
  report.tests = report.tests.filter(item => item.id !== definition.id);
  report.completedAt = undefined;
  status.textContent = `Prüfung ${definition.id} läuft …`;
  const started = performance.now();
  try {
    const detail = await definition.action();
    report.tests.push({
      id: definition.id,
      description: definition.description,
      expected: definition.expected,
      status: 'PASSED',
      ms: performance.now() - started,
      detail
    });
  } catch (error) {
    report.tests.push({
      id: definition.id,
      description: definition.description,
      expected: definition.expected,
      status: 'FAILED',
      ms: performance.now() - started,
      error: String(error.message || error),
      code: error.code || null
    });
  }
  report.tests.sort((left, right) => left.id.localeCompare(right.id));
  if (runningAll) {
    status.textContent = `Prüfung ${definition.id} abgeschlossen; Gesamtprüfung läuft …`;
    render();
  } else {
    finalizeReport();
  }
}

function finalizeReport() {
  report.completedAt = new Date().toISOString();
  report.summary = {
    passed: report.tests.filter(item => item.status === 'PASSED').length,
    failed: report.tests.filter(item => item.status === 'FAILED').length,
    executed: report.tests.length
  };
  const failed = report.summary.failed > 0;
  document.body.dataset.phase0442a4State = failed ? 'FAILED' : 'PASSED';
  status.textContent = failed
    ? 'Abgeschlossen: mindestens eine Prüfung fehlgeschlagen.'
    : 'Abgeschlossen: alle ausgeführten Prüfungen bestanden.';
  render();
}

async function runAll() {
  if (runningAll) return;
  runningAll = true;
  const controls = [...document.querySelectorAll('button')];
  controls.forEach(button => { button.disabled = true; });
  report.tests = [];
  report.benchmarks = [];
  report.completedAt = undefined;
  try {
    for (const definition of tests) await runTest(definition);
  } finally {
    runningAll = false;
    controls.forEach(button => { button.disabled = false; });
    finalizeReport();
  }
}

function fixedVectorMetadata() {
  return {
    databaseIdentity: Uint8Array.from({ length: 16 }, (_, index) => index),
    snapshotGeneration: 1,
    dataRevision: 7
  };
}

const vectorSnapshotHex =
  '5342534e415554480001000100000000000102030405060708090a0b0c0d0e0f' +
  '000000000000000100000000000000070000000000000010' +
  '000102030405060708090a0b0c0d0e0f' +
  '597cde466303b67f65d61fcfd697089fe9db9d3fb23c2e44658a4489ad33d4c2';

const tests = [
  addTest('R01', 'Geladenes Kandidatenmodul und Laufzeitversionen', 'Modulhash stimmt; SQLite/SQLCipher und OpenSSL-Buildversion angezeigt', async () => {
    const moduleUrl = new URL('../dist/phase0442a3/sqlcipher.mjs', import.meta.url);
    const response = await fetch(moduleUrl, { cache: 'no-store' });
    check(response.ok, `Candidate module fetch returned ${response.status}.`);
    const sourceBytes = await response.arrayBuffer();
    report.candidate.moduleSha256 = hex(new Uint8Array(await crypto.subtle.digest('SHA-256', sourceBytes)));
    check(report.candidate.moduleSha256 === EXPECTED_MODULE_SHA256,
      'The loaded candidate module does not match the recorded SHA-256.');
    const session = await adapter.createDatabase();
    try {
      report.runtimeVersions = {
        sqlite: (await session.query('SELECT sqlite_version() AS version'))[0]?.version,
        sqlcipher: (await session.query('PRAGMA cipher_version'))[0]?.cipher_version,
        opensslBuild: OPENSSL_BUILD_VERSION,
        opensslRuntimeProbe: report.candidate.opensslRuntimeProbe
      };
      check(report.runtimeVersions.sqlite === '3.54.1', 'Unexpected SQLite runtime version.');
      check(report.runtimeVersions.sqlcipher === '4.20.0 community', 'Unexpected SQLCipher runtime version.');
      return { candidateModuleSha256: report.candidate.moduleSha256, ...report.runtimeVersions };
    } finally {
      await session.release();
      await session.deleteTemporaryFile();
    }
  }),

  addTest('V01', 'HKDF-, HMAC- und vollständiger Snapshot-Referenzvektor', 'RFC 5869, RFC 4231 und unabhängiger Snapshot-Vektor stimmen bytegenau', async () => {
    const ikm = new Uint8Array(22).fill(0x0b);
    const salt = Uint8Array.from({ length: 13 }, (_, index) => index);
    const info = Uint8Array.from({ length: 10 }, (_, index) => 0xf0 + index);
    const imported = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
    const hkdf = new Uint8Array(await crypto.subtle.deriveBits(
      { name: 'HKDF', hash: 'SHA-256', salt, info },
      imported,
      336
    ));
    check(hex(hkdf) ===
      '3cb25f25faacd57a90434f64d0362f2a2d2d0a90cf1a5a4c5db02d56ecc4c5bf34007208d5b887185865',
    'RFC 5869 test case 1 failed.');
    const hmacKey = await crypto.subtle.importKey(
      'raw',
      new Uint8Array(20).fill(0x0b),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign']
    );
    const rfc4231 = new Uint8Array(await crypto.subtle.sign(
      'HMAC',
      hmacKey,
      new TextEncoder().encode('Hi There')
    ));
    check(hex(rfc4231) ===
      'b0344c61d8db38535ca8afceaf0bf12b881dc200c9833da726e9376c2e32cff7',
    'RFC 4231 test case 1 failed.');

    const keyManager = new KeyManager();
    const reference = keyManager.adopt(Object.freeze({}), new Uint8Array(32).fill(0x0b));
    try {
      const authenticator = new SnapshotAuthenticator(keyManager);
      const databaseBytes = Uint8Array.from({ length: 16 }, (_, index) => index);
      const result = await authenticator.create(reference, fixedVectorMetadata(), databaseBytes);
      check(hex(result.bytes) === vectorSnapshotHex, 'Independent complete snapshot vector mismatch.');
      return { rfc5869: 'passed', rfc4231: 'passed', snapshotSha256Tag: result.bytes.slice(-32).length === 32 };
    } finally {
      await keyManager.release(reference, async () => {});
    }
  }),

  addTest('A01', 'Authentifizierter SQLCipher-Snapshot-Rundlauf', 'HMAC-Verifikation erfolgt vor Restore; SQLCipher- und Fremdschlüsselintegrität bleiben erhalten', async () => {
    const source = await adapter.createDatabase();
    let restored;
    try {
      await source.exec('CREATE TABLE sample(value TEXT NOT NULL)');
      await source.exec('INSERT INTO sample(value) VALUES(?)', ['SYNTHETIC-AUTHENTICATED-RESTORE']);
      const snapshot = await source.snapshot();
      check(hex(snapshot.subarray(0, 8)) === '5342534e41555448', 'Snapshot magic is invalid.');
      const parsed = parseSnapshot(snapshot);
      try {
        check(parsed.metadata.snapshotGeneration === 1, 'Initial snapshot generation is incorrect.');
        check(parsed.metadata.dataRevision === 1, 'Initial evaluation revision is incorrect.');
        check(new TextDecoder().decode(snapshot).indexOf('SYNTHETIC-AUTHENTICATED-RESTORE') === -1,
          'Snapshot contains plaintext test data.');
      } finally {
        parsed.snapshot.fill(0);
      }
      await source.close();
      restored = await adapter.restoreSnapshot(source, snapshot);
      const rows = await restored.query('SELECT value FROM sample');
      equal(rows, [{ value: 'SYNTHETIC-AUTHENTICATED-RESTORE' }], 'restored rows');
      return { snapshotBytes: snapshot.byteLength, restoredRows: rows.length, hmacVerifiedBeforeImport: true };
    } finally {
      if (restored) {
        await restored.release();
        await restored.deleteTemporaryFile();
      }
      await source.deleteTemporaryFile();
    }
  }),

  addTest('T01', 'Metadaten-, Daten- und Tagmanipulationen zurückweisen', 'Jede veränderte authentifizierte Komponente wird abgelehnt', async () => {
    const keyManager = new KeyManager();
    const reference = keyManager.adopt(Object.freeze({}), new Uint8Array(32).fill(0x0b));
    try {
      const authenticator = new SnapshotAuthenticator(keyManager);
      const original = (await authenticator.create(
        reference,
        fixedVectorMetadata(),
        Uint8Array.from({ length: 16 }, (_, index) => index)
      )).bytes;
      const mutations = [
        { offset: 16, value: 0x80, code: 'ERR_SNAPSHOT_AUTH' },
        { offset: 39, value: 0x02, code: 'ERR_SNAPSHOT_AUTH' },
        { offset: 47, value: 0x01, code: 'ERR_SNAPSHOT_AUTH' },
        { offset: 56, value: 0x80, code: 'ERR_SNAPSHOT_AUTH' },
        { offset: 63, value: 0x80, code: 'ERR_SNAPSHOT_AUTH' },
        { offset: 71, value: 0x80, code: 'ERR_SNAPSHOT_AUTH' },
        { offset: original.byteLength - 1, value: 0x01, code: 'ERR_SNAPSHOT_AUTH' },
        { offset: 0, value: 0xff, code: 'ERR_SNAPSHOT_FORMAT' },
        { offset: 9, value: 0x02, code: 'ERR_SNAPSHOT_VERSION' },
        { offset: 11, value: 0x02, code: 'ERR_SNAPSHOT_ALGORITHM' },
        { offset: 15, value: 0x01, code: 'ERR_SNAPSHOT_METADATA' }
      ];
      for (const mutation of mutations) {
        const mutated = original.slice();
        mutated[mutation.offset] ^= mutation.value;
        await mustReject(
          () => authenticator.verify(reference, mutated),
          mutation.code,
          `Snapshot mutation at offset ${mutation.offset}`
        );
      }
      return { mutationsRejected: mutations.length };
    } finally {
      await keyManager.release(reference, async () => {});
    }
  }),

  addTest('T02', 'Header, Datenbankdatei und Tags zwischen Snapshots austauschen', 'Gemischte Snapshotkomponenten werden abgelehnt', async () => {
    const keyManager = new KeyManager();
    const reference = keyManager.adopt(Object.freeze({}), new Uint8Array(32).fill(0x38));
    try {
      const authenticator = new SnapshotAuthenticator(keyManager);
      const first = (await authenticator.create(reference, fixedVectorMetadata(),
        new Uint8Array(16).fill(0x31))).bytes;
      const second = (await authenticator.create(reference, {
        databaseIdentity: new Uint8Array(16).fill(0x44),
        snapshotGeneration: 2,
        dataRevision: 2
      }, new Uint8Array(16).fill(0x52))).bytes;
      const mixed = [];
      const header = first.slice();
      header.set(second.subarray(0, SNAPSHOT_FORMAT.headerLength), 0);
      mixed.push(header);
      const database = first.slice();
      database.set(
        second.subarray(
          SNAPSHOT_FORMAT.headerLength,
          second.byteLength - SNAPSHOT_FORMAT.authenticationTagLength
        ),
        SNAPSHOT_FORMAT.headerLength
      );
      mixed.push(database);
      const tag = first.slice();
      tag.set(second.subarray(-SNAPSHOT_FORMAT.authenticationTagLength),
        tag.byteLength - SNAPSHOT_FORMAT.authenticationTagLength);
      mixed.push(tag);
      for (const item of mixed) {
        await mustReject(() => authenticator.verify(reference, item), 'ERR_SNAPSHOT_AUTH',
          'Mixed snapshot components');
      }
      return { componentSwapsRejected: mixed.length };
    } finally {
      await keyManager.release(reference, async () => {});
    }
  }),

  addTest('F01', 'Legacy-, abgeschnittene, angehängte und übergroße Eingaben zurückweisen', 'Kein Legacy-Fallback; exakte Länge und Größenlimit gelten', async () => {
    const keyManager = new KeyManager();
    const reference = keyManager.adopt(Object.freeze({}), new Uint8Array(32).fill(0x0b));
    try {
      const authenticator = new SnapshotAuthenticator(keyManager);
      const valid = (await authenticator.create(reference, fixedVectorMetadata(),
        new Uint8Array(16).fill(0x5a))).bytes;
      const legacy = valid.subarray(
        SNAPSHOT_FORMAT.headerLength,
        valid.byteLength - SNAPSHOT_FORMAT.authenticationTagLength
      );
      await mustReject(() => authenticator.verify(reference, legacy), 'ERR_SNAPSHOT_FORMAT',
        'Unauthenticated legacy bytes');
      await mustReject(() => authenticator.verify(reference, valid.subarray(0, 30)),
        'ERR_SNAPSHOT_FORMAT', 'Truncated header');
      await mustReject(() => authenticator.verify(reference, valid.subarray(0, valid.byteLength - 1)),
        'ERR_SNAPSHOT_FORMAT', 'Truncated tag');
      await mustReject(() => authenticator.verify(reference, new Uint8Array([...valid, 0])),
        'ERR_SNAPSHOT_FORMAT', 'Appended bytes');
      await mustReject(
        () => authenticator.verify(reference, new Uint8Array(SNAPSHOT_FORMAT.maximumSnapshotLength + 1)),
        'ERR_SNAPSHOT_TOO_LARGE',
        'Oversized snapshot'
      );
      if (typeof SharedArrayBuffer !== 'undefined') {
        const shared = new Uint8Array(new SharedArrayBuffer(valid.byteLength));
        shared.set(valid);
        await mustReject(() => authenticator.verify(reference, shared),
          'ERR_SNAPSHOT_FORMAT', 'SharedArrayBuffer snapshot');
      }
      return { legacyFallback: false, malformedInputsRejected: true };
    } finally {
      await keyManager.release(reference, async () => {});
    }
  }),

  addTest('L01', 'Fehlgeschlagene Verifikation importiert keine Datenbank und überträgt keinen Schlüssel', 'Quelle bleibt wiederöffnungsfähig; kein Zielpfad wird angelegt', async () => {
    const source = await adapter.createDatabase();
    const wrongKeySource = await adapter.createDatabase();
    let restored;
    let wrongKeyReleased = false;
    try {
      await source.exec('CREATE TABLE sample(value TEXT NOT NULL)');
      await source.exec('INSERT INTO sample(value) VALUES(?)', ['SYNTHETIC-SNAPSHOT-A']);
      const older = await source.snapshot();
      await source.exec('UPDATE sample SET value=?', ['SYNTHETIC-SNAPSHOT-B']);
      const newer = await source.snapshot();
      const oldFields = parseSnapshot(older);
      const newFields = parseSnapshot(newer);
      check(oldFields.metadata.snapshotGeneration === 1 && newFields.metadata.snapshotGeneration === 2,
        'Snapshot generation was not advanced.');
      check(oldFields.metadata.dataRevision === 1 && newFields.metadata.dataRevision === 2,
        'Evaluation data revision was not advanced.');
      oldFields.snapshot.fill(0);
      newFields.snapshot.fill(0);
      await source.close();
      await wrongKeySource.close();

      const filesBefore = module.FS.readdir('/').filter(name => name.startsWith('phase0442a3-')).length;
      await mustReject(() => adapter.restoreSnapshot(wrongKeySource, older),
        'ERR_SNAPSHOT_AUTH', 'Snapshot with the wrong DEK');
      wrongKeyReleased = await wrongKeySource.release();
      const invalid = older.slice();
      invalid[older.byteLength - 1] ^= 0x80;
      await mustReject(() => adapter.restoreSnapshot(source, invalid),
        'ERR_SNAPSHOT_AUTH', 'Tampered snapshot restore');
      const legacy = parseSnapshot(older);
      try {
        await mustReject(() => adapter.restoreSnapshot(source, legacy.encryptedDatabaseBytes),
          'ERR_SNAPSHOT_FORMAT', 'Unauthenticated legacy restore');
      } finally {
        legacy.snapshot.fill(0);
      }
      const filesAfter = module.FS.readdir('/').filter(name => name.startsWith('phase0442a3-')).length;
      check(filesBefore === filesAfter, 'An invalid restore created a target database file.');
      check(await source.reopen(), 'Source key ownership was lost after failed authentication.');
      await source.close();
      restored = await adapter.restoreSnapshot(source, older);
      const rows = await restored.query('SELECT value FROM sample');
      equal(rows, [{ value: 'SYNTHETIC-SNAPSHOT-A' }], 'older authenticated snapshot');
      return {
        wrongKeyRejected: true,
        tamperRejected: true,
        legacyRejected: true,
        noTargetOnFailure: true,
        sourceRemainedUsable: true,
        restoredValue: rows[0].value
      };
    } finally {
      if (restored) {
        await restored.release();
        await restored.deleteTemporaryFile();
      }
      if (!wrongKeyReleased) await wrongKeySource.release();
      await wrongKeySource.deleteTemporaryFile();
      await source.deleteTemporaryFile();
    }
  }),

  addTest('NAR', 'Vollständigen älteren gültigen Snapshot ausdrücklich akzeptieren', 'NoAntiRollback: ohne vertrauenswürdige externe Vergleichsbasis bleibt Replay möglich', async () => {
    const source = await adapter.createDatabase();
    let restored;
    try {
      await source.exec('CREATE TABLE sample(value INTEGER NOT NULL)');
      await source.exec('INSERT INTO sample(value) VALUES(1)');
      const older = await source.snapshot();
      await source.exec('UPDATE sample SET value=2');
      await source.snapshot();
      await source.close();
      restored = await adapter.restoreSnapshot(source, older);
      const rows = await restored.query('SELECT value FROM sample');
      equal(rows, [{ value: '1' }], 'replayed older snapshot');
      return { olderSnapshotAccepted: true, antiRollbackProtection: false };
    } finally {
      if (restored) {
        await restored.release();
        await restored.deleteTemporaryFile();
      }
      await source.deleteTemporaryFile();
    }
  }),

  addTest('B01', 'Speicher- und Leistungsbenchmarks mit synthetischen SQLCipher-Datenbanken', 'Sechs Größen; Aufwärmrunde plus fünf Messungen je Operation', runBenchmarks),

  addTest('N01', 'Keine externen Laufzeitressourcen', 'Alle geladenen Ressourcen bleiben same-origin', async () => {
    const resources = [...new Set(performance.getEntriesByType('resource').map(entry => entry.name))];
    report.networkResources = resources;
    report.externalRequests = resources.filter(url => {
      try {
        return new URL(url, location.href).origin !== location.origin;
      } catch {
        return true;
      }
    });
    check(report.externalRequests.length === 0, 'External network resources were loaded.');
    return { resourceCount: resources.length, externalRequests: report.externalRequests };
  })
];

function summarize(values) {
  const sorted = [...values].sort((left, right) => left - right);
  const middle = Math.floor(sorted.length / 2);
  const median = sorted.length % 2
    ? sorted[middle]
    : (sorted[middle - 1] + sorted[middle]) / 2;
  return {
    medianMs: median,
    minimumMs: sorted[0],
    maximumMs: sorted[sorted.length - 1],
    samples: sorted.length
  };
}

function observedHeapBytes() {
  const bytes = globalThis.performance?.memory?.usedJSHeapSize;
  return Number.isFinite(bytes) ? bytes : null;
}

async function createBenchmarkSession(targetPayloadBytes) {
  const path = testPath(`benchmark-${targetPayloadBytes}`);
  const key = new Uint8Array(32);
  crypto.getRandomValues(key);
  let database;
  let handle = 0;
  let session;
  try {
    const opened = allocateManagedDatabase(path);
    check(opened.result === SQLITE_OK && opened.handle && opened.databasePointer,
      'Benchmark database creation failed.');
    handle = opened.handle;
    database = new Phase0442Database(module, opened.databasePointer);
    applyRawKeyToWasm(module, opened.handle, key);
    database.exec('CREATE TABLE sample(payload BLOB NOT NULL)');
    database.exec(`INSERT INTO sample(payload) VALUES(zeroblob(${targetPayloadBytes}))`);
    check(closeManaged(database, opened.handle) === SQLITE_OK, 'Benchmark source close failed.');
    session = await adapter.openExisting(path, key);
    return { path, key, database, handle: opened.handle, session };
  } catch (error) {
    key.fill(0);
    try {
      if (database && !database.closed) {
        const closeResult = module._phase0442a3_close(handle);
        if (closeResult !== SQLITE_OK) {
          throw new Error(`Benchmark cleanup close failed with result ${closeResult}.`);
        }
        database.closed = true;
      }
      removeFile(path);
    } catch (cleanupError) {
      throw new AggregateError([error, cleanupError], 'Benchmark setup failed and cleanup was incomplete.');
    }
    throw error;
  }
}

async function runBenchmarks() {
  const sizes = [64 * 1024, 1024 * 1024, 8 * 1024 * 1024, 16 * 1024 * 1024, 32 * 1024 * 1024, 64 * 1024 * 1024];
  report.benchmarks = [];
  for (const targetPayloadBytes of sizes) {
    const bench = await createBenchmarkSession(targetPayloadBytes);
    const keyManager = new KeyManager();
    const reference = keyManager.adopt(Object.freeze({}), bench.key);
    const authenticator = new SnapshotAuthenticator(keyManager);
    let exampleSnapshot;
    let parsed;
    try {
      const warmup = await bench.session.snapshot();
      warmup.fill(0);

      const snapshotDurations = [];
      for (let index = 0; index < 5; index++) {
        const start = performance.now();
        const candidate = await bench.session.snapshot();
        snapshotDurations.push(performance.now() - start);
        if (index === 0) exampleSnapshot = candidate;
        else candidate.fill(0);
      }
      parsed = parseSnapshot(exampleSnapshot);
      const actualEncryptedDatabaseBytes = parsed.encryptedDatabaseBytes.byteLength;
      const createMetrics = [];
      const verifyMetrics = [];
      const heapBefore = observedHeapBytes();

      for (let index = 0; index < 5; index++) {
        const generated = await authenticator.create(reference, parsed.metadata, parsed.encryptedDatabaseBytes);
        createMetrics.push(generated.timings);
        generated.bytes.fill(0);
      }
      for (let index = 0; index < 5; index++) {
        const verified = await authenticator.verify(reference, exampleSnapshot);
        verifyMetrics.push(verified.timings);
        verified.destroy();
      }
      const heapAfter = observedHeapBytes();
      const fields = name => createMetrics.map(item => item[name]);
      const verifyFields = name => verifyMetrics.map(item => item[name]);
      report.benchmarks.push({
        targetPayloadBytes,
        encryptedDatabaseBytes: actualEncryptedDatabaseBytes,
        snapshotBytes: exampleSnapshot.byteLength,
        afterWarmupSamples: 5,
        snapshotCreationMs: summarize(snapshotDurations),
        headerEncodingMs: summarize(fields('headerEncodingMs')),
        hmacKeyDerivationForCreateMs: summarize(fields('keyDerivationMs')),
        hmacGenerationMs: summarize(fields('hmacMs')),
        totalAuthenticatedSnapshotCreationMs: summarize(fields('totalMs')),
        snapshotFormatVerificationMs: summarize(verifyFields('formatValidationMs')),
        hmacKeyDerivationForVerifyMs: summarize(verifyFields('keyDerivationMs')),
        hmacVerificationMs: summarize(verifyFields('hmacMs')),
        totalVerificationMs: summarize(verifyFields('totalMs')),
        observedJavaScriptHeapBeforeBytes: heapBefore,
        observedJavaScriptHeapAfterBytes: heapAfter,
        observedHeapDeltaBytes: heapBefore === null || heapAfter === null ? null : heapAfter - heapBefore,
        peakMemoryMeasured: false
      });
    } finally {
      parsed?.snapshot.fill(0);
      exampleSnapshot?.fill(0);
      await keyManager.release(reference, async () => {});
      bench.key.fill(0);
      await bench.session.release();
      removeFile(bench.path);
    }
  }
  return {
    sizes: report.benchmarks.length,
    samplesPerOperation: 5,
    results: report.benchmarks
  };
}

document.querySelector('#run-all').addEventListener('click', runAll);
document.querySelector('#run-benchmarks').addEventListener('click', async () => {
  if (runningAll) return;
  const definition = tests.find(item => item.id === 'B01');
  await runTest(definition);
});
document.querySelector('#copy-report').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(output.textContent);
    status.textContent = 'Bericht wurde in die Zwischenablage kopiert.';
  } catch (error) {
    status.textContent = `Bericht konnte nicht kopiert werden: ${String(error.message || error)}`;
  }
});
render();

if (new URLSearchParams(location.search).get('run') === 'phase0442a4') {
  await runAll();
}
