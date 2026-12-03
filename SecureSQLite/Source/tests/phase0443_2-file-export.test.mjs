import assert from 'node:assert/strict';
import test, { before } from 'node:test';
import initSqlcipher from '../dist/phase0442a5/sqlcipher.mjs';
import { Phase0442a5Adapter } from '../src/phase0442a5/sqlcipher-adapter.mjs';
import { parseSnapshot } from '../src/phase0442a4/snapshot-format.mjs';
import { SnapshotFileExporter, defaultSnapshotFilename } from '../src/phase0443_2/snapshot-file-exporter.mjs';
import { BrowserDownloadAdapter } from '../src/phase0443_2/browser-download-adapter.mjs';
import { EXPORT_JOB_STATES } from '../src/phase0443_2/file-job-manager.mjs';

let module;

before(async () => {
  module = await initSqlcipher();
});

async function createSession() {
  const adapter = new Phase0442a5Adapter(module);
  const session = await adapter.createDatabase();
  await session.exec('CREATE TABLE sample(id INTEGER PRIMARY KEY, name TEXT, payload BLOB)');
  await session.exec(
    'INSERT INTO sample(name,payload) VALUES(?,?)',
    ['synthetic', new Uint8Array([1, 2, 3, 4])]
  );
  return { adapter, session };
}

function createMockDownloadAdapter() {
  let counter = 0;
  return new BrowserDownloadAdapter({
    createObjectURL: blob => `blob:phase0443_2_${++counter}`,
    revokeObjectURL: () => {},
    documentRef: {
      createElement: () => ({ click() {}, remove() {} }),
      body: { append() {}, removeChild() {} }
    },
    revokeDelayMs: 1
  });
}

test('snapshot file export creates a byte-exact blob and neutral filename', async () => {
  const { adapter, session } = await createSession();
  let objectUrl = '';
  let revoked = '';
  const downloadAdapter = new BrowserDownloadAdapter({
    createObjectURL: blob => {
      assert.ok(blob instanceof Blob);
      objectUrl = 'blob:test';
      return objectUrl;
    },
    revokeObjectURL: url => { revoked = url; },
    documentRef: {
      createElement: () => ({
        click() {},
        remove() {}
      }),
      body: { append() {}, removeChild() {} }
    },
    revokeDelayMs: 1
  });
  const exporter = new SnapshotFileExporter({ downloadAdapter });
  try {
    const prepared = await exporter.prepare(session, {
      filename: 'SecurityLibrary-Snapshot-20261126-183000.sbsnap'
    });
    assert.equal(prepared.filename, 'SecurityLibrary-Snapshot-20261126-183000.sbsnap');
    assert.equal(prepared.mimeType, 'application/vnd.securitylibrary.sbsnapshot');
    assert.equal(prepared.size, prepared.metadata.size);
    assert.equal(exporter.trigger(prepared.jobId).state, EXPORT_JOB_STATES.DOWNLOAD_TRIGGERED);
    await new Promise(resolve => setTimeout(resolve, 10));
    assert.equal(revoked, objectUrl);
    const blobBytes = new Uint8Array(await preparedJobBlob(exporter, prepared.jobId));
    const job = exporter.jobManager.get(prepared.jobId);
    assert.deepEqual(blobBytes, job.snapshot);
    assert.equal(prepared.metadata.dataRevision, 3);
    assert.equal(prepared.metadata.snapshotGeneration, 1);
    const parsed = parseSnapshot(job.snapshot, { allowPhase5: true });
    try {
      assert.equal(parsed.metadata.snapshotProfile, 'phase5');
      assert.equal(parsed.metadata.dataRevision, 3);
      assert.equal(parsed.snapshot.byteLength, prepared.size);
    } finally {
      parsed.snapshot.fill(0);
      parsed.metadata.databaseIdentity.fill(0);
      job.snapshot.fill(0);
      job.snapshot = null;
    }
  } finally {
    await session.release();
  }
  assert.equal(objectUrl, 'blob:test');
});

async function preparedJobBlob(exporter, jobId) {
  const job = exporter.jobManager.get(jobId);
  return job.download.blob.arrayBuffer();
}

test('multiple exports increment snapshot candidates but do not increase revision', async () => {
  const { adapter, session } = await createSession();
  const exporter = new SnapshotFileExporter({
    downloadAdapter: createMockDownloadAdapter()
  });
  try {
    const first = await exporter.prepare(session);
    exporter.release(first.jobId);
    const second = await exporter.prepare(session);
    assert.equal(first.metadata.dataRevision, second.metadata.dataRevision);
    assert.equal(second.metadata.snapshotGeneration, first.metadata.snapshotGeneration + 1);
    exporter.release(first.jobId);
    exporter.release(second.jobId);
  } finally {
    await session.release();
  }
});

test('concurrent export and close/release lifecycle are rejected', async () => {
  const { adapter, session } = await createSession();
  const exporter = new SnapshotFileExporter({
    downloadAdapter: createMockDownloadAdapter()
  });
  try {
    const prepared = await exporter.prepare(session);
    await assert.rejects(
      exporter.prepare(session),
      error => error.code === 'ERR_FILE_OPERATION_BUSY'
    );
    await session.close();
    assert.throws(
      () => exporter.trigger(prepared.jobId),
      error => error.code === 'ERR_EXPORT_DATABASE_STATE'
    );
    exporter.release(prepared.jobId);
  } finally {
    await session.release();
  }
});

test('export snapshot roundtrips through the existing NormalRestore function', async () => {
  const { adapter, session } = await createSession();
  const exporter = new SnapshotFileExporter({
    downloadAdapter: createMockDownloadAdapter()
  });
  let preparedSnapshot;
  let restored;
  try {
    const prepared = await exporter.prepare(session);
    const job = exporter.jobManager.get(prepared.jobId);
    preparedSnapshot = job.snapshot.slice();
    await session.close();
    restored = await adapter.restoreSnapshot(session, preparedSnapshot);
    assert.deepEqual(await restored.query('SELECT name,payload FROM sample'), [
      { name: 'synthetic', payload: new Uint8Array([1, 2, 3, 4]) }
    ]);
    exporter.release(prepared.jobId);
  } finally {
    preparedSnapshot?.fill(0);
    if (restored) await restored.release();
    else if (session.state !== 'released') await session.release();
  }
});

test('default filename is neutral and uses local browser time formatting', () => {
  assert.equal(
    defaultSnapshotFilename(new Date(2026, 10, 26, 18, 30, 4)),
    'SecurityLibrary-Snapshot-20261126-183004.sbsnap'
  );
});
