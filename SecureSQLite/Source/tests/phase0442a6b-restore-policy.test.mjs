import assert from 'node:assert/strict';
import test, { before } from 'node:test';
import initSqlcipher from '../dist/phase0442a5/sqlcipher.mjs';
import initLegacySqlcipher from '../dist/phase0442a3/sqlcipher.mjs';
import { Phase0442Database } from '../src/phase0442-snapshot.mjs';
import { Phase0442a5Adapter, KeyManager } from '../src/phase0442a5/sqlcipher-adapter.mjs';
import { applyRawKeyToWasm } from '../src/phase0442a3/wasm-key-transfer.mjs';
import { SnapshotAuthenticator } from '../src/phase0442a4/snapshot-authenticator.mjs';
import { parseSnapshot } from '../src/phase0442a4/snapshot-format.mjs';

const TEST_KEY = new Uint8Array(32).fill(0x4d);
let module;
let legacyModule;

class SyntheticKeyManager extends KeyManager {
  create(identity) {
    return this.adopt(identity, TEST_KEY);
  }
}

class DelayedVerificationKeyManager extends SyntheticKeyManager {
  verificationStarted;
  verificationGate;

  async verifySnapshot(...args) {
    this.verificationStarted?.();
    if (this.verificationGate) await this.verificationGate;
    return super.verifySnapshot(...args);
  }
}

before(async () => {
  [module, legacyModule] = await Promise.all([initSqlcipher(), initLegacySqlcipher()]);
});

async function newDatabase(keyManager = new SyntheticKeyManager()) {
  const adapter = new Phase0442a5Adapter(module, keyManager);
  return { adapter, keyManager, session: await adapter.createDatabase() };
}

async function reauthenticate(keyManager, sourceSnapshot, overrides = {}) {
  const parsed = parseSnapshot(sourceSnapshot, { allowPhase5: true });
  const keyReference = keyManager.adopt(Object.freeze({}), TEST_KEY);
  try {
    return (await new SnapshotAuthenticator(keyManager).create(
      keyReference,
      {
        databaseIdentity: overrides.databaseIdentity || parsed.metadata.databaseIdentity,
        snapshotGeneration: overrides.snapshotGeneration ?? parsed.metadata.snapshotGeneration,
        dataRevision: overrides.dataRevision ?? parsed.metadata.dataRevision,
        snapshotProfile: 'phase5'
      },
      overrides.encryptedDatabaseBytes || parsed.encryptedDatabaseBytes
    )).bytes;
  } finally {
    await keyManager.release(keyReference, async () => {});
    parsed.snapshot.fill(0);
    parsed.metadata.databaseIdentity.fill(0);
  }
}

async function readIdentityRevision(session) {
  const bytes = await session.snapshot();
  const parsed = parseSnapshot(bytes, { allowPhase5: true });
  try {
    return {
      databaseIdentity: parsed.metadata.databaseIdentity.slice(),
      dataRevision: parsed.metadata.dataRevision
    };
  } finally {
    parsed.snapshot.fill(0);
    parsed.metadata.databaseIdentity.fill(0);
    bytes.fill(0);
  }
}

test('NormalRestore accepts and repeatedly restores the same confirmed snapshot', async () => {
  const { adapter, session } = await newDatabase();
  await session.exec('CREATE TABLE sample(value TEXT)');
  await session.exec('INSERT INTO sample VALUES(?)', ['synthetic-current']);
  const staleGenerationSnapshot = await session.snapshot();
  const snapshot = await session.snapshot();
  const parsed = parseSnapshot(snapshot, { allowPhase5: true });
  const unconfirmedHigherGeneration = await reauthenticate(
    new SyntheticKeyManager(),
    snapshot,
    { snapshotGeneration: parsed.metadata.snapshotGeneration + 1 }
  );
  const before = {
    databaseIdentity: parsed.metadata.databaseIdentity.slice(),
    dataRevision: parsed.metadata.dataRevision
  };
  parsed.snapshot.fill(0);
  parsed.metadata.databaseIdentity.fill(0);
  await session.close();
  await assert.rejects(
    adapter.restoreSnapshot(session, staleGenerationSnapshot),
    error => error.code === 'ERR_RESTORE_STALE_GENERATION'
  );
  await assert.rejects(
    adapter.restoreSnapshot(session, unconfirmedHigherGeneration),
    error => error.code === 'ERR_RESTORE_HISTORY'
  );

  let restored = await adapter.restoreSnapshot(session, snapshot);
  assert.deepEqual(await restored.query('SELECT value FROM sample'), [
    { value: 'synthetic-current' }
  ]);
  await restored.close();

  const repeated = await adapter.restoreSnapshot(restored, snapshot);
  assert.deepEqual(await repeated.query('SELECT value FROM sample'), [
    { value: 'synthetic-current' }
  ]);
  const repeatedMetadata = await readIdentityRevision(repeated);
  assert.deepEqual(repeatedMetadata.databaseIdentity, before.databaseIdentity);
  assert.equal(repeatedMetadata.dataRevision, before.dataRevision);
  await repeated.release();
  await repeated.deleteTemporaryFile();
  await restored.deleteTemporaryFile();
  await session.deleteTemporaryFile();
  snapshot.fill(0);
  before.databaseIdentity.fill(0);
  repeatedMetadata.databaseIdentity.fill(0);
  staleGenerationSnapshot.fill(0);
  unconfirmedHigherGeneration.fill(0);
});

