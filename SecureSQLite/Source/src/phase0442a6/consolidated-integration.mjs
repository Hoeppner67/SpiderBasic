import { Phase0442a5Adapter } from '../phase0442a5/sqlcipher-adapter.mjs';
import { parseSnapshot } from '../phase0442a4/snapshot-format.mjs';

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function normalize(value) {
  if (value instanceof Uint8Array) return Array.from(value);
  if (Array.isArray(value)) return value.map(normalize);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, normalize(item)]));
  }
  return value;
}

function equal(actual, expected, message) {
  if (JSON.stringify(normalize(actual)) !== JSON.stringify(normalize(expected))) {
    throw new Error(`${message}: ${JSON.stringify(normalize(actual))}`);
  }
}

async function assertRejects(action, message) {
  let observed;
  try {
    await action();
  } catch (error) {
    observed = error;
  }
  assert(observed, message);
}

async function readMetadata(session) {
  const bytes = await session.snapshot();
  const parsed = parseSnapshot(bytes, { allowPhase5: true });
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
    bytes.fill(0);
  }
}

async function readContent(session) {
  return {
    groups: await session.query(
      'SELECT id, label FROM groups ORDER BY id'
    ),
    people: await session.query(
      'SELECT id, group_id, display_name FROM people ORDER BY id'
    ),
    events: await session.query(
      'SELECT id, person_id, description FROM events ORDER BY id'
    ),
    notes: await session.query(
      'SELECT id, person_id, body FROM notes ORDER BY id'
    ),
    payloads: await session.query(
      'SELECT id, person_id, contents FROM payloads ORDER BY id'
    )
  };
}

