import { IndexedDBStorageEngine } from '../../src/phase0452/indexeddb-storage-engine.mjs';
import { installIndexedDBStorageTestHook } from '../../src/phase0452/internal-test-hooks.mjs';

const STORE = 'SecurityLibrary_Phase0452b_Validation';
const cases = [];
const randomId = prefix => `${prefix}-${crypto.randomUUID()}`;

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function makeSnapshot(marker, payloadLength = 128, { offset = 0, backingLength = 0 } = {}) {
  const length = 88 + payloadLength;
  const backing = new Uint8Array(offset + length + backingLength);
  backing.fill(0xa5);
  const bytes = new Uint8Array(backing.buffer, offset, length);
  bytes.set([0x53,0x42,0x53,0x4e,0x41,0x55,0x54,0x48], 0);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  view.setUint16(8, 1, false);
  view.setUint16(10, 1, false);
  view.setUint32(12, 1, false);
  view.setUint32(16, marker >>> 0, false);
  view.setBigUint64(32, BigInt(marker), false);
  view.setBigUint64(40, BigInt(marker + 1), false);
  view.setBigUint64(48, BigInt(payloadLength), false);
  bytes.fill(marker & 255, 56, 56 + payloadLength);
  bytes.fill((marker + 31) & 255, 56 + payloadLength);
  return { bytes, backing };
}

function equalBytes(left, right) {
  if (!(left instanceof Uint8Array) || !(right instanceof Uint8Array)) return false;
  if (left.byteLength !== right.byteLength) return false;
  for (let index = 0; index < left.byteLength; index++) {
    if (left[index] !== right[index]) return false;
  }
  return true;
}

function openEngine(name = randomId(STORE)) {
  return new IndexedDBStorageEngine({ databaseName: name });
}

async function initializeDataset(engine, identity, operationId, bytes, generation = 1, revision = 1) {
  return engine.initializeDataset({
    databaseIdentity: identity,
    snapshotBytes: bytes,
    snapshotGeneration: generation,
    dataRevision: revision,
    operationId,
    authenticated: true
  });
}

async function commitNext(engine, identity, marker, operationId, payloadLength = 128) {
  const head = await engine.readHead(identity);
  const snapshot = makeSnapshot(marker, payloadLength);
  return engine.commitSnapshot({
    databaseIdentity: identity,
    expectedSnapshotGeneration: head.snapshotGeneration,
    expectedManagementRevision: head.managementRevision,
    expectedDataRevision: head.dataRevision,
    snapshotBytes: snapshot.bytes,
    newSnapshotGeneration: head.snapshotGeneration + 1,
    newDataRevision: head.dataRevision + 1,
    operationId,
    authenticated: true
  });
}

async function writeRecord(databaseName, storeName, key, update) {
  const request = indexedDB.open(databaseName);
  const database = await new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  try {
    const tx = database.transaction([storeName], 'readwrite');
    const done = new Promise((resolve, reject) => {
      tx.oncomplete = resolve;
      tx.onabort = () => reject(tx.error || new Error('Mutation transaction aborted.'));
    });
    const store = tx.objectStore(storeName);
    const get = store.get(key);
    get.onsuccess = () => {
      const value = get.result;
      if (!value) {
        tx.abort();
        return;
      }
      update(value);
      store.put(value);
    };
    await done;
  } finally {
    database.close();
  }
}

async function runCase(name, run) {
  try {
    const evidence = await run();
    cases.push({ name, status: 'PASS', evidence: evidence ?? null });
  } catch (error) {
    cases.push({
      name,
      status: 'FAIL',
      error: { name: error.name, code: error.code || null, message: error.message }
    });
  }
}

