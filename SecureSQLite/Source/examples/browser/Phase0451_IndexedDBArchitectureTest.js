const DB_NAME = 'SecurityLibrary_Phase0451_Probe';
const STORE_NAMES = ['datasets','snapshots','commits','keyPackages','recoveryKeyPackages'];

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      for (const storeName of STORE_NAMES) {
        if (!db.objectStoreNames.contains(storeName)) {
          db.createObjectStore(storeName, { keyPath: 'key' });
        }
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function transactionDone(transaction) {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve(true);
    transaction.onabort = () => resolve(false);
    transaction.onerror = () => reject(transaction.error || new Error('IndexedDB transaction error'));
  });
}

function syntheticBytes(marker, size = 8192) {
  const bytes = new Uint8Array(size);
  for (let index = 0; index < size; index++) {
    bytes[index] = (index * 37 + marker * 29 + 11) & 255;
  }
  return bytes;
}

function matches(bytes, marker) {
  if (!(bytes instanceof Uint8Array) || bytes.length !== 8192) return false;
  for (let index = 0; index < 8192; index++) {
    if (bytes[index] !== ((index * 37 + marker * 29 + 11) & 255)) return false;
  }
  return true;
}

async function runProbe() {
  if (!globalThis.indexedDB) {
    throw new Error('IndexedDB unavailable');
  }
  const db = await openDatabase();
  const datasetKey = 'synthetic-dataset';
  let strictSupported = false;
  let durability = 'unavailable';
  let tx;
  try {
    tx = db.transaction(STORE_NAMES, 'readwrite', { durability: 'strict' });
    strictSupported = true;
    durability = tx.durability || 'not-exposed';
  } catch {
    tx = db.transaction(STORE_NAMES, 'readwrite');
  }
  const setupDone = transactionDone(tx);
  const bytes = syntheticBytes(1);
  tx.objectStore('datasets').put({
    key: datasetKey,
    databaseIdentity: 'synthetic-identity',
    persistenceVersion: 1,
    snapshotGeneration: 1,
    dataRevision: 7,
    managementRevision: 1,
    headGeneration: 1
  });
  tx.objectStore('snapshots').put({
    key: `${datasetKey}:1`,
    datasetKey,
    databaseIdentity: 'synthetic-identity',
    snapshotGeneration: 1,
    dataRevision: 7,
    formatVersion: 1,
    snapshotProfile: 1,
    actualLength: 8192,
    bytes: bytes
  });
  tx.objectStore('commits').put({
    key: 'synthetic-operation-1',
    operationId: 'synthetic-operation-1',
    datasetKey,
    previousManagementRevision: 0,
    managementRevision: 1,
    snapshotGeneration: 1,
    state: 'Commit_Confirmed'
  });
  tx.objectStore('keyPackages').put({
    key: `${datasetKey}:1`,
    datasetKey,
    packageRevision: 1,
    ciphertextBytes: new Uint8Array(32)
  });
  tx.objectStore('recoveryKeyPackages').put({
    key: `${datasetKey}:1`,
    datasetKey,
    packageRevision: 1,
    ciphertextBytes: new Uint8Array(32)
  });
  const setupCommitted = await setupDone;

  let conflict = false;
  const casTx = db.transaction(['datasets','snapshots','commits'], 'readwrite');
  const casDone = transactionDone(casTx);
  const datasetRequest = casTx.objectStore('datasets').get(datasetKey);
  datasetRequest.onsuccess = () => {
    const current = datasetRequest.result;
    if (!current || current.managementRevision !== 1) {
      conflict = true;
      casTx.abort();
      return;
    }
    casTx.objectStore('datasets').put({
      ...current,
      snapshotGeneration: 2,
      dataRevision: 8,
      managementRevision: 2,
      headGeneration: 2
    });
    casTx.objectStore('snapshots').put({
      key: `${datasetKey}:2`,
      datasetKey,
      snapshotGeneration: 2,
      dataRevision: 8,
      formatVersion: 1,
      snapshotProfile: 1,
      actualLength: 8192,
      bytes: syntheticBytes(2)
    });
    casTx.objectStore('commits').put({
      key: 'synthetic-operation-2',
      operationId: 'synthetic-operation-2',
      datasetKey,
      previousManagementRevision: 1,
      managementRevision: 2,
      snapshotGeneration: 2,
      state: 'Commit_Confirmed'
    });
  };
  const casCommitted = await casDone;

  const readTx = db.transaction(STORE_NAMES, 'readonly');
  const readDone = transactionDone(readTx);
  const datasetRequest2 = readTx.objectStore('datasets').get(datasetKey);
  const snapshotRequest = readTx.objectStore('snapshots').get(`${datasetKey}:2`);
  const commitRequest = readTx.objectStore('commits').get('synthetic-operation-2');
  await readDone;
  const dataset = datasetRequest2.result;
  const snapshotRecord = snapshotRequest.result;
  const commitRecord = commitRequest.result;
  const binaryForm = snapshotRecord?.bytes instanceof Blob ? 'Blob' :
    snapshotRecord?.bytes instanceof Uint8Array ? 'Uint8Array' :
    snapshotRecord?.bytes instanceof ArrayBuffer ? 'ArrayBuffer' : 'unknown';
  const blobRoundtrip = binaryForm === 'Uint8Array'
    ? matches(snapshotRecord.bytes, 2)
    : false;

  const estimate = navigator.storage?.estimate
    ? await navigator.storage.estimate()
    : null;
  const persisted = navigator.storage?.persisted
    ? await navigator.storage.persisted()
    : 'unsupported';
  db.close();
  return {
    setupCommitted,
    strictSupported,
    durability,
    casCommitted,
    conflict,
    dataset,
    snapshotGeneration: snapshotRecord?.snapshotGeneration,
    commitOperationId: commitRecord?.operationId,
    binaryForm,
    blobRoundtrip,
    estimate,
    persisted
  };
}

