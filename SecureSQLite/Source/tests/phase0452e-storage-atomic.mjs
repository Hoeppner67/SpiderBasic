import { IndexedDBStorageEngine } from '../src/phase0452/indexeddb-storage-engine.mjs';
import { installIndexedDBStorageTestHook } from '../src/phase0452/internal-test-hooks.mjs';
import { KeyManager } from '../src/phase0442a5/key-manager.mjs';
import { SnapshotAuthenticator } from '../src/phase0442a4/snapshot-authenticator.mjs';
import { createKeyEnvelope } from '../src/phase0452e/key-envelope.mjs';
import { acquireStorageLock, withStorageMutationLock } from '../src/phase0452e/storage-lock.mjs';

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function expectCode(operation, code) {
  try {
    await operation();
  } catch (error) {
    if (error.code === code) return;
    throw error;
  }
  throw new Error(`Expected ${code}.`);
}

async function deleteDatabase(name) {
  await new Promise((resolve, reject) => {
    const request = indexedDB.deleteDatabase(name);
    request.onsuccess = resolve;
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('Synthetic database cleanup was blocked.'));
  });
}

export async function runAtomicEnvelopeRegression() {
  const manager = new KeyManager();
  const databaseIdentity = crypto.getRandomValues(new Uint8Array(16));
  const wrapped = await createKeyEnvelope({
    password: 'synthetic-passphrase',
    databaseIdentity,
    keyIdentity: crypto.getRandomValues(new Uint8Array(16)),
    keyManager: manager,
    owner: {}
  });
  const snapshot = (await new SnapshotAuthenticator(manager).create(
    wrapped.keyReference,
    { databaseIdentity, snapshotGeneration: 1, dataRevision: 1, snapshotProfile: 'phase5' },
    new Uint8Array(16).fill(8)
  )).bytes;
  const names = [];
  const engines = [];
  const checks = [];
  let step = 'setup';
  function engine() {
    const name = `synthetic-0452e-atomic-${crypto.randomUUID()}`;
    names.push(name);
    const result = new IndexedDBStorageEngine({ databaseName: name });
    engines.push(result);
    return result;
  }

  async function runTwoWindowLockRegression() {
    const popup = window.open('/examples/browser/Phase0452b_IndexedDBValidationTest.html', '_blank');
    if (!popup) throw new Error('Second browser window could not be opened.');
    const name = `synthetic-0452e-lock-${crypto.randomUUID()}`;
    let lock;
    let writer;
    let rival;
    try {
      await new Promise((resolve, reject) => {
        popup.addEventListener('load', resolve, { once: true });
        setTimeout(() => reject(new Error('Second browser window load timed out.')), 10000);
      });
      const otherModule = await popup.eval('import("/src/phase0452/indexeddb-storage-engine.mjs")');
      lock = await acquireStorageLock(name);
      writer = new IndexedDBStorageEngine({ databaseName: name, storageLock: lock });
      rival = new otherModule.IndexedDBStorageEngine({ databaseName: name });
      const snapshot = new Uint8Array(104);
      snapshot.set([83, 66, 83, 78, 65, 85, 84, 72]);
      const header = new DataView(snapshot.buffer);
      header.setUint16(8, 1);
      header.setUint16(10, 1);
      header.setUint32(12, 1);
      header.setBigUint64(32, 1n);
      header.setBigUint64(40, 1n);
      header.setBigUint64(48, 16n);
      const args = {
        databaseIdentity: 'synthetic', snapshotBytes: snapshot, operationId: 'init', authenticated: true
      };
      const rivalArgs = { ...args, snapshotBytes: popup.Uint8Array.from(snapshot) };
      await writer.initialize();
      await expectCode(() => rival.initializeDataset(rivalArgs), 'STORAGE_BUSY');
      const upgrader = new otherModule.IndexedDBStorageEngine({ databaseName: name, schemaVersion: 2 });
      await expectCode(() => upgrader.initialize(), 'STORAGE_BUSY');
      upgrader.close();
      await rival.initialize({ existingOnly: true });
      assert(await rival.inspectStorage() === 'Empty', 'The blocked window modified persistent storage.');
      await writer.initializeDataset(args);
      const snapshot2 = popup.Uint8Array.from(snapshot);
      new popup.DataView(snapshot2.buffer).setBigUint64(32, 2n);
      const rivalCommit = {
        databaseIdentity: 'synthetic', expectedSnapshotGeneration: 1, expectedManagementRevision: 1,
        expectedDataRevision: 1, snapshotBytes: snapshot2, newSnapshotGeneration: 2,
        newDataRevision: 1, operationId: 'commit', authenticated: true
      };
      await expectCode(() => rival.commitSnapshot(rivalCommit), 'STORAGE_BUSY');
      assert((await rival.readHead('synthetic')).snapshotGeneration === 1,
        'The blocked window changed the persistent head.');
      await expectCode(() => rival.pruneCommits('synthetic', 1), 'STORAGE_BUSY');

      let resume;
      let started;
      const entered = new Promise(resolve => { started = resolve; });
      const gate = new Promise(resolve => { resume = resolve; });
      const inFlight = withStorageMutationLock(name, lock, async () => {
        started();
        await gate;
      });
      await entered;
      let released = false;
      const releasing = lock.release().then(() => { released = true; });
      await Promise.resolve();
      assert(!released, 'Lock was released while an operation was still active.');
      resume();
      await inFlight;
      await releasing;
      lock = null;
      const newLock = await popup.eval('import("/src/phase0452e/storage-lock.mjs")')
        .then(module => module.acquireStorageLock(name));
      await newLock.release();
      await rival.commitSnapshot(rivalCommit);
      assert((await rival.readHead('synthetic')).snapshotGeneration === 2, 'Commit after lock release failed.');
      return { status: 'PASS', checks: [
        'second-window-init-and-upgrade-blocked', 'owner-initialization', 'second-window-commit-and-retention-blocked',
        'release-waits-for-operation', 'second-window-acquires-after-release'
      ], syntheticDataOnly: true };
    } finally {
      writer?.close();
      rival?.close();
      if (lock) await lock.release();
      popup.close();
      await deleteDatabase(name);
    }
  }
  function input(keyEnvelope = wrapped.envelope) {
    return {
      databaseIdentity: 'synthetic',
      snapshotBytes: snapshot,
      operationId: 'init',
      keyEnvelope,
      authenticationTag: keyEnvelope === null ? null : new Uint8Array(32).fill(7),
      authenticated: true
    };
  }
  try {
    step = 'missing database';
    const missing = engine();
    await expectCode(() => missing.readBootstrapState('synthetic'), 'STORAGE_DATASET_INCOMPLETE');
    assert(!(await indexedDB.databases()).some(entry => entry.name === missing.databaseName),
      'A missing bootstrap database was created automatically.');
    checks.push('missing-bootstrap-does-not-create-storage');
    for (const stage of [
      'init_after_dataset_put',
      'init_after_snapshot_put',
      'init_after_commit_put',
      'init_after_key_package_put',
      'init_before_complete'
    ]) {
      step = stage;
      const writer = engine();
      installIndexedDBStorageTestHook(writer, current => current === stage ? 'abort' : null);
      await expectCode(() => writer.initializeDataset(input()), 'STORAGE_TRANSACTION_ABORTED');
      writer.close();
      const reader = new IndexedDBStorageEngine({ databaseName: writer.databaseName });
      engines.push(reader);
      assert(await reader.inspectStorage() === 'Empty', `${stage} left persistent data.`);
      reader.close();
      checks.push(stage);
    }
    const quotaWriter = engine();
    step = 'quota';
    installIndexedDBStorageTestHook(
      quotaWriter, current => current === 'init_after_key_package_put' ? 'quota' : null
    );
    await expectCode(() => quotaWriter.initializeDataset(input()), 'STORAGE_QUOTA_EXCEEDED');
    quotaWriter.close();
    const quotaReader = new IndexedDBStorageEngine({ databaseName: quotaWriter.databaseName });
    engines.push(quotaReader);
    assert(await quotaReader.inspectStorage() === 'Empty', 'Quota abort left persistent data.');
    quotaReader.close();
    checks.push('key-package-quota-atomicity');

    step = 'initialization';
    const writer = engine();
    const view = new Uint8Array(130).fill(0xa5);
    view.set(wrapped.envelope, 3);
    const snapshotView = new Uint8Array(snapshot.length + 8).fill(0xa5);
    snapshotView.set(snapshot, 4);
    const pending = writer.initializeDataset({
      ...input(view.subarray(3, 127)),
      snapshotBytes: snapshotView.subarray(4, -4)
    });
    view.fill(0);
    snapshotView.fill(0);
    await pending;
    writer.close();
    const reader = new IndexedDBStorageEngine({ databaseName: writer.databaseName });
    engines.push(reader);
    const stored = await reader.readKeyPackage('synthetic');
    assert(stored?.envelope.length === 124 &&
      stored.envelope.every((byte, index) => byte === wrapped.envelope[index]),
    'Persisted key envelope differs from the original view.');
    const initial = await reader.readHeadAndSnapshot('synthetic');
    assert(initial.snapshot.bytes.length === snapshot.length &&
      initial.snapshot.bytes.every((byte, index) => byte === snapshot[index]),
    'Initialization did not persist exactly the original snapshot view.');
    assert((await reader.readBootstrapState('synthetic')).commit.operationId === 'init',
      'Initial bootstrap state is inconsistent.');
    const repeat = await reader.initializeDataset(input());
    assert(repeat.reused === true, 'Identical initialization was not idempotent.');
    const changed = wrapped.envelope.slice();
    changed[64] ^= 1;
    await expectCode(() => reader.initializeDataset(input(changed)), 'STORAGE_CONFLICT');
    await expectCode(() => reader.initializeDataset(input(null)), 'STORAGE_CONFLICT');
    const invalidParameters = wrapped.envelope.slice();
    invalidParameters[12] ^= 1;
    await expectCode(() => reader.initializeDataset(input(invalidParameters)), 'STORAGE_SCHEMA_INVALID');
    reader.close();
    checks.push('view-copy-and-idempotence');

    async function nextSnapshot(generation) {
      return (await new SnapshotAuthenticator(manager).create(
        wrapped.keyReference,
        { databaseIdentity, snapshotGeneration: generation, dataRevision: generation, snapshotProfile: 'phase5' },
        new Uint8Array(16).fill(generation)
      )).bytes;
    }
    step = 'commit faults';
    const snapshot2 = await nextSnapshot(2);
    const snapshot3 = await nextSnapshot(3);
    const commit = (bytes, operationId, generation = 2) => ({
      databaseIdentity: 'synthetic',
      expectedSnapshotGeneration: generation - 1,
      expectedManagementRevision: generation - 1,
      expectedDataRevision: generation - 1,
      snapshotBytes: bytes,
      newSnapshotGeneration: generation,
      newDataRevision: generation,
      operationId,
      authenticationTag: new Uint8Array(32).fill(7),
      authenticated: true
    });
    const commitView = new Uint8Array(snapshot2.length + 8).fill(0xa5);
    commitView.set(snapshot2, 4);
    const commitPending = writer.commitSnapshot(commit(commitView.subarray(4, -4), 'commit-2'));
    commitView.fill(0);
    await commitPending;
    writer.close();
    const reopened = await reader.readHeadAndSnapshot('synthetic');
    assert(reopened.snapshot.bytes.length === snapshot2.length &&
      reopened.snapshot.bytes.every((byte, index) => byte === snapshot2[index]),
    'Commit did not persist exactly the original view.');
    checks.push('snapshot-commit-view-copy');

    for (const stage of [
      'commit_before_head_read', 'commit_after_head_read', 'commit_after_cas_validated',
      'commit_after_snapshot_put', 'commit_after_commit_put', 'commit_after_head_update',
      'commit_after_oldest_delete', 'commit_before_complete'
    ]) {
      const removeHook = installIndexedDBStorageTestHook(writer, current => current === stage ? 'abort' : null);
      await expectCode(() => writer.commitSnapshot(commit(snapshot3, `abort-${stage}`, 3)), 'STORAGE_TRANSACTION_ABORTED');
      removeHook();
      writer.close();
      reader.close();
      const head = await reader.readHeadAndSnapshot('synthetic');
      assert(head.head.snapshotGeneration === 2 &&
        head.snapshot.bytes.every((byte, index) => byte === snapshot2[index]),
      `${stage} changed persistent head or snapshot.`);
      assert(await reader.readCommit(`abort-${stage}`) === null, `${stage} persisted a commit.`);
      assert((await reader.readKeyPackage('synthetic'))?.envelope.every(
        (byte, index) => byte === wrapped.envelope[index]
      ), `${stage} changed the key package.`);
      checks.push(stage);
    }

    step = 'concurrent commits';
    const other = new IndexedDBStorageEngine({ databaseName: writer.databaseName });
    engines.push(other);
    const concurrentRead = reader.readBootstrapState('synthetic');
    const outcomes = await Promise.allSettled([
      writer.commitSnapshot(commit(snapshot3, 'race-a', 3)),
      other.commitSnapshot(commit(snapshot3, 'race-b', 3))
    ]);
    const observed = await concurrentRead;
    assert((observed.head.snapshotGeneration === 2 || observed.head.snapshotGeneration === 3) &&
      observed.snapshot.snapshotGeneration === observed.head.snapshotGeneration &&
      observed.commit.operationId === observed.head.operationId,
    'Concurrent bootstrap read returned mixed state.');
    assert(outcomes.filter(result => result.status === 'fulfilled').length === 1 &&
      outcomes.filter(result => result.status === 'rejected' && result.reason.code === 'STORAGE_CONFLICT').length === 1,
    'Concurrent commits did not produce one winner and one conflict.');
    reader.close();
    assert((await reader.readHeadAndSnapshot('synthetic')).head.snapshotGeneration === 3, 'CAS head is wrong.');
    const repeated = await reader.commitSnapshot(commit(snapshot2, 'commit-2'));
    assert(repeated.reused === true, 'Historical committed operation was not confirmed idempotently.');
    assert((await reader.readHead('synthetic')).snapshotGeneration === 3, 'Repeat overwrote the newer head.');
    assert((await reader.resolveCommit('missing-operation')).status === 'Commit_Unknown', 'Missing operation was not unknown.');
    checks.push('cas-and-commit-resolution');

    step = 'bootstrap consistency';
    const state = await reader.readBootstrapState('synthetic');
    assert(state.head.snapshotGeneration === 3 && state.commit.operationId === state.head.operationId,
      'Bootstrap read did not return a consistent committed head.');
    async function alter(store, method, value) {
      const tx = reader.db.transaction([store], 'readwrite');
      const done = new Promise((resolve, reject) => {
        tx.oncomplete = resolve;
        tx.onabort = () => reject(tx.error || new Error('Synthetic alteration aborted.'));
      });
      tx.objectStore(store)[method](value);
      await done;
    }
    await alter('commits', 'delete', state.commit.key);
    await expectCode(() => reader.readBootstrapState('synthetic'), 'STORAGE_DATASET_INCOMPLETE');
    await alter('commits', 'put', state.commit);
    await alter('commits', 'put', { ...state.commit, dataRevision: 1 });
    await expectCode(() => reader.readBootstrapState('synthetic'), 'STORAGE_DATASET_INCOMPLETE');
    await alter('commits', 'put', state.commit);
    const damagedSnapshot = state.snapshot.bytes.slice();
    damagedSnapshot[47] ^= 1;
    await alter('snapshots', 'put', { ...state.snapshot, bytes: damagedSnapshot });
    await expectCode(() => reader.readBootstrapState('synthetic'), 'STORAGE_SNAPSHOT_INVALID');
    await alter('snapshots', 'put', state.snapshot);
    await alter('keyPackages', 'delete', state.keyPackage.key);
    await expectCode(() => reader.readBootstrapState('synthetic'), 'STORAGE_DATASET_INCOMPLETE');
    await alter('keyPackages', 'put', state.keyPackage);
    await alter('keyPackages', 'put', { ...state.keyPackage, envelope: invalidParameters });
    await expectCode(() => reader.readBootstrapState('synthetic'), 'STORAGE_DATASET_INCOMPLETE');
    await alter('keyPackages', 'put', state.keyPackage);
    await alter('datasets', 'delete', state.head.key);
    await expectCode(() => reader.readBootstrapState('synthetic'), 'STORAGE_DATASET_INCOMPLETE');
    await alter('datasets', 'put', state.head);
    assert((await reader.readBootstrapState('synthetic')).head.snapshotGeneration === 3,
      'Restored synthetic records were not readable.');
    checks.push('bootstrap-state-consistency-and-missing-records');
    step = 'two windows';
    const twoWindows = await runTwoWindowLockRegression();
    return { status: 'PASS', checks, twoWindows, syntheticDataOnly: true };
  } catch (cause) {
    throw new Error(`Storage regression failed during ${step}.`, { cause });
  } finally {
    for (const current of engines) current.close();
    await manager.release(wrapped.keyReference, async () => {});
    for (const name of names) await deleteDatabase(name);
  }
}