async function validateInitializationFaults() {
  const stages = [
    'init_after_dataset_put',
    'init_after_snapshot_put',
    'init_after_commit_put',
    'init_before_complete'
  ];
  const evidence = [];
  for (const stage of stages) {
    const databaseName = randomId(`${STORE}-init`);
    const engine = openEngine(databaseName);
    const removeHook = installIndexedDBStorageTestHook(engine, current =>
      current === stage ? 'abort' : null
    );
    const snapshot = makeSnapshot(1);
    let code;
    try {
      await initializeDataset(engine, 'synthetic-init', 'synthetic-init-op', snapshot.bytes);
      throw new Error(`Fault stage did not abort: ${stage}`);
    } catch (error) {
      code = error.code;
      assert(code === 'STORAGE_TRANSACTION_ABORTED', `${stage} returned ${code}`);
    } finally {
      removeHook();
      engine.close();
    }
    const reopened = openEngine(databaseName);
    await reopened.initialize();
    const state = {
      storage: await reopened.inspectStorage(),
      head: await reopened.readHead('synthetic-init'),
      snapshot: await reopened.readSnapshot('synthetic-init', 1),
      operation: await reopened.readCommit('synthetic-init-op')
    };
    assert(
      state.storage === 'Empty' && !state.head && !state.snapshot && !state.operation,
      `${stage} left persistent initialization debris.`
    );
    reopened.close();
    evidence.push({ stage, errorCode: code, reopenedState: 'Empty' });
  }
  return evidence;
}

async function validateCommitFaults() {
  const stages = [
    'commit_before_head_read',
    'commit_after_head_read',
    'commit_after_cas_validated',
    'commit_after_snapshot_put',
    'commit_after_commit_put',
    'commit_after_head_update',
    'commit_after_oldest_delete',
    'commit_before_complete'
  ];
  const evidence = [];
  for (const stage of stages) {
    const databaseName = randomId(`${STORE}-commit`);
    const identity = randomId('synthetic-dataset');
    const engine = openEngine(databaseName);
    await engine.initialize();
    await initializeDataset(engine, identity, randomId('init-op'), makeSnapshot(1).bytes);
    await commitNext(engine, identity, 2, randomId('seed-op'));
    const originalHead = await engine.readHead(identity);
    const removeHook = installIndexedDBStorageTestHook(engine, current =>
      current === stage ? 'abort' : null
    );
    const operationId = randomId(`fault-${stage}`);
    let code;
    try {
      await commitNext(engine, identity, 3, operationId);
      throw new Error(`Fault stage did not abort: ${stage}`);
    } catch (error) {
      code = error.code;
      assert(code === 'STORAGE_TRANSACTION_ABORTED', `${stage} returned ${code}`);
    } finally {
      removeHook();
      engine.close();
    }
    const reopened = openEngine(databaseName);
    await reopened.initialize();
    const head = await reopened.readHead(identity);
    const state = await reopened.inspectDataset(identity);
    assert(head.snapshotGeneration === originalHead.snapshotGeneration, `${stage} changed persistent head.`);
    assert(state.snapshots.length === 2, `${stage} changed persistent snapshot retention.`);
    assert(!await reopened.readSnapshot(identity, 3), `${stage} retained aborted snapshot.`);
    assert(!await reopened.readCommit(operationId), `${stage} retained aborted operation.`);
    reopened.close();
    evidence.push({ stage, errorCode: code, reopenedHeadGeneration: head.snapshotGeneration });
  }

  const databaseName = randomId(`${STORE}-quota`);
  const identity = randomId('synthetic-quota-dataset');
  const engine = openEngine(databaseName);
  await engine.initialize();
  await initializeDataset(engine, identity, randomId('quota-init'), makeSnapshot(1).bytes);
  const removeHook = installIndexedDBStorageTestHook(engine, stage =>
    stage === 'commit_after_snapshot_put' ? 'quota' : null
  );
  let quotaCode;
  try {
    await commitNext(engine, identity, 2, randomId('quota-op'));
  } catch (error) {
    quotaCode = error.code;
  } finally {
    removeHook();
    engine.close();
  }
  assert(quotaCode === 'STORAGE_QUOTA_EXCEEDED', `Simulated quota returned ${quotaCode}.`);
  const reopened = openEngine(databaseName);
  await reopened.initialize();
  assert((await reopened.readHead(identity)).snapshotGeneration === 1, 'Quota rollback changed persistent head.');
  assert((await reopened.inspectDataset(identity)).snapshots.length === 1, 'Quota rollback retained a snapshot.');
  reopened.close();
  evidence.push({ stage: 'simulated-quota', errorCode: quotaCode, reopenedHeadGeneration: 1 });
  return evidence;
}

