const requestedCandidate = new URLSearchParams(location.search).get('candidate');
const candidate = requestedCandidate === 'phase0442a' ||
  requestedCandidate === 'phase0442a-repro' ||
  requestedCandidate === 'phase0442a3'
  ? requestedCandidate
  : 'phase0442';
const candidateModulePath = candidate === 'phase0442a' || candidate === 'phase0442a-repro'
  ? `../custom-build/${candidate}/dist/sqlcipher.mjs`
  : candidate === 'phase0442a3'
    ? '../dist/phase0442a3/sqlcipher.mjs'
  : '../custom-build/phase0442/dist/sqlcipher.mjs';
const { default: initSqlcipher } = await import(candidateModulePath);
import {
  createPhase0442Api,
  IndexedDbSnapshotStore,
  openSnapshotSession
} from '../src/phase0442-snapshot.mjs';

const output = document.querySelector('#report');
const status = document.querySelector('#status');
const marker = 'PHASE0442-SYNTHETIC-äö😀-MARKER';
const passphrase = 'Phase0442-Test-Passphrase-Ä-😀';
const wrongPassphrase = 'Phase0442-Wrong-Passphrase-Ä-😀';
const report = {
  phase: candidate === 'phase0442a3'
    ? '0.4.4.2a.3'
    : candidate === 'phase0442a' || candidate === 'phase0442a-repro'
      ? '0.4.4.2a'
      : '0.4.4.2',
  generatedAt: new Date().toISOString(),
  selectedBuild: {
    id: candidate,
    modulePath: candidateModulePath
  },
  browser: {
    userAgent: navigator.userAgent,
    brand: navigator.userAgentData?.brands?.find(item => item.brand === 'Chromium')?.version || null
  },
  runtimeVersions: null,
  tests: [],
  boundaries: []
};

const check = (condition, message) => {
  if (!condition) throw new Error(message);
};

const equal = (actual, expected, message) => {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(`${message}: ${JSON.stringify(actual)}`);
  }
};

async function test(id, description, action) {
  const start = performance.now();
  try {
    const detail = await action();
    report.tests.push({
      id,
      description,
      status: 'PASSED',
      ms: performance.now() - start,
      ...(detail === undefined ? {} : { detail })
    });
  } catch (error) {
    report.tests.push({
      id,
      description,
      status: 'FAILED',
      ms: performance.now() - start,
      error: String(error.message || error)
    });
  }
  output.textContent = JSON.stringify(report, null, 2);
}

function mustThrow(action, label) {
  try {
    action();
  } catch {
    return;
  }
  throw new Error(`${label} was accepted.`);
}

async function mustReject(action, label) {
  try {
    await action();
  } catch {
    return;
  }
  throw new Error(`${label} was accepted.`);
}

async function loadApi() {
  return createPhase0442Api(await initSqlcipher());
}

function setKey(api, db, value) {
  const bytes = new TextEncoder().encode(value);
  const pointer = api.module._malloc(bytes.byteLength);
  if (!pointer) throw new Error('Unable to allocate passphrase memory.');
  try {
    api.module.HEAPU8.set(bytes, pointer);
    const result = api.module._phase0442_set_key(db.dbPtr, pointer, bytes.byteLength);
    if (result !== 0) throw new Error(`Passphrase set failed with ${result}.`);
  } finally {
    api.module.HEAPU8.fill(0, pointer, pointer + bytes.byteLength);
    api.module._free(pointer);
    bytes.fill(0);
  }
}

async function deleteDatabase(indexedDB, name) {
  await new Promise((resolve, reject) => {
    const request = indexedDB.deleteDatabase(name);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error || new Error('Unable to delete test database.'));
    request.onblocked = () => reject(new Error('Test database deletion was blocked.'));
  });
}

function recordExternalRequests() {
  const resources = [...new Set(performance.getEntriesByType('resource').map(entry => entry.name))];
  const externalRequests = resources
    .filter(url => new URL(url, location.href).origin !== location.origin);
  report.networkResources = resources;
  report.externalRequests = externalRequests;
  report.tests.push({
    id: 'N01',
    description: 'No external network resources are loaded',
    status: externalRequests.length === 0 ? 'PASSED' : 'FAILED',
    ...(externalRequests.length === 0 ? {} : { detail: externalRequests })
  });
}

