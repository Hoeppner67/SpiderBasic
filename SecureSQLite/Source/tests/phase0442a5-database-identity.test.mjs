import assert from 'node:assert/strict';
import test, { before } from 'node:test';
import initSqlcipher from '../dist/phase0442a5/sqlcipher.mjs';
import initLegacySqlcipher from '../dist/phase0442a3/sqlcipher.mjs';
import { Phase0442Database } from '../src/phase0442-snapshot.mjs';
import { applyRawKeyToWasm } from '../src/phase0442a3/wasm-key-transfer.mjs';
import { parseSnapshot } from '../src/phase0442a4/snapshot-format.mjs';
import { Phase0442a5Adapter } from '../src/phase0442a5/sqlcipher-adapter.mjs';

let module;
let legacyModule;

before(async () => {
  [module, legacyModule] = await Promise.all([initSqlcipher(), initLegacySqlcipher()]);
});

async function createSession() {
  const adapter = new Phase0442a5Adapter(module);
  return { adapter, session: await adapter.createDatabase() };
}

async function closeAndDelete(session) {
  await session.release();
  await session.deleteTemporaryFile();
}

async function snapshotMetadata(session) {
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
    parsed.snapshot.fill(0);
    parsed.metadata.databaseIdentity.fill(0);
    bytes.fill(0);
  }
}

function createEncryptedMetadataFixture(path, key, dataRevision) {
  const filenamePointer = legacyModule.allocateUTF8(path);
  const outputPointer = legacyModule._malloc(8);
  if (!filenamePointer || !outputPointer) throw new Error('Unable to allocate fixture-open memory.');
  let database;
  let handle = 0;
  try {
    legacyModule.HEAPU8.fill(0, outputPointer, outputPointer + 8);
    const result = legacyModule._phase0442a3_open_new(
      filenamePointer, outputPointer, outputPointer + 4
    );
    const databasePointer = legacyModule.getValue(outputPointer, 'i32');
    handle = legacyModule.getValue(outputPointer + 4, 'i32');
    if (result !== 0 || !databasePointer || !handle) {
      throw new Error(`Unable to open metadata fixture: SQLite result ${result}.`);
    }
    applyRawKeyToWasm(legacyModule, handle, key);
    database = new Phase0442Database(legacyModule, databasePointer);
    database.exec('PRAGMA ignore_check_constraints=ON');
    database.exec(
      'CREATE TABLE "__phase0442a5_meta"(' +
      'id INTEGER PRIMARY KEY CHECK(id=1),' +
      'schema_version INTEGER NOT NULL CHECK(schema_version=1),' +
      'database_identity BLOB NOT NULL ' +
      "CHECK(typeof(database_identity)='blob' AND length(database_identity)=16)," +
      'data_revision INTEGER NOT NULL ' +
      "CHECK(typeof(data_revision)='integer' AND data_revision BETWEEN 1 AND 9007199254740991)" +
      ') STRICT'
    );
    database.exec(
      'INSERT INTO "__phase0442a5_meta" VALUES(1,1,zeroblob(16),?)',
      [dataRevision]
    );
    database.exec('CREATE TABLE sample(value INTEGER)');
    const closeResult = legacyModule._phase0442a3_close(handle);
    if (closeResult !== 0) throw new Error(`Fixture close failed with SQLite result ${closeResult}.`);
    database.closed = true;
    return legacyModule.FS.readFile(path).slice();
  } catch (error) {
    if (database && !database.closed) {
      const closeResult = legacyModule._phase0442a3_close(handle);
      if (closeResult !== 0) {
        throw new AggregateError(
          [error, new Error(`Fixture cleanup close failed with SQLite result ${closeResult}.`)],
          'Fixture creation and cleanup both failed.'
        );
      }
      database.closed = true;
    }
    throw error;
  } finally {
    legacyModule._free(outputPointer);
    legacyModule._free(filenamePointer);
    if (legacyModule.FS.analyzePath(path).exists) legacyModule.FS.unlink(path);
  }
}