async function validateBinaryOwnership() {
  const databaseName = randomId(`${STORE}-binary`);
  const identity = 'synthetic-binary';
  const engine = openEngine(databaseName);
  await engine.initialize();
  const first = makeSnapshot(11);
  const expectedFirst = Uint8Array.from(first.bytes);
  const start = initializeDataset(engine, identity, 'synthetic-binary-init', first.bytes);
  first.bytes.fill(0);
  await start;
  assert(
    equalBytes((await engine.readSnapshot(identity, 1)).bytes, expectedFirst),
    'Immediate caller mutation changed persisted initialization bytes.'
  );

  const view = makeSnapshot(12, 256, { offset: 19, backingLength: 37 });
  const expectedView = Uint8Array.from(view.bytes);
  assert(view.bytes.byteOffset === 19, 'Ownership fixture did not use a nonzero byteOffset.');
  assert(view.backing[0] === 0xa5 && view.backing.at(-1) === 0xa5, 'View sentinels are invalid.');
  const during = commitNext(engine, identity, 12, 'synthetic-binary-view');
  view.bytes.fill(0xff);
  await during;
  const persisted = await engine.readSnapshot(identity, 2);
  assert(equalBytes(persisted.bytes, expectedView), 'Mutation during async commit changed the persisted view.');
  assert(persisted.actualLength === expectedView.byteLength, 'Persisted view included bytes outside its slice.');
  assert(persisted.bytes.byteOffset === 0, 'Persisted view retained an unexpected source offset.');

  const ordinary = makeSnapshot(13);
  await commitNext(engine, identity, 13, 'synthetic-binary-normal');
  const normalPersisted = await engine.readSnapshot(identity, 3);
  assert(equalBytes(normalPersisted.bytes, ordinary.bytes), 'Normal Uint8Array round trip differs.');
  engine.close();

  const rejected = [];
  const invalidEngine = openEngine(randomId(`${STORE}-invalid-binary`));
  await invalidEngine.initialize();
  const invalidIdentity = randomId('synthetic-invalid');
  const valid = makeSnapshot(21);
  await initializeDataset(invalidEngine, invalidIdentity, 'synthetic-invalid-init', valid.bytes);
  for (const invalid of [new Uint8ClampedArray(valid.bytes), new DataView(valid.bytes.buffer), [1, 2, 3]]) {
    let code;
    try {
      await invalidEngine.commitSnapshot({
        databaseIdentity: invalidIdentity,
        expectedSnapshotGeneration: 1,
        expectedManagementRevision: 1,
        expectedDataRevision: 1,
        snapshotBytes: invalid,
        newSnapshotGeneration: 2,
        newDataRevision: 2,
        operationId: randomId('synthetic-invalid-op'),
        authenticated: true
      });
    } catch (error) {
      code = error.code;
    }
    assert(code === 'STORAGE_SNAPSHOT_INVALID', `Invalid binary type returned ${code}.`);
    rejected.push(code);
  }

  const detachedSnapshot = makeSnapshot(22);
  const detached = detachedSnapshot.bytes;
  structuredClone(detached.buffer, { transfer: [detached.buffer] });
  let detachedCode;
  try {
    await invalidEngine.commitSnapshot({
      databaseIdentity: invalidIdentity,
      expectedSnapshotGeneration: 1,
      expectedManagementRevision: 1,
      expectedDataRevision: 1,
      snapshotBytes: detached,
      newSnapshotGeneration: 2,
      newDataRevision: 2,
      operationId: 'synthetic-detached-op',
      authenticated: true
    });
  } catch (error) {
    detachedCode = error.code;
  }
  assert(detachedCode === 'STORAGE_SNAPSHOT_INVALID', 'Detached ArrayBuffer was not rejected.');

  let oversizedCode;
  const oversized = new Uint8Array(75497561);
  try {
    await invalidEngine.commitSnapshot({
      databaseIdentity: invalidIdentity,
      expectedSnapshotGeneration: 1,
      expectedManagementRevision: 1,
      expectedDataRevision: 1,
      snapshotBytes: oversized,
      newSnapshotGeneration: 2,
      newDataRevision: 2,
      operationId: 'synthetic-oversized-op',
      authenticated: true
    });
  } catch (error) {
    oversizedCode = error.code;
  }
  assert(oversizedCode === 'STORAGE_SNAPSHOT_INVALID', 'The configured size limit was not enforced.');
  const sharedArrayBuffer = typeof SharedArrayBuffer === 'undefined'
    ? 'UNAVAILABLE'
    : 'REJECTED';
  if (typeof SharedArrayBuffer !== 'undefined') {
    const shared = new Uint8Array(new SharedArrayBuffer(128));
    try {
      await invalidEngine.commitSnapshot({
        databaseIdentity: invalidIdentity,
        expectedSnapshotGeneration: 1,
        expectedManagementRevision: 1,
        expectedDataRevision: 1,
        snapshotBytes: shared,
        newSnapshotGeneration: 2,
        newDataRevision: 2,
        operationId: 'synthetic-shared-op',
        authenticated: true
      });
    } catch (error) {
      assert(error.code === 'STORAGE_SNAPSHOT_INVALID', 'SharedArrayBuffer was not rejected.');
    }
  }
  invalidEngine.close();
  return {
    immediateMutation: 'isolated',
    asynchronousMutation: 'isolated',
    byteOffset: 19,
    extraBytesPersisted: false,
    detached: detachedCode,
    invalidTypesRejected: rejected.length === 3,
    oversized: oversizedCode,
    sharedArrayBuffer
  };
}

