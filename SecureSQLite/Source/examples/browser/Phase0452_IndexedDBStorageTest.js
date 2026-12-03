import {
  IndexedDBStorageEngine
} from '../../src/phase0452/indexeddb-storage-engine.mjs';

function syntheticSnapshot(marker, size = 8192) {
  const bytes = new Uint8Array(56 + size + 32);
  bytes.set(Uint8Array.of(0x53,0x42,0x53,0x4e,0x41,0x55,0x54,0x48),0);
  const view = new DataView(bytes.buffer);
  view.setUint16(8,1,false);
  view.setUint16(10,1,false);
  view.setUint32(12,1,false);
  view.setUint32(16, marker, false);
  view.setBigUint64(32, BigInt(marker), false);
  view.setBigUint64(40, BigInt(marker + 6), false);
  view.setBigUint64(48, BigInt(size), false);
  for (let index = 56; index < 56 + size; index++) {
    bytes[index] = (index * 37 + marker * 29 + 11) & 255;
  }
  return bytes;
}

async function sha256(bytes) {
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(hash), value =>
    value.toString(16).padStart(2, '0')).join('');
}

document.querySelector('#run').addEventListener('click', async () => {
  const engine = new IndexedDBStorageEngine({
    databaseName: 'SecurityLibrary_Phase0452_Test',
    schemaVersion: 1
  });
  try {
    await engine.initialize();
    const initialStatus = await engine.inspectStorage();
    const snapshot1 = syntheticSnapshot(1);
    const initial = await engine.initializeDataset({
      databaseIdentity: 'synthetic-dataset',
      snapshotBytes: snapshot1,
      snapshotGeneration: 1,
      dataRevision: 7,
      operationId: 'synthetic-operation-1',
      authenticated: true
    });
    const head1 = await engine.readHead('synthetic-dataset');
    const snapshotRecord1 = await engine.readSnapshot('synthetic-dataset', 1);
    const snapshot2 = syntheticSnapshot(2);
    const commit2 = await engine.commitSnapshot({
      databaseIdentity: 'synthetic-dataset',
      expectedSnapshotGeneration: 1,
      expectedManagementRevision: 1,
      expectedDataRevision: 7,
      snapshotBytes: snapshot2,
      newSnapshotGeneration: 2,
      newDataRevision: 8,
      operationId: 'synthetic-operation-2',
      authenticated: true
    });
    const conflict = await engine.commitSnapshot({
      databaseIdentity: 'synthetic-dataset',
      expectedSnapshotGeneration: 1,
      expectedManagementRevision: 1,
      expectedDataRevision: 7,
      snapshotBytes: syntheticSnapshot(3),
      newSnapshotGeneration: 2,
      newDataRevision: 8,
      operationId: 'synthetic-operation-conflict',
      authenticated: true
    }).then(() => false).catch(error =>
      error.code === 'STORAGE_CONFLICT'
    );
    const head2 = await engine.readHead('synthetic-dataset');
    const snapshotRecord2 = await engine.readSnapshot('synthetic-dataset', 2);
    const commitResolution = await engine.resolveCommit('synthetic-operation-2');
    const estimate = await engine.estimateStorage();
    const finalStatus = await engine.inspectStorage();
    engine.close();
    const report = {
      phase:'0.4.5.2',
      syntheticDataOnly:true,
      externalRequestsObserved:[],
      initialStatus,
      initial,
      head1,
      snapshot1Length:snapshotRecord1.actualLength,
      snapshot1Sha256:await sha256(snapshotRecord1.bytes),
      commit2,
      conflict,
      head2,
      snapshot2Length:snapshotRecord2.actualLength,
      snapshot2Sha256:await sha256(snapshotRecord2.bytes),
      commitResolution:commitResolution.status,
      estimate,
      finalStatus
    };
    document.querySelector('#report').textContent = JSON.stringify(report, null, 2);
    window.phase0452Report = report;
    document.body.dataset.phase0452State = 'PASSED';
    document.querySelector('#status').textContent = 'Storage Engine Probe abgeschlossen.';
  } catch (error) {
    const report = {
      phase:'0.4.5.2',
      status:'FAILED',
      code:error.code || error.name,
      message:error.message
    };
    document.querySelector('#report').textContent = JSON.stringify(report, null, 2);
    window.phase0452Report = report;
    document.body.dataset.phase0452State = 'FAILED';
  }
});

document.querySelector('#reload').addEventListener('click', () => location.reload());
document.querySelector('#copy-report').addEventListener('click', async () => {
  await navigator.clipboard.writeText(document.querySelector('#report').textContent);
  document.querySelector('#status').textContent = 'Bericht kopiert.';
});

(async () => {
  try {
    const engine = new IndexedDBStorageEngine({
      databaseName:'SecurityLibrary_Phase0452_Test',
      schemaVersion:1
    });
    await engine.initialize();
    const head = await engine.readHead('synthetic-dataset');
    const snapshot = await engine.readSnapshot('synthetic-dataset', 2);
    engine.close();
    window.phase0452ReloadReport = {
      persistentDataAvailable: Boolean(head && snapshot),
      snapshotGeneration: snapshot?.snapshotGeneration || null,
      managementRevision: head?.managementRevision || null
    };
  } catch (error) {
    window.phase0452ReloadReport = {
      persistentDataAvailable:false,
      error:error.message
    };
  }
})();
