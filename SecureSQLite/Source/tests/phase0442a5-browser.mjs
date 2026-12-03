import initSqlcipher from '../dist/phase0442a5/sqlcipher.mjs';
import { SnapshotAuthenticator } from '../src/phase0442a4/snapshot-authenticator.mjs';
import { parseSnapshot } from '../src/phase0442a4/snapshot-format.mjs';
import { Phase0442a5Adapter, KeyManager } from '../src/phase0442a5/sqlcipher-adapter.mjs';

const PHASE = '0.4.4.2a.5';
const FIXED_TEST_KEY = new Uint8Array(32).fill(0x5a);
const reloadRequested = sessionStorage.getItem('phase0442a5-reload') === '1';
sessionStorage.removeItem('phase0442a5-reload');

class SyntheticKeyManager extends KeyManager {
  create(identity) {
    return this.adopt(identity, FIXED_TEST_KEY);
  }
}

const report = {
  phase: PHASE,
  generatedAt: new Date().toISOString(),
  browser: navigator.userAgent,
  environment: {
    storage: 'Emscripten MEMFS',
    worker: typeof Worker !== 'undefined',
    indexedDbAvailable: typeof indexedDB !== 'undefined'
  },
  tests: [],
  reloadProbe: null
};
const output = document.querySelector('#report');
const status = document.querySelector('#status');

function render() {
  output.textContent = JSON.stringify(report, null, 2);
}

function check(condition, message) {
  if (!condition) throw new Error(message);
}

function equalRows(actual, expected, message) {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(`${message}: ${JSON.stringify(actual)}`);
  }
}

async function run(id, description, action) {
  const started = performance.now();
  try {
    const detail = await action();
    report.tests.push({ id, description, status: 'PASSED', ms: performance.now() - started, detail });
  } catch (error) {
    report.tests.push({
      id,
      description,
      status: 'FAILED',
      ms: performance.now() - started,
      error: String(error.message || error),
      code: error.code || null
    });
  }
  render();
}

async function metadata(session) {
  const snapshot = await session.snapshot();
  const parsed = parseSnapshot(snapshot, { allowPhase5: true });
  try {
    return {
      databaseIdentity: parsed.metadata.databaseIdentity.slice(),
      snapshotGeneration: parsed.metadata.snapshotGeneration,
      dataRevision: parsed.metadata.dataRevision,
      snapshotProfile: parsed.metadata.snapshotProfile
    };
  } finally {
    parsed.metadata.databaseIdentity.fill(0);
    parsed.snapshot.fill(0);
    snapshot.fill(0);
  }
}