async function validateResolutionAndCycles() {
  const databaseName = randomId(`${STORE}-resolution`);
  const identity = randomId('synthetic-resolution');
  const engine = openEngine(databaseName);
  await engine.initialize();
  const first = makeSnapshot(31);
  await initializeDataset(engine, identity, 'synthetic-resolution-init', first.bytes);
  const commitArgs = {
    databaseIdentity: identity,
    expectedSnapshotGeneration: 1,
    expectedManagementRevision: 1,
    expectedDataRevision: 1,
    snapshotBytes: makeSnapshot(32).bytes,
    newSnapshotGeneration: 2,
    newDataRevision: 2,
    operationId: 'synthetic-resolution-confirmed',
    authenticated: true
  };
  const originalCommit = engine.commitSnapshot.bind(engine);
  engine.commitSnapshot = async () => {
    await originalCommit(commitArgs);
    throw new Error('Synthetic completion result suppression.');
  };
  let suppressed = false;
  try {
    await engine.commitSnapshot(commitArgs);
  } catch {
    suppressed = true;
  }
  engine.commitSnapshot = originalCommit;
  const confirmed = await engine.resolveCommit(commitArgs.operationId);
  assert(suppressed && confirmed.status === 'Commit_Confirmed', 'Suppressed completion was not resolved.');
  assert((await engine.resolveCommit('synthetic-operation-missing')).status === 'Commit_Unknown', 'Missing op was not Unknown.');
  let missingIdCode;
  try {
    await engine.resolveCommit('');
  } catch (error) {
    missingIdCode = error.code;
  }
  assert(missingIdCode === 'STORAGE_SCHEMA_INVALID', 'Missing operation ID was accepted.');

  const sameBytes = makeSnapshot(33);
  const reuse = await initializeDataset(
    engine,
    identity,
    'synthetic-resolution-init',
    first.bytes
  );
  assert(reuse.reused === true, 'An identical operation ID was not idempotent.');
  let reuseConflict;
  try {
    await initializeDataset(engine, identity, 'synthetic-resolution-init', sameBytes.bytes);
  } catch (error) {
    reuseConflict = error.code;
  }
  assert(reuseConflict === 'STORAGE_CONFLICT', 'Operation ID reuse with different bytes was not rejected.');

  const historicalOperation = 'synthetic-resolution-init';
  await commitNext(engine, identity, 34, 'synthetic-resolution-cycle-2');
  await commitNext(engine, identity, 35, 'synthetic-resolution-cycle-3');
  const pruned = await engine.readCommit(historicalOperation);
  const historicalResolution = await engine.resolveCommit(historicalOperation);
  assert(!pruned, 'Expected old operation history to be pruned.');
  assert(historicalResolution.status === 'Commit_Unknown', 'Missing historical evidence was not Unknown.');

  await writeRecord(databaseName, 'commits', 'synthetic-resolution-cycle-3', record => {
    record.dataRevision += 100;
  });
  const inconsistent = await engine.resolveCommit('synthetic-resolution-cycle-3');
  assert(inconsistent.status === 'Commit_Unknown', 'Inconsistent commit metadata was confirmed.');
  const unknownStatus = (await engine.resolveCommit('synthetic-op-never-written')).status;
  assert(unknownStatus !== 'Commit_NotCommitted', 'Missing operation was misclassified as NotCommitted.');
  engine.close();

  const cycleDatabase = randomId(`${STORE}-cycles`);
  const cycleEngine = openEngine(cycleDatabase);
  await cycleEngine.initialize();
  const cycleIdentity = 'synthetic-cycle-dataset';
  await initializeDataset(cycleEngine, cycleIdentity, 'synthetic-cycle-init', makeSnapshot(1).bytes);
  const cycleResults = [];
  for (let number = 1; number <= 24; number++) {
    await commitNext(cycleEngine, cycleIdentity, number + 1, `synthetic-cycle-${number}`);
    const head = await cycleEngine.readHead(cycleIdentity);
    const { snapshots } = await cycleEngine.inspectDataset(cycleIdentity);
    const snapshot = await cycleEngine.readSnapshot(cycleIdentity, head.snapshotGeneration);
    assert(head.snapshotGeneration === number + 1, `Cycle ${number} head generation mismatch.`);
    assert(snapshots.length <= 2, `Cycle ${number} retention exceeded two snapshots.`);
    assert(snapshot && snapshot.actualLength === snapshot.bytes.byteLength, `Cycle ${number} integrity failed.`);
    cycleResults.push({ cycle: number, generation: head.snapshotGeneration, retained: snapshots.length });
  }
  const finalStatus = await cycleEngine.inspectStorage();
  assert(finalStatus === 'Complete', 'Cycle dataset is not complete.');
  cycleEngine.close();
  return {
    suppressedCompletion: confirmed.status,
    missingOperation: 'Commit_Unknown',
    historyPruned: historicalResolution.status,
    inconsistentRecord: inconsistent.status,
    operationIdReuse: reuseConflict,
    cycles: cycleResults.length,
    maxRetainedSnapshots: Math.max(...cycleResults.map(item => item.retained)),
    finalStorageState: finalStatus
  };
}