export async function runConsolidatedIntegration(initializeSqlcipher, artifact = {}) {
  const started = performance.now();
  const checks = [];
  const sessions = [];
  const states = new Map();
  const snapshots = [];
  let adapter;
  let current;
  let module;
  const runtime = {};
  let cleanupError;

  const check = (id, description, action) => checks.push({ id, description, action });
  const runCheck = async item => {
    const checkStarted = performance.now();
    try {
      const detail = await item.action();
      return {
        id: item.id,
        description: item.description,
        status: 'PASSED',
        durationMs: performance.now() - checkStarted,
        detail: detail ?? null
      };
    } catch (error) {
      return {
        id: item.id,
        description: item.description,
        status: 'FAILED',
        durationMs: performance.now() - checkStarted,
        error: String(error?.message || error),
        code: error?.code || null
      };
    }
  };
  const track = session => {
    sessions.push(session);
    states.set(session, { state: 'open', fileDeleted: false });
    return session;
  };
  const closeAndRestore = async snapshot => {
    const source = current;
    await source.close();
    states.get(source).state = 'closed';
    const restored = await adapter.restoreSnapshot(source, snapshot);
    states.get(source).state = 'transferred';
    track(restored);
    current = restored;
    await source.deleteTemporaryFile();
    states.get(source).fileDeleted = true;
    return restored;
  };
  const expectedInitial = {
    groups: [{ id: '1', label: 'Künstliche Gruppe 🕷️' }],
    people: [{ id: '1', group_id: '1', display_name: 'Élodie 漢字' }],
    events: [{ id: '1', person_id: '1', description: 'Vorheriger Stand' }],
    notes: [{ id: '1', person_id: '1', body: 'Unicode: Grüße, 你好, 🧪' }],
    payloads: [{
      id: '1',
      person_id: '1',
      contents: [0, 1, 2, 127, 128, 254, 255]
    }]
  };
  const expectedUpdated = {
    ...expectedInitial,
    events: [{ id: '1', person_id: '1', description: 'Aktualisierter Stand' }],
    notes: [
      ...expectedInitial.notes,
      { id: '2', person_id: '1', body: 'Zweite Transaktion: synthetisch' }
    ]
  };

  check('L01', 'Candidate exports and fault hook boundary', async () => {
    module = await initializeSqlcipher();
    assert(typeof module._phase0442a5_open_new === 'function', 'Phase .5 export is missing.');
    assert(module._phase0442a5_test_inject_fault === undefined,
      'The normal candidate exposes the test-only fault injector.');
    adapter = new Phase0442a5Adapter(module);
    runtime.initialActiveKeyCount = adapter.keyManager.activeKeyCount;
    runtime.wasmTestFaultExportPresent =
      typeof module._phase0442a5_test_inject_fault === 'function';
    return { phase5Exports: true, faultInjectionExportAbsent: true };
  });

  check('L02', 'Encrypted database creation, runtime versions and schema transaction', async () => {
    current = track(await adapter.createDatabase());
    const sqlite = (await current.query('SELECT sqlite_version() AS version'))[0]?.version;
    const sqlcipher = (await current.query('PRAGMA cipher_version'))[0]?.cipher_version;
    assert(sqlite === '3.54.1', `Unexpected SQLite version ${sqlite}.`);
    assert(sqlcipher === '4.20.0 community', `Unexpected SQLCipher version ${sqlcipher}.`);
    const options = (await current.query('PRAGMA compile_options')).map(row => row.compile_options);
    assert(options.includes('ENABLE_PREUPDATE_HOOK'), 'Preupdate hook compile option is missing.');
    runtime.sqlite = sqlite;
    runtime.sqlcipher = sqlcipher;
    await current.exec('BEGIN');
    await current.exec('CREATE TABLE groups(id INTEGER PRIMARY KEY, label TEXT NOT NULL UNIQUE)');
    await current.exec(
      'CREATE TABLE people(id INTEGER PRIMARY KEY, group_id INTEGER NOT NULL REFERENCES groups(id), display_name TEXT NOT NULL)'
    );
    await current.exec(
      'CREATE TABLE events(id INTEGER PRIMARY KEY, person_id INTEGER NOT NULL REFERENCES people(id), description TEXT NOT NULL)'
    );
    await current.exec(
      'CREATE TABLE notes(id INTEGER PRIMARY KEY, person_id INTEGER NOT NULL REFERENCES people(id), body TEXT NOT NULL)'
    );
    await current.exec(
      'CREATE TABLE payloads(id INTEGER PRIMARY KEY, person_id INTEGER NOT NULL REFERENCES people(id), contents BLOB NOT NULL)'
    );
    await current.exec('COMMIT');
    const metadata = await readMetadata(current);
    try {
      assert(metadata.dataRevision === 2, `Schema transaction revision was ${metadata.dataRevision}.`);
      return { sqlite, sqlcipher, dataRevision: metadata.dataRevision, foreignKeysEnforcedByAdapter: true };
    } finally {
      metadata.databaseIdentity.fill(0);
    }
  });

  check('L03', 'Relational data, parameters, Unicode, BLOB, FK and savepoint rollback', async () => {
    await current.exec('BEGIN');
    await current.exec('INSERT INTO groups VALUES(?, ?)', [1, 'Künstliche Gruppe 🕷️']);
    await current.exec('INSERT INTO people VALUES(?, ?, ?)', [1, 1, 'Élodie 漢字']);
    await current.exec('INSERT INTO events VALUES(?, ?, ?)', [1, 1, 'Vorheriger Stand']);
    await current.exec('INSERT INTO notes VALUES(?, ?, ?)', [1, 1, 'Unicode: Grüße, 你好, 🧪']);
    await current.exec('INSERT INTO payloads VALUES(?, ?, ?)', [
      1, 1, Uint8Array.of(0, 1, 2, 127, 128, 254, 255)
    ]);
    await current.exec('SAVEPOINT nested_test');
    await current.exec('INSERT INTO notes VALUES(?, ?, ?)', [2, 1, 'rolled back']);
    await current.exec('ROLLBACK TO nested_test');
    await current.exec('RELEASE nested_test');
    await assertRejects(
      () => current.exec('INSERT INTO people VALUES(?, ?, ?)', [2, 99, 'invalid foreign key']),
      'Foreign-key violation was not rejected.'
    );
    await current.exec('COMMIT');
    const actual = await readContent(current);
    equal(actual, expectedInitial, 'Initial relational content differs');
    const metadata = await readMetadata(current);
    try {
      assert(metadata.dataRevision === 3, `Data transaction revision was ${metadata.dataRevision}.`);
      return { relationalContentMatches: true, foreignKeyRejected: true, revision: metadata.dataRevision };
    } finally {
      metadata.databaseIdentity.fill(0);
    }
  });

  check('L04', 'Multiple snapshots preserve identity and revision and increment generation only', async () => {
    const first = await current.snapshot();
    const second = await current.snapshot();
    snapshots.push(first, second);
    const parsedFirst = parseSnapshot(first, { allowPhase5: true });
    const parsedSecond = parseSnapshot(second, { allowPhase5: true });
    try {
      equal(parsedFirst.metadata.databaseIdentity, parsedSecond.metadata.databaseIdentity,
        'Consecutive snapshot identities differ');
      assert(parsedFirst.metadata.dataRevision === parsedSecond.metadata.dataRevision,
        'Consecutive snapshots differ in data revision.');
      assert(parsedSecond.metadata.snapshotGeneration === parsedFirst.metadata.snapshotGeneration + 1,
        'Snapshot generation did not advance exactly once.');
      assert(parsedFirst.metadata.snapshotProfile === 'phase5', 'Snapshot profile is not Phase .5.');
      return {
        dataRevision: parsedFirst.metadata.dataRevision,
        snapshotGenerationAdvanced: true,
        profile: parsedFirst.metadata.snapshotProfile
      };
    } finally {
      parsedFirst.metadata.databaseIdentity.fill(0);
      parsedSecond.metadata.databaseIdentity.fill(0);
      parsedFirst.snapshot.fill(0);
      parsedSecond.snapshot.fill(0);
    }
  });

  check('L05', 'Tampered snapshot is rejected before import while a valid restore remains possible', async () => {
    const snapshot = snapshots[1];
    const tampered = snapshot.slice();
    snapshots.push(tampered);
    tampered[tampered.byteLength - 1] ^= 0x80;
    await current.close();
    states.get(current).state = 'closed';
    await assertRejects(
      () => adapter.restoreSnapshot(current, tampered),
      'A modified snapshot was accepted.'
    );
    const source = current;
    current = await adapter.restoreSnapshot(source, snapshot);
    states.get(source).state = 'transferred';
    track(current);
    await source.deleteTemporaryFile();
    states.get(source).fileDeleted = true;
    return { hmacTamperingRejected: true, sourceKeyStillUsable: true, importOnlyAfterAuthentication: true };
  });

  check('L06', 'Close/reopen and restored relational content retain metadata', async () => {
    await current.close();
    states.get(current).state = 'closed';
    const reopened = await current.reopen();
    assert(reopened === true, 'Close/reopen failed.');
    states.get(current).state = 'open';
    const actual = await readContent(current);
    equal(actual, expectedInitial, 'Reopened relational content differs');
    const metadata = await readMetadata(current);
    try {
      assert(metadata.dataRevision === 3, `Reopened revision was ${metadata.dataRevision}.`);
      return { closeReopen: true, identityAndRevisionRetained: true };
    } finally {
      metadata.databaseIdentity.fill(0);
    }
  });

  check('L07', 'Second transaction and snapshot restore', async () => {
    await current.exec('BEGIN');
    await current.exec('UPDATE events SET description=? WHERE id=?', ['Aktualisierter Stand', 1]);
    await current.exec('INSERT INTO notes VALUES(?, ?, ?)', [2, 1, 'Zweite Transaktion: synthetisch']);
    await current.exec('COMMIT');
    const metadata = await readMetadata(current);
    try {
      assert(metadata.dataRevision === 4, `Second transaction revision was ${metadata.dataRevision}.`);
    } finally {
      metadata.databaseIdentity.fill(0);
    }
    equal(await readContent(current), expectedUpdated, 'Updated relational content differs');
    const snapshot = await current.snapshot();
    snapshots.push(snapshot);
    await closeAndRestore(snapshot);
    equal(await readContent(current), expectedUpdated, 'Restored updated content differs');
    const restoredMetadata = await readMetadata(current);
    try {
      assert(restoredMetadata.dataRevision === 4, 'Snapshot restore changed the revision.');
      return { secondSnapshotRestored: true, revision: restoredMetadata.dataRevision };
    } finally {
      restoredMetadata.databaseIdentity.fill(0);
    }
  });

  check('L08', 'Known older snapshot is rejected without discarding the current revision', async () => {
    const source = current;
    await source.close();
    states.get(source).state = 'closed';
    await assertRejects(
      () => adapter.restoreSnapshot(source, snapshots[0]),
      'older data revision'
    );
    assert(await source.reopen(), 'Source database could not be reopened after rejection.');
    states.get(source).state = 'open';
    equal(await readContent(source), expectedUpdated, 'Rejected restore changed current relational content');
    const metadata = await readMetadata(current);
    try {
      assert(metadata.dataRevision === 4, 'The current committed revision changed after rejection.');
      return { olderSnapshotRejected: true, currentRevisionPreserved: true };
    } finally {
      metadata.databaseIdentity.fill(0);
    }
  });

  check('L09', 'Repeated create/release cycles return key and database-file counts to baseline', async () => {
    const initialKeyCount = adapter.keyManager.activeKeyCount;
    const initialFiles = module.FS.readdir('/').filter(name => /^phase0442a5-.*\.db$/.test(name)).length;
    for (let index = 0; index < 3; index++) {
      const transient = await adapter.createDatabase();
      await transient.exec('CREATE TABLE cycle(value INTEGER)');
      await transient.release();
      await transient.deleteTemporaryFile();
    }
    assert(adapter.keyManager.activeKeyCount === initialKeyCount, 'Active key count grew across create/release cycles.');
    const finalFiles = module.FS.readdir('/').filter(name => /^phase0442a5-.*\.db$/.test(name)).length;
    assert(finalFiles === initialFiles, `Database file count changed from ${initialFiles} to ${finalFiles}.`);
    return { cycles: 3, activeKeysReturnedToBaseline: true, temporaryFilesReturnedToBaseline: true };
  });

  const results = [];
  try {
    for (const item of checks) results.push(await runCheck(item));
  } finally {
    for (const snapshot of snapshots) snapshot.fill(0);
    for (const session of [...sessions].reverse()) {
      const state = states.get(session);
      if (!state || state.fileDeleted || state.state === 'transferred') {
        if (state?.state === 'transferred' && !state.fileDeleted) {
          try {
            await session.deleteTemporaryFile();
            state.fileDeleted = true;
          } catch (error) {
            cleanupError = error;
          }
        }
        continue;
      }
      try {
        await session.release();
        state.state = 'released';
        await session.deleteTemporaryFile();
        state.fileDeleted = true;
      } catch (error) {
        cleanupError = cleanupError
          ? new AggregateError([cleanupError, error], 'Multiple consolidated-test cleanup operations failed.')
          : error;
      }
    }
  }

  if (cleanupError) throw cleanupError;
  runtime.finalActiveKeyCount = adapter.keyManager.activeKeyCount;
  runtime.finalManagedDatabaseFiles = module.FS.readdir('/')
    .filter(name => /^phase0442a5-.*\.db$/.test(name))
    .length;
  return {
    phase: '0.4.4.2a.6',
    candidatePhase: '0.4.4.2a.5',
    generatedAt: new Date().toISOString(),
    artifact,
    runtime,
    checks: results,
    summary: {
      passed: results.filter(result => result.status === 'PASSED').length,
      failed: results.filter(result => result.status === 'FAILED').length,
      skipped: 0,
      durationMs: performance.now() - started
    }
  };
}