test('NormalRestore rejects older revisions even when their snapshot generation is higher', async () => {
  const { adapter, keyManager, session } = await newDatabase();
  await session.exec('CREATE TABLE sample(value TEXT)');
  const olderSnapshot = await session.snapshot();
  await session.exec('INSERT INTO sample VALUES(?)', ['newer-data']);
  const currentSnapshot = await session.snapshot();
  const olderParsed = parseSnapshot(olderSnapshot, { allowPhase5: true });
  const currentParsed = parseSnapshot(currentSnapshot, { allowPhase5: true });
  const higherGenerationOlderSnapshot = await reauthenticate(keyManager, olderSnapshot, {
    snapshotGeneration: currentParsed.metadata.snapshotGeneration + 10
  });
  olderParsed.snapshot.fill(0);
  currentParsed.snapshot.fill(0);
  await session.close();

  await assert.rejects(
    adapter.restoreSnapshot(session, higherGenerationOlderSnapshot),
    error => error.code === 'ERR_RESTORE_STALE_REVISION'
  );
  assert.equal(await session.reopen(), true);
  assert.deepEqual(await session.query('SELECT value FROM sample'), [{ value: 'newer-data' }]);
  await session.close();

  const restored = await adapter.restoreSnapshot(session, currentSnapshot);
  assert.deepEqual(await restored.query('SELECT value FROM sample'), [{ value: 'newer-data' }]);
  await restored.release();
  await restored.deleteTemporaryFile();
  await session.deleteTemporaryFile();
  olderSnapshot.fill(0);
  higherGenerationOlderSnapshot.fill(0);
  currentSnapshot.fill(0);
});

test('NormalRestore rejects authenticated different bytes at the same revision as unverifiable history', async () => {
  const { adapter, keyManager, session } = await newDatabase();
  await session.exec('CREATE TABLE sample(value TEXT)');
  await session.exec('INSERT INTO sample VALUES(?)', ['original-data']);
  const knownSnapshot = await session.snapshot();
  const parsed = parseSnapshot(knownSnapshot, { allowPhase5: true });
  const sourcePath = module.FS.readdir('/').find(name => /^phase0442a5-.*\.db$/.test(name));
  assert.ok(sourcePath, 'The synthetic SQLCipher database file should be present.');
  const legacyPath = `/phase0442a6b-divergent-${crypto.randomUUID()}.db`;
  legacyModule.FS.writeFile(legacyPath, parsed.encryptedDatabaseBytes);
  const filenamePointer = legacyModule.allocateUTF8(legacyPath);
  const outputPointer = legacyModule._malloc(8);
  assert.ok(filenamePointer && outputPointer);
  let database;
  let handle;
  let alternativeBytes;
  try {
    legacyModule.HEAPU8.fill(0, outputPointer, outputPointer + 8);
    const openResult = legacyModule._phase0442a3_open_existing(
      filenamePointer, outputPointer, outputPointer + 4
    );
    const databasePointer = legacyModule.getValue(outputPointer, 'i32');
    handle = legacyModule.getValue(outputPointer + 4, 'i32');
    assert.equal(openResult, 0);
    assert.ok(databasePointer && handle);
    applyRawKeyToWasm(legacyModule, handle, TEST_KEY);
    database = new Phase0442Database(legacyModule, databasePointer);
    database.exec('UPDATE sample SET value=?', ['different-data-same-revision']);
    const closeResult = legacyModule._phase0442a3_close(handle);
    assert.equal(closeResult, 0);
    database.closed = true;
    alternativeBytes = legacyModule.FS.readFile(legacyPath).slice();
  } finally {
    if (database && !database.closed) {
      const closeResult = legacyModule._phase0442a3_close(handle);
      assert.equal(closeResult, 0);
      database.closed = true;
    }
    legacyModule._free(outputPointer);
    legacyModule._free(filenamePointer);
    if (legacyModule.FS.analyzePath(legacyPath).exists) legacyModule.FS.unlink(legacyPath);
  }
  const divergentSnapshot = await reauthenticate(keyManager, knownSnapshot, {
    snapshotGeneration: parsed.metadata.snapshotGeneration + 1,
    encryptedDatabaseBytes: alternativeBytes
  });
  parsed.snapshot.fill(0);
  alternativeBytes.fill(0);
  await session.close();

  await assert.rejects(
    adapter.restoreSnapshot(session, divergentSnapshot),
    error => error.code === 'ERR_RESTORE_HISTORY'
  );
  assert.equal(await session.reopen(), true);
  assert.deepEqual(await session.query('SELECT value FROM sample'), [{ value: 'original-data' }]);
  await session.close();
  const restored = await adapter.restoreSnapshot(session, knownSnapshot);
  await restored.release();
  await restored.deleteTemporaryFile();
  await session.deleteTemporaryFile();
  knownSnapshot.fill(0);
  divergentSnapshot.fill(0);
});