async function runAll() {
  let session;
  let restored;
  let phase4Reference;
  let phase4Snapshot;
  let sourceSnapshot;
  const keyManager = new SyntheticKeyManager();
  const module = await initSqlcipher();
  const adapter = new Phase0442a5Adapter(module, keyManager);
  let sourceClosed = false;
  let sourceTransferred = false;

  await run('B01', 'WASM initialization, pinned SQLCipher/SQLite runtime and compile options', async () => {
    session = await adapter.createDatabase();
    const sqlite = (await session.query('SELECT sqlite_version() AS version'))[0]?.version;
    const cipher = (await session.query('PRAGMA cipher_version'))[0]?.cipher_version;
    const options = (await session.query('PRAGMA compile_options')).map(row => row.compile_options);
    check(sqlite === '3.54.1', `Unexpected SQLite version: ${sqlite}`);
    check(cipher === '4.20.0 community', `Unexpected SQLCipher version: ${cipher}`);
    check(options.includes('ENABLE_PREUPDATE_HOOK'), 'The preupdate hook compile option is absent.');
    return { sqlite, sqlcipher: cipher, preupdateHook: true };
  });

  await run('B02', 'Encrypted database opens, writes, persists identity and closes/reopens', async () => {
    await session.exec('CREATE TABLE sample(id INTEGER PRIMARY KEY, value TEXT NOT NULL)');
    await session.exec('INSERT INTO sample(value) VALUES(?)', ['synthetic-browser-data']);
    const before = await metadata(session);
    check(before.dataRevision === 3, `Expected revision 3, got ${before.dataRevision}.`);
    await session.close();
    sourceClosed = true;
    await session.reopen();
    const after = await metadata(session);
    check(JSON.stringify([...before.databaseIdentity]) === JSON.stringify([...after.databaseIdentity]),
      'Database identity changed across close/reopen.');
    check(after.dataRevision === before.dataRevision, 'Revision changed across close/reopen.');
    before.databaseIdentity.fill(0);
    after.databaseIdentity.fill(0);
    return { reopened: true, identityStable: true, dataRevision: 3 };
  });

  await run('B03', 'Nested savepoints, ROLLBACK TO, RELEASE and one revision per outer commit', async () => {
    await session.exec('BEGIN');
    await session.exec('SAVEPOINT outer_point');
    await session.exec('INSERT INTO sample(value) VALUES(?)', ['outer']);
    await session.exec('SAVEPOINT inner_point');
    await session.exec('INSERT INTO sample(value) VALUES(?)', ['rolled-back']);
    await session.exec('ROLLBACK TO inner_point');
    await session.exec('INSERT INTO sample(value) VALUES(?)', ['inner-retained']);
    await session.exec('RELEASE inner_point');
    await session.exec('RELEASE outer_point');
    await session.exec('COMMIT');
    const rows = await session.query('SELECT value FROM sample ORDER BY id');
    check(rows.length === 3, `Unexpected row count after savepoint rollback: ${rows.length}.`);
    check(!rows.some(row => row.value === 'rolled-back'), 'ROLLBACK TO did not remove the nested row.');
    check((await metadata(session)).dataRevision === 4, 'The transaction did not advance revision once.');
    return { visibleRows: rows.length, rolledBackRowAbsent: true, revision: 4 };
  });

  await run('B04', 'Failed statements and rollback discard partial data and revision changes', async () => {
    await session.exec('CREATE TABLE unique_values(value INTEGER UNIQUE)');
    await session.exec('INSERT INTO unique_values VALUES(1)');
    const before = await metadata(session);
    await session.exec('BEGIN');
    await session.exec('INSERT INTO unique_values VALUES(2)');
    await assertRejects(
      () => session.exec('INSERT OR FAIL INTO unique_values VALUES(3),(1),(4)')
    );
    await session.exec('ROLLBACK');
    equalRows(await session.query('SELECT value FROM unique_values ORDER BY value'), [{ value: '1' }],
      'Rolled-back conflict rows');
    check((await metadata(session)).dataRevision === before.dataRevision,
      'Failed transaction advanced the revision.');
    before.databaseIdentity.fill(0);
    return { partialConflictChangesRolledBack: true, revisionUnchanged: true };
  });

  await run('B05', 'Protected metadata rejects direct and view-mediated reads and writes', async () => {
    await assertRejects(
      () => session.query('SELECT * FROM main.__phase0442a5_meta'),
      'prohibited'
    );
    await assertRejects(() => session.exec('UPDATE main.__phase0442a5_meta SET data_revision=99'));
    await session.exec('CREATE VIEW blocked_meta AS SELECT data_revision FROM __phase0442a5_meta');
    await assertRejects(() => session.query('SELECT * FROM blocked_meta'), 'prohibited');
    return { directReadDenied: true, directWriteDenied: true, indirectReadDenied: true };
  });

  await run('B06', 'Phase .5 snapshot restore preserves database binding and Phase .4 profile is rejected', async () => {
    const olderSnapshot = await session.snapshot();
    await session.exec('INSERT INTO sample(value) VALUES(?)', ['synthetic-newer-version']);
    sourceSnapshot = await session.snapshot();
    const original = parseSnapshot(sourceSnapshot, { allowPhase5: true });
    phase4Reference = keyManager.adopt(Object.freeze({}), FIXED_TEST_KEY);
    const authenticator = new SnapshotAuthenticator(keyManager);
    phase4Snapshot = (await authenticator.create(
      phase4Reference,
      {
        databaseIdentity: original.metadata.databaseIdentity,
        snapshotGeneration: original.metadata.snapshotGeneration,
        dataRevision: original.metadata.dataRevision
      },
      original.encryptedDatabaseBytes
    )).bytes;
    original.snapshot.fill(0);
    await session.close();
    await assertRejects(
      () => adapter.restoreSnapshot(session, phase4Snapshot),
      'Phase .4 snapshots are not Phase .5'
    );
    await assertRejects(
      () => adapter.restoreSnapshot(session, olderSnapshot),
      'older data revision'
    );
    restored = await adapter.restoreSnapshot(session, sourceSnapshot);
    sourceTransferred = true;
    equalRows(await restored.query('SELECT value FROM sample ORDER BY id'), [
      { value: 'synthetic-browser-data' },
      { value: 'outer' },
      { value: 'inner-retained' },
      { value: 'synthetic-newer-version' }
    ], 'Restored rows');
    const restoredMetadata = await metadata(restored);
    const authenticated = parseSnapshot(sourceSnapshot, { allowPhase5: true });
    check(JSON.stringify([...restoredMetadata.databaseIdentity]) ===
      JSON.stringify([...authenticated.metadata.databaseIdentity]), 'Restore changed database identity.');
    check(restoredMetadata.dataRevision === authenticated.metadata.dataRevision,
      'Restore changed database revision.');
    restoredMetadata.databaseIdentity.fill(0);
    authenticated.snapshot.fill(0);
    olderSnapshot.fill(0);
    return {
      phase5Restored: true,
      phase4ProfileRejected: true,
      olderRevisionRejected: true,
      identityAndRevisionPreserved: true
    };
  });

  await run('B07', 'Snapshot does not change data revision; no external resources are loaded', async () => {
    const before = await metadata(restored);
    const again = await restored.snapshot();
    const parsed = parseSnapshot(again, { allowPhase5: true });
    check(parsed.metadata.dataRevision === before.dataRevision, 'Snapshot changed data revision.');
    check(parsed.metadata.snapshotGeneration > 1, 'Snapshot generation did not advance.');
    parsed.snapshot.fill(0);
    again.fill(0);
    before.databaseIdentity.fill(0);
    const external = performance.getEntriesByType('resource')
      .map(entry => entry.name)
      .filter(url => {
        try {
          return new URL(url, location.href).origin !== location.origin;
        } catch {
          return true;
        }
      });
    check(external.length === 0, `Unexpected external resource: ${external[0]}`);
    return { revisionUnchangedBySnapshot: true, externalRequests: external };
  });

  try {
    if (restored) {
      await restored.release();
      await restored.deleteTemporaryFile();
    }
    if (sourceTransferred) {
      await session.deleteTemporaryFile();
    } else if (session) {
      if (!sourceClosed) await session.close();
      await session.release();
      await session.deleteTemporaryFile();
    }
    if (phase4Reference) await keyManager.release(phase4Reference, async () => {});
  } catch (error) {
    report.cleanupError = String(error.message || error);
  }
  FIXED_TEST_KEY.fill(0);
  if (reloadRequested) {
    const files = module.FS.readdir('/').filter(name => /^phase0442a5-.*\.db$/.test(name));
    report.reloadProbe = {
      pageReloaded: true,
      storageArchitecture: 'Emscripten MEMFS (in-memory, not durable across page reload)',
      databasesAfterReload: files.length,
      expectedDurablePersistence: false
    };
  }
  report.completedAt = new Date().toISOString();
  report.summary = {
    passed: report.tests.filter(item => item.status === 'PASSED').length,
    failed: report.tests.filter(item => item.status === 'FAILED').length,
    executed: report.tests.length
  };
  document.body.dataset.phase0442a5State = report.summary.failed ? 'FAILED' : 'PASSED';
  status.textContent = report.summary.failed
    ? 'Browserprüfungen abgeschlossen: Fehler vorhanden.'
    : 'Browserprüfungen abgeschlossen.';
  render();
}

async function assertRejects(action, expectedMessage = '') {
  let observed;
  try {
    await action();
  } catch (error) {
    observed = error;
  }
  check(observed, 'Expected the operation to reject.');
  check(!expectedMessage || String(observed.message).includes(expectedMessage),
    `Unexpected rejection: ${observed.message}`);
}

runAll().catch(error => {
  report.fatalError = String(error.message || error);
  report.completedAt = new Date().toISOString();
  report.summary = { passed: 0, failed: 1, executed: 1 };
  render();
});