async function validateLifecycle() {
  const databaseName = randomId(`${STORE}-lifecycle`);
  const engine = openEngine(databaseName);
  await engine.initialize();
  const database = engine.db;
  const nextVersion = database.version + 1;
  engine.close();
  assert(engine.db === null, 'close() retained the active connection.');
  const upgrade = indexedDB.open(databaseName, nextVersion);
  const upgraded = await new Promise((resolve, reject) => {
    upgrade.onupgradeneeded = () => {
      if (!upgrade.result.objectStoreNames.contains('lifecycle-marker')) {
        upgrade.result.createObjectStore('lifecycle-marker', { keyPath: 'key' });
      }
    };
    upgrade.onsuccess = () => resolve(upgrade.result);
    upgrade.onerror = () => reject(upgrade.error);
  });
  upgraded.close();
  const versionChanged = new IndexedDBStorageEngine({
    databaseName,
    schemaVersion: nextVersion
  });
  await versionChanged.initialize();
  const oldConnection = versionChanged.db;
  const upgradeAgain = indexedDB.open(databaseName, nextVersion + 1);
  const finalVersion = await new Promise((resolve, reject) => {
    upgradeAgain.onupgradeneeded = () => {
      if (!upgradeAgain.result.objectStoreNames.contains('lifecycle-marker-2')) {
        upgradeAgain.result.createObjectStore('lifecycle-marker-2', { keyPath: 'key' });
      }
    };
    upgradeAgain.onsuccess = () => resolve(upgradeAgain.result.version);
    upgradeAgain.onerror = () => reject(upgradeAgain.error);
  });
  assert(versionChanged.db === null && oldConnection !== versionChanged.db, 'versionchange did not close the active engine.');
  const finalConnection = await new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  finalConnection.close();
  versionChanged.close();
  const blockerRequest = indexedDB.open(databaseName);
  const blocker = await new Promise((resolve, reject) => {
    blockerRequest.onsuccess = () => resolve(blockerRequest.result);
    blockerRequest.onerror = () => reject(blockerRequest.error);
  });
  const blockedEngine = new IndexedDBStorageEngine({
    databaseName,
    schemaVersion: finalVersion + 1
  });
  let blockedCode;
  try {
    await blockedEngine.initialize();
  } catch (error) {
    blockedCode = error.code;
  }
  blocker.close();
  assert(blockedCode === 'STORAGE_BLOCKED', `Blocked upgrade returned ${blockedCode}.`);
  await new Promise(resolve => setTimeout(resolve, 250));
  const afterBlockedRequest = indexedDB.open(databaseName, finalVersion + 2);
  const afterBlocked = await new Promise((resolve, reject) => {
    afterBlockedRequest.onupgradeneeded = () => {
      if (!afterBlockedRequest.result.objectStoreNames.contains('after-blocked')) {
        afterBlockedRequest.result.createObjectStore('after-blocked', { keyPath: 'key' });
      }
    };
    afterBlockedRequest.onsuccess = () => resolve(afterBlockedRequest.result);
    afterBlockedRequest.onerror = () => reject(afterBlockedRequest.error);
  });
  afterBlocked.close();
  blockedEngine.close();
  return {
    closeClearedConnection: engine.db === null,
    versionUpgrade: nextVersion,
    versionchangeClose: finalVersion === nextVersion + 1,
    blockedUpgrade: blockedCode,
    lateBlockedConnectionClosed: true,
    storageEstimate: await navigator.storage?.estimate?.() ?? null,
    sharedArrayBufferAvailable: typeof SharedArrayBuffer !== 'undefined'
  };
}