test('new database metadata is strict, internally bound, and snapshots do not revise data', async () => {
  const { session } = await createSession();
  try {
    const first = await snapshotMetadata(session);
    const second = await snapshotMetadata(session);
    assert.equal(first.snapshotProfile, 'phase5');
    assert.equal(first.dataRevision, 1);
    assert.equal(first.snapshotGeneration, 1);
    assert.equal(second.dataRevision, first.dataRevision);
    assert.equal(second.snapshotGeneration, 2);
    assert.deepEqual(second.databaseIdentity, first.databaseIdentity);
    first.databaseIdentity.fill(0);
    second.databaseIdentity.fill(0);
  } finally {
    await closeAndDelete(session);
  }
});

test('effective writes revise once while reads, zero-row writes, and ineffective DDL do not', async () => {
  const { session } = await createSession();
  try {
    await session.exec('CREATE TABLE sample(id INTEGER PRIMARY KEY, value TEXT NOT NULL)');
    await session.exec('CREATE TABLE IF NOT EXISTS sample(id INTEGER PRIMARY KEY, value TEXT NOT NULL)');
    await session.exec('DROP TABLE IF EXISTS missing_table');
    await session.exec('UPDATE sample SET value=? WHERE id=?', ['ignored', 99]);
    await session.query('SELECT count(*) AS count FROM sample');
    assert.equal((await snapshotMetadata(session)).dataRevision, 2);

    await session.exec('INSERT INTO sample(value) VALUES(?)', ['synthetic']);
    await session.query('SELECT value FROM sample');
    assert.equal((await snapshotMetadata(session)).dataRevision, 3);

    await session.exec('UPDATE sample SET value=value WHERE id=1');
    assert.equal((await snapshotMetadata(session)).dataRevision, 4);
  } finally {
    await closeAndDelete(session);
  }
});

test('read-only and empty transactions preserve revision; multiple effective changes increment once', async () => {
  const { session } = await createSession();
  try {
    await session.exec('CREATE TABLE sample(id INTEGER PRIMARY KEY, value INTEGER)');
    await session.exec('BEGIN');
    await session.query('SELECT count(*) AS count FROM sample');
    await session.exec('UPDATE sample SET value=1 WHERE id=99');
    await session.exec('CREATE TABLE IF NOT EXISTS sample(id INTEGER PRIMARY KEY, value INTEGER)');
    await session.exec('DROP TABLE IF EXISTS absent_table');
    await session.exec('COMMIT');
    assert.equal((await snapshotMetadata(session)).dataRevision, 2);

    await session.exec('BEGIN');
    await session.exec('INSERT INTO sample VALUES(1, 10)');
    await session.exec('INSERT INTO sample VALUES(2, 20)');
    await session.exec('UPDATE sample SET value=11 WHERE id=1');
    await session.exec('CREATE INDEX sample_value_idx ON sample(value)');
    await session.exec('REINDEX sample_value_idx');
    await session.exec('COMMIT');
    assert.equal((await snapshotMetadata(session)).dataRevision, 3);
    assert.deepEqual(
      await session.query('SELECT id, value FROM sample ORDER BY id'),
      [{ id: '1', value: '11' }, { id: '2', value: '20' }]
    );
  } finally {
    await closeAndDelete(session);
  }
});

test('nested and duplicate savepoints restore change state and preserve the named savepoint', async () => {
  const { session } = await createSession();
  try {
    await session.exec('CREATE TABLE sample(id INTEGER PRIMARY KEY)');
    await session.exec('BEGIN IMMEDIATE');
    await session.exec('INSERT INTO sample VALUES(1)');
    await session.exec('SAVEPOINT duplicate_name');
    await session.exec('INSERT INTO sample VALUES(2)');
    await session.exec('SAVEPOINT "DUPLICATE_NAME"');
    await session.exec('INSERT INTO sample VALUES(3)');
    await session.exec('ROLLBACK TO duplicate_name');
    assert.deepEqual(await session.query('SELECT id FROM sample ORDER BY id'), [{ id: '1' }, { id: '2' }]);
    await session.exec('RELEASE duplicate_name');
    await session.exec('ROLLBACK TO duplicate_name');
    assert.deepEqual(await session.query('SELECT id FROM sample ORDER BY id'), [{ id: '1' }]);
    await session.exec('RELEASE duplicate_name');
    await session.exec('COMMIT');
    assert.equal((await snapshotMetadata(session)).dataRevision, 3);
  } finally {
    await closeAndDelete(session);
  }
});