async function run() {
  const dataId = `phase0442-${crypto.randomUUID()}`;
  const storeName = `spiderbasic-phase0442-${crypto.randomUUID()}`;
  const store = new IndexedDbSnapshotStore({ databaseName: storeName });
  let session;
  let restored;
  let rawDb;
  let rawApi;
  const rawPath = `/phase0442-raw-${crypto.randomUUID()}.db`;

  try {
    session = await openSnapshotSession({ initialize: initSqlcipher, passphrase, dataId, store });
    await test('V01', 'Read SQLite and SQLCipher versions from the loaded WASM', () => {
      const sqlite = session.query('SELECT sqlite_version() AS version')[0]?.version;
      const sqlcipher = session.query('PRAGMA cipher_version')[0]?.cipher_version;
      check(typeof sqlite === 'string' && sqlite.length > 0, 'SQLite runtime version is missing.');
      check(typeof sqlcipher === 'string' && sqlcipher.length > 0, 'SQLCipher runtime version is missing.');
      report.runtimeVersions = { sqlite, sqlcipher };
      return report.runtimeVersions;
    });

    await test('A01', 'Authorizer allows required SQL and blocks unsafe operations', () => {
      session.exec('CREATE TABLE sample(id INTEGER PRIMARY KEY, value TEXT NOT NULL, payload BLOB)');
      session.exec('INSERT INTO sample(value, payload) VALUES(?, ?)', [marker, new Uint8Array([0, 128, 255, 0])]);
      equal(session.query('SELECT id, value FROM sample'), [{ id: '1', value: marker }], 'insert/select');
      equal(Array.from(session.query('SELECT payload FROM sample')[0].payload), [0, 128, 255, 0], 'BLOB round trip');
      equal(session.query('PRAGMA table_info(sample)').length, 3, 'table_info');
      equal(session.query('PRAGMA foreign_key_check'), [], 'foreign_key_check');
      equal(session.query('PRAGMA cipher_version').length, 1, 'cipher_version');

      const denied = [
        ['ATTACH', () => session.exec(`ATTACH DATABASE '/phase0442-plain.db' AS plain KEY ''`)],
        ['journal mode change', () => session.query('PRAGMA journal_mode=MEMORY')],
        ['writable_schema', () => session.exec('PRAGMA writable_schema=ON')],
        ['temporary table', () => session.exec('CREATE TEMP TABLE phase0442_temp(value)')],
        ['key change', () => session.exec("PRAGMA key='another passphrase'")],
        ['rekey', () => session.exec("PRAGMA rekey='another passphrase'")],
        ['cipher export', () => session.query("SELECT sqlcipher_export('main')")],
        ['extension loading', () => session.query("SELECT load_extension('missing')")],
        ['VACUUM INTO', () => session.exec("VACUUM INTO '/phase0442-vacuum.db'")]
      ];
      for (const [label, action] of denied) {
        mustThrow(action, label);
        report.boundaries.push({ operation: label, outcome: 'DENIED' });
      }
      return { acceptedSql: ['CREATE TABLE', 'INSERT', 'SELECT', 'PRAGMA table_info', 'PRAGMA foreign_key_check'] };
    });

    await test('A02', 'DETACH is denied and transaction state is inspected', async () => {
      rawApi = await loadApi();
      rawDb = rawApi.open(rawPath);
      setKey(rawApi, rawDb, passphrase);
      rawDb.query('SELECT count(*) FROM sqlite_master');
      const providerVersion = rawDb.query('PRAGMA cipher_provider_version')[0]?.cipher_provider_version;
      check(typeof providerVersion === 'string' && providerVersion.length > 0,
        'Crypto provider runtime version is missing.');
      report.runtimeVersions.openSSLProvider = providerVersion;
      rawDb.exec("ATTACH DATABASE ':memory:' AS phase0442_attached");
      equal(rawDb.query('PRAGMA database_list').length, 2, 'pre-authorizer attach');
      const installed = rawApi.module._phase0442_install_authorizer(rawDb.dbPtr);
      equal(installed, 0, 'install authorizer');
      mustThrow(() => rawDb.exec('DETACH DATABASE phase0442_attached'), 'DETACH');
      report.boundaries.push({ operation: 'DETACH', outcome: 'DENIED' });
      rawDb.exec('CREATE TABLE phase0442_txn_probe(value)');
      rawDb.exec('BEGIN');
      rawDb.exec('INSERT INTO phase0442_txn_probe VALUES(1)');
      equal(rawApi.module._phase0442_transaction_state(rawDb.dbPtr), 2, 'write transaction state');
      equal(rawApi.module._sqlite3_get_autocommit(rawDb.dbPtr), 0, 'autocommit during transaction');
      rawDb.exec('ROLLBACK');
      equal(rawApi.module._phase0442_transaction_state(rawDb.dbPtr), 0, 'transaction state after rollback');
      return {
        attachedDatabaseWasCreatedBeforePolicy: true,
        transactionStateObserved: true,
        openSSLProvider: providerVersion
      };
    });

    await test('S01', 'An active transaction blocks snapshots without rollback', async () => {
      session.exec('BEGIN');
      session.exec('INSERT INTO sample(value) VALUES(?)', ['transaction-only']);
      await mustReject(() => session.snapshot(), 'snapshot during transaction');
      equal(session.query("SELECT value FROM sample WHERE value='transaction-only'"),
        [{ value: 'transaction-only' }], 'transaction remains active');
      session.exec('ROLLBACK');
      equal(session.query("SELECT value FROM sample WHERE value='transaction-only'"), [],
        'rollback is still controlled by caller');
      return { rolledBackByCaller: true };
    });

    await test('K01', 'Passphrase length is checked before use', async () => {
      await mustReject(() => openSnapshotSession({
        initialize: initSqlcipher,
        passphrase: 'too short',
        dataId,
        store
      }), 'short passphrase');
      return { minimumUtf8Bytes: 12, tooShortRejected: true };
    });

    let firstSnapshot;
    await test('S02', 'Encrypted bytes persist atomically without passphrase metadata', async () => {
      firstSnapshot = await session.snapshot();
      const first = await store.loadLatest(dataId);
      check(first.generation === firstSnapshot.generation, 'head generation differs');
      check(!new TextDecoder().decode(first.bytes).includes(marker), 'plaintext marker was found in the snapshot');
      const plaintextHeader = new TextEncoder().encode('SQLite format 3\0');
      check(!plaintextHeader.every((byte, index) => first.bytes[index] === byte),
        'unexpected plaintext SQLite header');
      const database = await store.open();
      const record = await new Promise((resolve, reject) => {
        const transaction = database.transaction('snapshots', 'readonly');
        const request = transaction.objectStore('snapshots').get([dataId, first.generation]);
        let value;
        request.onsuccess = () => { value = request.result; };
        request.onerror = () => reject(request.error || new Error('Unable to inspect snapshot metadata.'));
        transaction.oncomplete = () => resolve(value);
        transaction.onerror = () => reject(transaction.error || new Error('Metadata read failed.'));
        transaction.onabort = () => reject(transaction.error || new Error('Metadata read aborted.'));
      });
      check(!Object.keys(record).some(key => /passphrase|password/i.test(key)), 'passphrase metadata was stored');
      return { generation: first.generation, bytes: first.bytes.byteLength, passphraseStored: false };
    });

    await test('S03', 'Generations advance and the previous snapshot remains available', async () => {
      session.exec('INSERT INTO sample(value) VALUES(?)', ['second generation']);
      const second = await session.snapshot();
      check(second.generation === firstSnapshot.generation + 1, 'generation did not advance');
      const previous = await store.readGeneration(dataId, firstSnapshot.generation);
      check(previous.bytes.byteLength > 0, 'previous generation was not retained');
      const latest = await store.loadLatest(dataId);
      equal(latest.generation, second.generation, 'latest generation');
      return { previousRetained: firstSnapshot.generation, latest: second.generation };
    });

    await test('R01', 'Fresh WASM instance restores and verifies the snapshot', async () => {
      const latest = await store.loadLatest(dataId);
      restored = await openSnapshotSession({
        initialize: initSqlcipher,
        passphrase,
        dataId,
        store,
        bytes: latest.bytes
      });
      equal(restored.query('SELECT value FROM sample ORDER BY id'),
        [{ value: marker }, { value: 'second generation' }], 'restored rows');
      equal(Array.from(restored.query('SELECT payload FROM sample WHERE id=1')[0].payload),
        [0, 128, 255, 0], 'restored BLOB');
      await mustReject(async () => openSnapshotSession({
        initialize: initSqlcipher,
        passphrase: wrongPassphrase,
        dataId,
        store,
        bytes: latest.bytes
      }), 'wrong passphrase');
      return { restoredGeneration: latest.generation, wrongPassphraseRejected: true };
    });

    await test('C01', 'Open statement is counted and checked close reports SQLITE_BUSY', () => {
      const module = rawApi.module;
      const sql = module.allocateUTF8('SELECT 1');
      const statementPointer = module._malloc(4);
      let statement = 0;
      try {
        check(sql && statementPointer, 'statement allocation');
        equal(module._sqlite3_prepare_v2(rawDb.dbPtr, sql, -1, statementPointer, 0), 0, 'prepare');
        statement = module.getValue(statementPointer, 'i32');
        equal(module._sqlite3_step(statement), 100, 'step');
        equal(module._phase0442_open_statement_count(rawDb.dbPtr), 1, 'open statement count');
        equal(module._phase0442_close(rawDb.dbPtr), 5, 'close with live statement');
        check(!rawDb.closed, 'database marked closed after SQLITE_BUSY');
      } finally {
        if (statement) module._sqlite3_finalize(statement);
        module._free(statementPointer);
        module._free(sql);
      }
      equal(module._phase0442_open_statement_count(rawDb.dbPtr), 0, 'finalized statement count');
      equal(module._phase0442_close(rawDb.dbPtr), 0, 'close after finalize');
      rawDb.closed = true;
      module.FS.unlink(rawPath);
      return { busyCloseRejected: true, checkedCloseAfterFinalize: true };
    });

    await test('F01', 'Invalid storage input leaves the committed snapshot unchanged', async () => {
      await mustReject(() => store.save(dataId, new Uint8Array()), 'empty snapshot');
      const latest = await store.loadLatest(dataId);
      equal(latest.generation, firstSnapshot.generation + 1, 'head after rejected write');
      return { generationPreserved: latest.generation };
    });

    const latestBeforeRollback = await store.loadLatest(dataId);
    const firstRecord = await store.readGeneration(dataId, firstSnapshot.generation);
    const database = await store.open();
    await new Promise((resolve, reject) => {
      const transaction = database.transaction('heads', 'readwrite');
      transaction.objectStore('heads').put({
        dataId,
        generation: firstSnapshot.generation,
        highWater: latestBeforeRollback.generation,
        digest: firstRecord.digest,
        formatVersion: 1
      });
      transaction.oncomplete = resolve;
      transaction.onerror = () => reject(transaction.error || new Error('Unable to run rollback boundary probe.'));
      transaction.onabort = () => reject(transaction.error || new Error('Rollback boundary probe aborted.'));
    });
    const rolledBackHead = await store.loadLatest(dataId);
    check(rolledBackHead.generation === firstSnapshot.generation, 'older valid generation was not accepted');
    report.boundaries.push({
      operation: 'replay older valid IndexedDB head',
      outcome: 'ACCEPTED_BY_POLICY',
      antiRollback: false
    });
    report.tests.push({
      id: 'B01',
      description: 'NoAntiRollback policy is explicit: an older valid generation is accepted',
      status: 'EXPECTED_LIMITATION',
      detail: { selectedGeneration: rolledBackHead.generation, antiRollback: false }
    });

    await test('S04', 'Storage generation high-water avoids reusing a generation number', async () => {
      const next = await session.snapshot();
      equal(next.generation, latestBeforeRollback.generation + 1, 'generation after head rollback');
      return { generationAfterRollback: next.generation, antiRollback: false };
    });
  } finally {
    if (restored) await restored.close();
    if (session) await session.close();
    if (rawDb && !rawDb.closed) {
      const result = rawApi.module._phase0442_close(rawDb.dbPtr);
      if (result !== 0) throw new Error(`Raw test database close failed: ${result}`);
      rawDb.closed = true;
    }
    if (rawApi && rawApi.module.FS.analyzePath(rawPath).exists) {
      rawApi.module.FS.unlink(rawPath);
    }
    await store.close();
    await deleteDatabase(indexedDB, storeName);
  }

  recordExternalRequests();
  report.completedAt = new Date().toISOString();
  const failed = report.tests.some(item => item.status === 'FAILED');
  report.summary = {
    passed: report.tests.filter(item => item.status === 'PASSED').length,
    expectedLimitations: report.tests.filter(item => item.status === 'EXPECTED_LIMITATION').length,
    failed: report.tests.filter(item => item.status === 'FAILED').length
  };
  document.body.dataset.phase0442State = failed ? 'FAILED' : 'PASSED';
  status.textContent = failed
    ? 'Abgeschlossen: mindestens eine Prüfung fehlgeschlagen.'
    : 'Abgeschlossen: alle ausgeführten Prüfungen bestanden.';
  output.textContent = JSON.stringify(report, null, 2);
}

try {
  await run();
} catch (error) {
  recordExternalRequests();
  report.tests.push({
    id: 'HARNESS',
    status: 'FAILED',
    error: String(error.message || error)
  });
  report.completedAt = new Date().toISOString();
  report.summary = {
    passed: report.tests.filter(item => item.status === 'PASSED').length,
    expectedLimitations: report.tests.filter(item => item.status === 'EXPECTED_LIMITATION').length,
    failed: report.tests.filter(item => item.status === 'FAILED').length
  };
  document.body.dataset.phase0442State = 'FAILED';
  status.textContent = 'Abgeschlossen: mindestens eine Prüfung fehlgeschlagen.';
  output.textContent = JSON.stringify(report, null, 2);
}