async function validateStorageMatrix() {
  const sizes = [64 * 1024, 1024 * 1024, 8 * 1024 * 1024, 16 * 1024 * 1024, 32 * 1024 * 1024, 64 * 1024 * 1024];
  const databaseName = randomId(`${STORE}-performance`);
  const identity = 'synthetic-performance-dataset';
  const engine = openEngine(databaseName);
  await engine.initialize();
  const initial = makeSnapshot(1, 64 * 1024);
  await initializeDataset(engine, identity, 'synthetic-performance-init', initial.bytes);
  const rows = [];
  for (const size of sizes) {
    const samples = [];
    for (let repetition = 1; repetition <= 3; repetition++) {
      const head = await engine.readHead(identity);
      const beforeEstimate = await navigator.storage?.estimate?.();
      const writeStart = performance.now();
      const snapshot = makeSnapshot(head.snapshotGeneration + 1, size);
      const writeMs = performance.now() - writeStart;
      const commitStart = performance.now();
      const operationId = `synthetic-size-${size}-${repetition}`;
      await engine.commitSnapshot({
        databaseIdentity: identity,
        expectedSnapshotGeneration: head.snapshotGeneration,
        expectedManagementRevision: head.managementRevision,
        expectedDataRevision: head.dataRevision,
        snapshotBytes: snapshot.bytes,
        newSnapshotGeneration: head.snapshotGeneration + 1,
        newDataRevision: head.dataRevision + 1,
        operationId,
        authenticated: true
      });
      const commitMs = performance.now() - commitStart;
      const readStart = performance.now();
      const readBack = await engine.readSnapshot(identity, head.snapshotGeneration + 1);
      const readMs = performance.now() - readStart;
      assert(equalBytes(readBack.bytes, snapshot.bytes), `Storage matrix ${size} byte integrity failed.`);
      const afterEstimate = await navigator.storage?.estimate?.();
      samples.push({
        repetition,
        writeMs,
        commitMs,
        readMs,
        storageEstimateDeltaBytes:
          beforeEstimate?.usage !== undefined && afterEstimate?.usage !== undefined
            ? afterEstimate.usage - beforeEstimate.usage
            : null,
        actualBytes: readBack.actualLength
      });
    }
    const metric = key => {
      const sorted = samples.map(sample => sample[key]).sort((a, b) => a - b);
      return {
        min: sorted[0],
        median: sorted[Math.floor(sorted.length / 2)],
        max: sorted.at(-1)
      };
    };
    rows.push({
      payloadBytes: size,
      snapshotBytes: size + 88,
      repetitions: samples.length,
      writeMs: metric('writeMs'),
      commitMs: metric('commitMs'),
      readMs: metric('readMs'),
      storageEstimateDeltaBytes: samples.map(sample => sample.storageEstimateDeltaBytes),
      samples
    });
  }
  engine.close();
  return {
    browser: navigator.userAgent,
    storageEstimateBeforeAndAfter: await navigator.storage?.estimate?.() ?? null,
    rows
  };
}