test('nested RELEASE commits once and ROLLBACK TO retains its savepoint for further work', async () => {
  const { session } = await createSession();
  try {
    await session.exec('CREATE TABLE sample(value INTEGER)');
    await session.exec('BEGIN');
    await session.exec('SAVEPOINT outer_point');
    await session.exec('INSERT INTO sample VALUES(1)');
    await session.exec('SAVEPOINT inner_point');
    await session.exec('INSERT INTO sample VALUES(2)');
    await session.exec('ROLLBACK TO inner_point');
    await session.exec('INSERT INTO sample VALUES(3)');
    await session.exec('RELEASE inner_point');
    await session.exec('RELEASE outer_point');
    await session.exec('COMMIT');
    assert.deepEqual(await session.query('SELECT value FROM sample ORDER BY value'), [
      { value: '1' }, { value: '3' }
    ]);
    assert.equal((await snapshotMetadata(session)).dataRevision, 3);
  } finally {
    await closeAndDelete(session);
  }
});

test('outermost savepoint release commits once and full rollback discards its revision', async () => {
  const { session } = await createSession();
  try {
    await session.exec('CREATE TABLE sample(value INTEGER)');
    await session.exec('SAVEPOINT outermost');
    await session.exec('INSERT INTO sample VALUES(1)');
    await session.exec('RELEASE outermost');
    assert.equal((await snapshotMetadata(session)).dataRevision, 3);

    await session.exec('BEGIN');
    await session.exec('INSERT INTO sample VALUES(2)');
    await session.exec('ROLLBACK');
    assert.deepEqual(await session.query('SELECT value FROM sample'), [{ value: '1' }]);
    assert.equal((await snapshotMetadata(session)).dataRevision, 3);
  } finally {
    await closeAndDelete(session);
  }
});

test('failed ON CONFLICT FAIL statements roll back partial rows; ROLLBACK conflicts clear transaction state', async () => {
  const { session } = await createSession();
  try {
    await session.exec('CREATE TABLE unique_values(value INTEGER UNIQUE)');
    await session.exec('INSERT INTO unique_values VALUES(1)');
    await session.exec('INSERT INTO unique_values VALUES(2)');
    const revision = (await snapshotMetadata(session)).dataRevision;

    await session.exec('BEGIN');
    await assert.rejects(session.exec('INSERT OR FAIL INTO unique_values VALUES(3),(1),(4)'));
    await session.exec('COMMIT');
    assert.deepEqual(
      await session.query('SELECT value FROM unique_values ORDER BY value'),
      [{ value: '1' }, { value: '2' }]
    );
    assert.equal((await snapshotMetadata(session)).dataRevision, revision);

    await session.exec('BEGIN');
    await assert.rejects(session.exec('INSERT OR ROLLBACK INTO unique_values VALUES(5),(1)'));
    assert.deepEqual(
      await session.query('SELECT value FROM unique_values ORDER BY value'),
      [{ value: '1' }, { value: '2' }]
    );
    assert.equal((await snapshotMetadata(session)).dataRevision, revision);
  } finally {
    await closeAndDelete(session);
  }
});

test('ABORT, IGNORE, and REPLACE conflict policies have explicit revision outcomes', async () => {
  const { session } = await createSession();
  try {
    await session.exec('CREATE TABLE values_table(value INTEGER UNIQUE)');
    await session.exec('INSERT INTO values_table VALUES(1)');
    const startingRevision = (await snapshotMetadata(session)).dataRevision;

    await session.exec('BEGIN');
    await assert.rejects(session.exec('INSERT OR ABORT INTO values_table VALUES(2),(1),(3)'));
    await session.exec('COMMIT');
    assert.deepEqual(await session.query('SELECT value FROM values_table ORDER BY value'), [{ value: '1' }]);
    assert.equal((await snapshotMetadata(session)).dataRevision, startingRevision);

    await session.exec('INSERT OR IGNORE INTO values_table VALUES(1),(2),(2),(3)');
    assert.deepEqual(await session.query('SELECT value FROM values_table ORDER BY value'), [
      { value: '1' }, { value: '2' }, { value: '3' }
    ]);
    assert.equal((await snapshotMetadata(session)).dataRevision, startingRevision + 1);

    await session.exec('INSERT OR REPLACE INTO values_table VALUES(2)');
    assert.equal((await snapshotMetadata(session)).dataRevision, startingRevision + 2);
  } finally {
    await closeAndDelete(session);
  }
});