test('missing comparison state, invalid HMAC, identity conflict, and public mode attempts fail closed', async () => {
  const { adapter, keyManager, session } = await newDatabase();
  await session.exec('CREATE TABLE sample(value TEXT)');
  const snapshot = await session.snapshot();
  const changedIdentity = new Uint8Array(16).fill(0x77);
  const wrongIdentitySnapshot = await reauthenticate(keyManager, snapshot, {
    databaseIdentity: changedIdentity
  });
  changedIdentity.fill(0);
  const tamperedSnapshot = snapshot.slice();
  tamperedSnapshot[tamperedSnapshot.length - 1] ^= 0x80;
  await session.close();

  assert.equal(Reflect.set(session, 'confirmedRevision', 0), false);
  assert.equal(Reflect.set(session, 'lastSnapshot', null), false);
  await assert.rejects(
    adapter.restoreSnapshot(session, tamperedSnapshot),
    error => error.code === 'ERR_SNAPSHOT_AUTH'
  );
  await assert.rejects(
    adapter.restoreSnapshot(session, wrongIdentitySnapshot),
    error => error.code === 'ERR_SNAPSHOT_IDENTITY'
  );
  await assert.throws(
    () => adapter.restoreSnapshot(session, snapshot, 'TechnicalRecovery'),
    error => error.code === 'ERR_RESTORE_MODE'
  );
  await assert.throws(
    () => adapter.restoreSnapshot(session, snapshot, 'HistoricalRestore'),
    error => error.code === 'ERR_RESTORE_MODE'
  );
  const restored = await adapter.restoreSnapshot(session, snapshot);
  await restored.release();
  await restored.deleteTemporaryFile();
  await session.deleteTemporaryFile();
  snapshot.fill(0);
  wrongIdentitySnapshot.fill(0);
  tamperedSnapshot.fill(0);

  const noSnapshot = await newDatabase();
  await noSnapshot.session.close();
  await assert.rejects(
    noSnapshot.adapter.restoreSnapshot(noSnapshot.session, new Uint8Array()),
    error => error.code === 'ERR_RESTORE_COMPARISON_MISSING'
  );
  await noSnapshot.session.release();
  await noSnapshot.session.deleteTemporaryFile();
});

test('restore-in-progress prevents close, reopen, release, and stale lifecycle changes', async () => {
  const keyManager = new DelayedVerificationKeyManager();
  const { adapter, session } = await newDatabase(keyManager);
  await session.exec('CREATE TABLE sample(value TEXT)');
  const snapshot = await session.snapshot();
  await session.close();

  let startVerification;
  let finishVerification;
  const started = new Promise(resolve => { startVerification = resolve; });
  keyManager.verificationStarted = startVerification;
  keyManager.verificationGate = new Promise(resolve => { finishVerification = resolve; });
  const pendingRestore = adapter.restoreSnapshot(session, snapshot);
  await started;
  await assert.rejects(session.close(), error => error.code === 'ERR_DATABASE_STATE');
  await assert.rejects(session.reopen(), error => error.code === 'ERR_DATABASE_STATE');
  await assert.rejects(session.release(), error => error.code === 'ERR_DATABASE_STATE');
  finishVerification();
  const restored = await pendingRestore;
  assert.deepEqual(await restored.query('SELECT count(*) AS count FROM sample'), [{ count: '0' }]);
  await restored.release();
  await restored.deleteTemporaryFile();
  await session.deleteTemporaryFile();
  snapshot.fill(0);
});

test('module failure during asynchronous restore poisons sessions and invalidates comparisons', async () => {
  const isolatedModule = await initSqlcipher();
  const keyManager = new DelayedVerificationKeyManager();
  const adapter = new Phase0442a5Adapter(isolatedModule, keyManager);
  const session = await adapter.createDatabase();
  const trigger = await adapter.createDatabase();
  await session.exec('CREATE TABLE sample(value TEXT)');
  const snapshot = await session.snapshot();
  await session.close();

  let startVerification;
  let finishVerification;
  const started = new Promise(resolve => { startVerification = resolve; });
  keyManager.verificationStarted = startVerification;
  keyManager.verificationGate = new Promise(resolve => { finishVerification = resolve; });
  const pendingRestore = adapter.restoreSnapshot(session, snapshot);
  await started;
  Object.defineProperty(isolatedModule, '_phase0442a5_read_metadata', {
    configurable: true,
    value() {
      throw new WebAssembly.RuntimeError('synthetic fault during restore');
    }
  });
  await assert.rejects(trigger.query('SELECT 1'));
  assert.equal(adapter.poisoned, true);
  finishVerification();
  await assert.rejects(pendingRestore);
  await assert.rejects(session.reopen());
  snapshot.fill(0);
});