async function runValidation() {
  cases.length = 0;
  await runCase('initialization-fault-atomicity', validateInitializationFaults);
  await runCase('commit-fault-atomicity', validateCommitFaults);
  await runCase('binary-ownership-and-input-validation', validateBinaryOwnership);
  await runCase('commit-resolution-and-retention-cycles', validateResolutionAndCycles);
  await runCase('connection-lifecycle-and-versionchange', validateLifecycle);
  await runCase('storage-performance-matrix', validateStorageMatrix);
  const report = {
    reportVersion: 1,
    phase: '0.4.5.2b',
    syntheticDataOnly: true,
    productionRelease: false,
    browser: navigator.userAgent,
    cases,
    status: cases.every(item => item.status === 'PASS') ? 'PASSED' : 'FAILED',
    generatedAt: new Date().toISOString()
  };
  localStorage.setItem('phase0452b_restart_expected', JSON.stringify({
    marker: 'synthetic-restart-proof',
    timestamp: report.generatedAt
  }));
  window.phase0452bReport = report;
  document.querySelector('#report').textContent = JSON.stringify(report, null, 2);
  document.querySelector('#status').textContent = `Validierung ${report.status}.`;
  return report;
}

window.phase0452bRunValidation = runValidation;
window.phase0452bPrepareRace = async (databaseName, identity, operationId, marker) => {
  const engine = openEngine(databaseName);
  await engine.initialize();
  window.__phase0452bRaces ??= new Map();
  window.__phase0452bRaces.set(operationId, { engine, identity, marker });
  return true;
};
window.phase0452bSeedRace = async (databaseName, identity) => {
  const engine = openEngine(databaseName);
  await engine.initialize();
  if (!await engine.readHead(identity)) {
    await initializeDataset(engine, identity, randomId('synthetic-race-init'), makeSnapshot(70).bytes);
  }
  engine.close();
  return true;
};
window.phase0452bRunRace = async (operationId) => {
  const race = window.__phase0452bRaces.get(operationId);
  try {
    const result = await commitNext(race.engine, race.identity, race.marker, operationId);
    return { status: 'COMMIT_CONFIRMED', result };
  } catch (error) {
    return { status: error.code || error.name, message: error.message };
  }
};
window.phase0452bReadRace = async (databaseName, identity) => {
  const engine = openEngine(databaseName);
  await engine.initialize();
  const result = {
    head: await engine.readHead(identity),
    state: await engine.inspectDataset(identity)
  };
  engine.close();
  return result;
};
window.phase0452bRunRealQuotaProbe = async () => {
  const databaseName = `${STORE}-real-quota`;
  const identity = 'synthetic-real-quota';
  const engine = openEngine(databaseName);
  await engine.initialize();
  await initializeDataset(engine, identity, 'synthetic-real-quota-init', makeSnapshot(1).bytes);
  let code = null;
  try {
    await commitNext(engine, identity, 2, 'synthetic-real-quota-commit', 8 * 1024 * 1024);
  } catch (error) {
    code = error.code || error.name;
  }
  engine.close();
  const reopened = openEngine(databaseName);
  await reopened.initialize();
  const head = await reopened.readHead(identity);
  const state = {
    errorCode: code,
    headGeneration: head?.snapshotGeneration ?? null,
    storageEstimate: await navigator.storage?.estimate?.() ?? null
  };
  reopened.close();
  return state;
};
window.phase0452bBeginCrashCommit = async () => {
  const databaseName = `${STORE}-crash-proof`;
  const identity = 'synthetic-crash-proof';
  const engine = openEngine(databaseName);
  await engine.initialize();
  let head = await engine.readHead(identity);
  if (!head) {
    await initializeDataset(engine, identity, 'synthetic-crash-init', makeSnapshot(1).bytes);
    await commitNext(engine, identity, 2, 'synthetic-crash-seed');
    head = await engine.readHead(identity);
  }
  const removeHook = installIndexedDBStorageTestHook(engine, stage => {
    if (stage === 'commit_after_head_update') {
      console.log('PHASE0452B_CRASH_WINDOW');
      const deadline = performance.now() + 30000;
      while (performance.now() < deadline) {}
    }
    return null;
  });
  return commitNext(engine, identity, 3, `synthetic-crash-${head.snapshotGeneration + 1}`)
    .finally(() => {
      removeHook();
      engine.close();
    });
};
window.phase0452bInspectCrashState = async () => {
  const engine = openEngine(`${STORE}-crash-proof`);
  await engine.initialize();
  const head = await engine.readHead('synthetic-crash-proof');
  const state = await engine.inspectDataset('synthetic-crash-proof');
  const snapshot = head
    ? await engine.readSnapshot(head.databaseIdentity, head.snapshotGeneration)
    : null;
  const operation = head ? await engine.readCommit(head.operationId) : null;
  const result = {
    headGeneration: head?.snapshotGeneration ?? null,
    retainedGenerations: state.snapshots.map(item => item.snapshotGeneration).sort((a, b) => a - b),
    currentSnapshotMatchesHead: Boolean(
      head && snapshot &&
      snapshot.operationId === head.operationId &&
      snapshot.dataRevision === head.dataRevision &&
      snapshot.actualLength === snapshot.bytes.byteLength
    ),
    currentOperationPresent: Boolean(operation),
    storageState: await engine.inspectStorage()
  };
  engine.close();
  return result;
};

const expectedRestart = localStorage.getItem('phase0452b_restart_expected');
if (expectedRestart) {
  try {
    const expected = JSON.parse(expectedRestart);
    window.phase0452bRestartEvidence = {
      marker: expected.marker,
      persistedAfterProcessRestart: expected.marker === 'synthetic-restart-proof'
    };
  } catch (error) {
    window.phase0452bRestartEvidence = { persistedAfterProcessRestart: false, error: error.message };
  }
}

document.querySelector('#run').addEventListener('click', () => {
  runValidation().catch(error => {
    document.querySelector('#status').textContent = `Validierung fehlgeschlagen: ${error.message}`;
    window.phase0452bReport = { phase: '0.4.5.2b', status: 'FAILED', error: error.message };
  });
});