test('deferred foreign-key commit retries stage one revision and rollback discards it', async () => {
  const { session } = await createSession();
  try {
    await session.exec('CREATE TABLE parent(id INTEGER PRIMARY KEY)');
    await session.exec(
      'CREATE TABLE child(parent_id INTEGER REFERENCES parent(id) DEFERRABLE INITIALLY DEFERRED)'
    );
    await session.exec('BEGIN');
    await session.exec('INSERT INTO child VALUES(7)');
    await assert.rejects(session.exec('COMMIT'));
    await session.exec('INSERT INTO parent VALUES(7)');
    await session.exec('COMMIT');
    assert.equal((await snapshotMetadata(session)).dataRevision, 4);

    await session.exec('BEGIN');
    await session.exec('INSERT INTO child VALUES(8)');
    await assert.rejects(session.exec('COMMIT'));
    await session.exec('ROLLBACK');
    assert.equal((await snapshotMetadata(session)).dataRevision, 4);
  } finally {
    await closeAndDelete(session);
  }
});

test('database identity and revision persist across close and reopen', async () => {
  const { session } = await createSession();
  try {
    await session.exec('CREATE TABLE sample(value INTEGER)');
    await session.exec('BEGIN');
    await session.exec('INSERT INTO sample VALUES(1)');
    await session.exec('INSERT INTO sample VALUES(2)');
    await session.exec('COMMIT');
    const beforeClose = await snapshotMetadata(session);

    await session.close();
    assert.equal(await session.reopen(), true);
    const afterReopen = await snapshotMetadata(session);
    assert.deepEqual(afterReopen.databaseIdentity, beforeClose.databaseIdentity);
    assert.equal(afterReopen.dataRevision, beforeClose.dataRevision);
    beforeClose.databaseIdentity.fill(0);
    afterReopen.databaseIdentity.fill(0);
  } finally {
    await closeAndDelete(session);
  }
});

test('invalid stored revisions are rejected and revision exhaustion rolls writes back', async () => {
  const adapter = new Phase0442a5Adapter(module);
  const invalidPath = `/phase0442a5-invalid-meta-${crypto.randomUUID()}.db`;
  const overflowPath = `/phase0442a5-overflow-meta-${crypto.randomUUID()}.db`;
  const key = new Uint8Array(32).fill(0x6b);
  const invalidBytes = createEncryptedMetadataFixture(invalidPath, key, 0);
  const overflowBytes = createEncryptedMetadataFixture(
    overflowPath, key, Number.MAX_SAFE_INTEGER
  );
  let overflowSession;
  try {
    module.FS.writeFile(invalidPath, invalidBytes);
    await assert.rejects(
      adapter.openExisting(invalidPath, key),
      error => error.code === 'ERR_DATABASE_METADATA'
    );

    module.FS.writeFile(overflowPath, overflowBytes);
    overflowSession = await adapter.openExisting(overflowPath, key);
    assert.equal(
      (await snapshotMetadata(overflowSession)).dataRevision,
      Number.MAX_SAFE_INTEGER
    );
    await overflowSession.exec('BEGIN');
    await overflowSession.exec('INSERT INTO sample VALUES(42)');
    await assert.rejects(overflowSession.exec('COMMIT'));
    await overflowSession.exec('ROLLBACK');
    assert.equal(
      (await overflowSession.query('SELECT count(*) AS count FROM sample'))[0].count,
      '0'
    );
    assert.equal(
      (await snapshotMetadata(overflowSession)).dataRevision,
      Number.MAX_SAFE_INTEGER
    );
    await assert.rejects(overflowSession.exec('CREATE TABLE must_rollback(value)'));
    assert.equal(
      (await overflowSession.query(
        "SELECT count(*) AS count FROM sqlite_master WHERE name='must_rollback'"
      ))[0].count,
      '0'
    );
    assert.equal(
      (await snapshotMetadata(overflowSession)).dataRevision,
      Number.MAX_SAFE_INTEGER
    );
  } finally {
    if (overflowSession) await overflowSession.release();
    for (const path of [invalidPath, overflowPath]) {
      if (module.FS.analyzePath(path).exists) module.FS.unlink(path);
    }
    invalidBytes.fill(0);
    overflowBytes.fill(0);
    key.fill(0);
  }
});

