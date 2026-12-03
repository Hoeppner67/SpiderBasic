import { IndexedDBStorageEngine } from '../src/phase0452/indexeddb-storage-engine.mjs';

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function snapshot(generation) {
  const bytes = new Uint8Array(120);
  bytes.set([83, 66, 83, 78, 65, 85, 84, 72]);
  const view = new DataView(bytes.buffer);
  view.setUint16(8, 1);
  view.setUint16(10, 1);
  view.setUint32(12, 1);
  view.setBigUint64(32, BigInt(generation));
  view.setBigUint64(40, BigInt(generation));
  view.setBigUint64(48, 32n);
  bytes.fill(generation, 56);
  return bytes;
}

async function expectCode(action, code) {
  let observed;
  try {
    await action();
  } catch (error) {
    observed = error.code;
  }
  assert(observed === code, `Expected ${code}, got ${observed}.`);
}

async function deleteDatabase(name) {
  const request = indexedDB.deleteDatabase(name);
  await new Promise((resolve, reject) => {
    request.onsuccess = resolve;
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('Synthetic database cleanup was blocked.'));
  });
}

export async function runIndexedDBReadRegression() {
  const name = `synthetic-0453-read-${crypto.randomUUID()}`;
  const writer = new IndexedDBStorageEngine({ databaseName: name });
  const reader = new IndexedDBStorageEngine({ databaseName: name });
  const checks = [];
  try {
    await writer.initialize();
    await reader.initialize();
    await expectCode(() => reader.readHeadAndSnapshot(''), 'STORAGE_SCHEMA_INVALID');
    await expectCode(() => reader.readHeadAndSnapshot('dataset'), 'STORAGE_DATASET_INCOMPLETE');
    checks.push('invalid-identity-and-missing-head');

    await writer.initializeDataset({
      databaseIdentity: 'dataset',
      snapshotBytes: snapshot(1),
      snapshotGeneration: 1,
      dataRevision: 1,
      operationId: 'init',
      authenticated: true
    });
    reader.close();
    const first = await reader.readHeadAndSnapshot('dataset');
    const firstExpected = snapshot(1);
    assert(first.head.snapshotGeneration === 1 && first.snapshot.snapshotGeneration === 1 &&
      first.snapshot.bytes.length === firstExpected.length &&
      first.snapshot.bytes.every((byte, index) => byte === firstExpected[index]),
    'Reopened connection returned the wrong snapshot.');
    checks.push('fresh-connection-read');

    const commit = writer.commitSnapshot({
      databaseIdentity: 'dataset',
      expectedSnapshotGeneration: 1,
      expectedManagementRevision: 1,
      expectedDataRevision: 1,
      snapshotBytes: snapshot(2),
      newSnapshotGeneration: 2,
      newDataRevision: 2,
      operationId: 'commit',
      authenticated: true
    });
    const pair = await reader.readHeadAndSnapshot('dataset');
    await commit;
    const pairExpected = snapshot(pair.head.snapshotGeneration);
    assert(pair.head.snapshotGeneration === pair.snapshot.snapshotGeneration &&
      pair.snapshot.bytes.length === pairExpected.length &&
      pair.snapshot.bytes.every((byte, index) => byte === pairExpected[index]),
    'Concurrent read returned a mismatched head and snapshot.');
    checks.push('concurrent-commit-consistent-pair');

    const tx = writer.db.transaction(['snapshots'], 'readwrite');
    const done = new Promise((resolve, reject) => {
      tx.oncomplete = resolve;
      tx.onabort = () => reject(tx.error || new Error('Deletion transaction aborted.'));
    });
    tx.objectStore('snapshots').delete('dataset:2');
    await done;
    reader.close();
    await expectCode(() => reader.readHeadAndSnapshot('dataset'), 'STORAGE_SNAPSHOT_MISSING');
    checks.push('missing-referenced-snapshot');
    return { status: 'PASS', checks, syntheticDataOnly: true };
  } finally {
    writer.close();
    reader.close();
    await deleteDatabase(name);
  }
}