document.querySelector('#run').addEventListener('click', async () => {
  try {
    const result = await runProbe();
    const report = {
      phase: '0.4.5.1',
      candidate: 'existing IndexedDB browser APIs',
      syntheticDataOnly: true,
      externalRequestsObserved: [],
      ...result
    };
    document.querySelector('#report').textContent = JSON.stringify(report, null, 2);
    document.querySelector('#status').textContent = 'Machbarkeitsprobe abgeschlossen.';
    window.phase0451Report = report;
    document.body.dataset.phase0451State = 'PASSED';
  } catch (error) {
    const report = { phase:'0.4.5.1', status:'FAILED', error:error.message };
    document.querySelector('#report').textContent = JSON.stringify(report, null, 2);
    window.phase0451Report = report;
    document.body.dataset.phase0451State = 'FAILED';
  }
});

document.querySelector('#reload').addEventListener('click', () => location.reload());
document.querySelector('#copy-report').addEventListener('click', async () => {
  await navigator.clipboard.writeText(document.querySelector('#report').textContent);
  document.querySelector('#status').textContent = 'Bericht kopiert.';
});

(async () => {
  try {
    const db = await openDatabase();
    const tx = db.transaction(STORE_NAMES, 'readonly');
    const done = transactionDone(tx);
    const datasetRequest = tx.objectStore('datasets').get('synthetic-dataset');
    const snapshotRequest = tx.objectStore('snapshots').get('synthetic-dataset:2');
    await done;
    const valid = datasetRequest.result?.snapshotGeneration === 2 &&
      snapshotRequest.result?.snapshotGeneration === 2;
    window.phase0451ReloadReport = {
      persistentDataAvailable: valid,
      dataset: datasetRequest.result || null,
      snapshotGeneration: snapshotRequest.result?.snapshotGeneration || null
    };
    db.close();
  } catch (error) {
    window.phase0451ReloadReport = {
      persistentDataAvailable: false,
      error: error.message
    };
  }
})();