test('COMMIT and ROLLBACK errors outside transactions leave the connection usable', async () => {
  const { session } = await createSession();
  try {
    await assert.rejects(session.exec('COMMIT'));
    await assert.rejects(session.exec('ROLLBACK'));
    await session.exec('CREATE TABLE after_transaction_errors(value)');
    assert.equal((await snapshotMetadata(session)).dataRevision, 2);
  } finally {
    await closeAndDelete(session);
  }
});

test('runtime reports the preupdate hook compile option and pinned SQLite version', async () => {
  assert.equal(module._phase0442a5_test_inject_fault, undefined);
  const { session } = await createSession();
  try {
    assert.equal((await session.query('SELECT sqlite_version() AS version'))[0].version, '3.54.1');
    const options = (await session.query('PRAGMA compile_options')).map(row => row.compile_options);
    for (const option of [
      'ENABLE_PREUPDATE_HOOK',
      'ENABLE_MATH_FUNCTIONS',
      'ENABLE_PERCENTILE',
      'THREADSAFE=1',
      'TEMP_STORE=2'
    ]) {
      assert.ok(options.includes(option), `Missing SQLite compile option ${option}.`);
    }
  } finally {
    await closeAndDelete(session);
  }
});

test('metadata reads and structural mutations are denied, including indirect trigger access', async () => {
  const { session } = await createSession();
  try {
    await session.exec('CREATE TABLE user_table(value)');
    for (const sql of [
      'SELECT * FROM main.__phase0442a5_meta',
      'INSERT INTO __phase0442a5_meta(id,schema_version,database_identity,data_revision) VALUES(1,1,zeroblob(16),1)',
      'UPDATE __phase0442a5_meta SET data_revision=100',
      'DELETE FROM __phase0442a5_meta',
      'ALTER TABLE main.__phase0442a5_meta RENAME TO renamed_meta',
      'DROP TABLE main.__phase0442a5_meta',
      'PRAGMA table_info("__phase0442a5_meta")',
      'PRAGMA main.table_info("__phase0442a5_meta")',
      'PRAGMA writable_schema=ON',
      'ATTACH DATABASE \':memory:\' AS unauthorized_db',
      'CREATE TEMP TABLE not_allowed(value)',
      'CREATE TEMP VIEW "__phase0442a5_meta" AS SELECT 1'
    ]) {
      await assert.rejects(session.exec(sql), undefined, sql);
    }
    await session.exec('CREATE VIEW forbidden_view AS SELECT data_revision FROM __phase0442a5_meta');
    await assert.rejects(session.query('SELECT * FROM forbidden_view'));
    await session.exec(
      'CREATE TRIGGER forbidden_trigger AFTER INSERT ON user_table BEGIN SELECT data_revision FROM __phase0442a5_meta; END'
    );
    await assert.rejects(session.exec('INSERT INTO user_table VALUES(1)'));
    assert.equal((await snapshotMetadata(session)).dataRevision, 4);
  } finally {
    await closeAndDelete(session);
  }
});

test('restore authenticates the phase profile, identity, revision, and integrity before key transfer', async () => {
  const { adapter, session: source } = await createSession();
  await source.exec('CREATE TABLE sample(value TEXT)');
  await source.exec('INSERT INTO sample VALUES(?)', ['restored']);
  const metadata = await snapshotMetadata(source);
  const snapshot = await source.snapshot();
  try {
    await source.close();
    const restored = await adapter.restoreSnapshot(source, snapshot);
    try {
      assert.deepEqual(await restored.query('SELECT value FROM sample'), [{ value: 'restored' }]);
      const restoredMetadata = await snapshotMetadata(restored);
      assert.deepEqual(restoredMetadata.databaseIdentity, metadata.databaseIdentity);
      assert.equal(restoredMetadata.dataRevision, metadata.dataRevision);
      assert.equal(restoredMetadata.snapshotGeneration, metadata.snapshotGeneration + 2);
      restoredMetadata.databaseIdentity.fill(0);
      await closeAndDelete(restored);
    } finally {
      metadata.databaseIdentity.fill(0);
      snapshot.fill(0);
    }
  } finally {
    await source.deleteTemporaryFile();
  }
});
