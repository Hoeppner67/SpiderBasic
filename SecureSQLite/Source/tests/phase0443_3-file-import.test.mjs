import assert from 'node:assert/strict';
import test, { before } from 'node:test';
import initSqlcipher from '../dist/phase0442a5/sqlcipher.mjs';
import { Phase0442a5Adapter } from '../src/phase0442a5/sqlcipher-adapter.mjs';
import { SnapshotFileExporter } from '../src/phase0443_2/snapshot-file-exporter.mjs';
import { BrowserDownloadAdapter } from '../src/phase0443_2/browser-download-adapter.mjs';
import { FileJobManager } from '../src/phase0443_2/file-job-manager.mjs';
import { SnapshotFileImporter } from '../src/phase0443_3/snapshot-file-importer.mjs';
import { SNAPSHOT_EXPORT_LIFECYCLE } from '../src/phase0442a4/snapshot-format.mjs';

let module;

before(async () => {
  module = await initSqlcipher();
});

function mockDownloadAdapter() {
  return new BrowserDownloadAdapter({
    createObjectURL: () => 'blob:phase0443_3-test',
    revokeObjectURL: () => {},
    documentRef: {
      createElement: () => ({ click() {}, remove() {} }),
      body: { append() {}, removeChild() {} }
    },
    revokeDelayMs: 1
  });
}

async function createSession() {
  const adapter = new Phase0442a5Adapter(module);
  const session = await adapter.createDatabase();
  await session.exec('CREATE TABLE parent(id INTEGER PRIMARY KEY, label TEXT)');
  await session.exec(
    'CREATE TABLE child(id INTEGER PRIMARY KEY, parent_id INTEGER REFERENCES parent(id))'
  );
  await session.exec('CREATE TABLE sample(id INTEGER PRIMARY KEY, payload BLOB)');
  await session.exec('INSERT INTO parent VALUES(1,?)', ['synthetic-äöü']);
  await session.exec('INSERT INTO child VALUES(1,1)');
  await session.exec('INSERT INTO sample VALUES(1,?)', [new Uint8Array([1, 2, 3, 4])]);
  return { adapter, session };
}

test('valid local snapshot file imports through NormalRestore', async () => {
  const { adapter, session } = await createSession();
  const jobs = new FileJobManager();
  const exporter = new SnapshotFileExporter({
    jobManager: jobs,
    downloadAdapter: mockDownloadAdapter()
  });
  const importer = new SnapshotFileImporter({ adapter, jobManager: jobs });
  let restored;
  try {
    const prepared = await exporter.prepare(session);
    const exportJob = jobs.get(prepared.jobId);
    const snapshotCopy = exportJob.snapshot.slice();
    exporter.release(prepared.jobId);
    const file = new Blob([snapshotCopy], {
      type: 'application/vnd.securitylibrary.sbsnapshot'
    });
    const result = await importer.importFile(session, file);
    restored = result.session;
    assert.equal(result.metadata.snapshotProfile, 'phase5');
    assert.deepEqual(await restored.query('SELECT label FROM parent'), [
      { label: 'synthetic-äöü' }
    ]);
    assert.equal((await restored.query('PRAGMA foreign_key_check')).length, 0);
    assert.equal((await restored.query('PRAGMA integrity_check'))[0].integrity_check, 'ok');
    snapshotCopy.fill(0);
  } finally {
    if (restored) await restored.release();
  }
});

test('wrong HMAC rejects without replacing the original database', async () => {
  const { adapter, session } = await createSession();
  const jobs = new FileJobManager();
  const exporter = new SnapshotFileExporter({
    jobManager: jobs,
    downloadAdapter: mockDownloadAdapter()
  });
  const importer = new SnapshotFileImporter({ adapter, jobManager: jobs });
  try {
    const prepared = await exporter.prepare(session);
    const snapshot = jobs.get(prepared.jobId).snapshot.slice();
    exporter.release(prepared.jobId);
    snapshot[snapshot.length - 1] ^= 0xff;
    await assert.rejects(
      importer.importFile(session, new Blob([snapshot], {
        type: 'application/octet-stream'
      })),
      error => error.code === 'ERR_SNAPSHOT_AUTH'
    );
    assert.equal(session[SNAPSHOT_EXPORT_LIFECYCLE]().state, 'open');
    assert.deepEqual(await session.query('SELECT label FROM parent'), [
      { label: 'synthetic-äöü' }
    ]);
    snapshot.fill(0);
  } finally {
    await session.release();
  }
});

test('size and header reject before restore', async () => {
  const { adapter, session } = await createSession();
  const jobs = new FileJobManager();
  const importer = new SnapshotFileImporter({ adapter, jobManager: jobs });
  try {
    await assert.rejects(
      importer.importFile(session, new Blob([], { type: 'application/octet-stream' })),
      error => error.code === 'ERR_IMPORT_TOO_SMALL'
    );

    const invalidHeader = new Uint8Array(56 + 16 + 32);
    invalidHeader.set(Uint8Array.of(0, 0, 0, 0, 0, 0, 0, 0), 0);
    await assert.rejects(
      importer.importFile(session, new Blob([invalidHeader], {
        type: ''
      })),
      error => error.code === 'ERR_SNAPSHOT_FORMAT'
    );
    assert.equal(session[SNAPSHOT_EXPORT_LIFECYCLE]().state, 'open');
  } finally {
    await session.release();
  }
});

test('export and import share one controlled file-operation lock', async () => {
  const { adapter, session } = await createSession();
  const jobs = new FileJobManager();
  const exporter = new SnapshotFileExporter({
    jobManager: jobs,
    downloadAdapter: mockDownloadAdapter()
  });
  const importer = new SnapshotFileImporter({ adapter, jobManager: jobs });
  try {
    const prepared = await exporter.prepare(session);
    await assert.rejects(
      importer.importFile(session, new Blob([new Uint8Array(104)], {
        type: 'application/octet-stream'
      })),
      error => error.code === 'ERR_FILE_OPERATION_BUSY'
    );
    exporter.release(prepared.jobId);
  } finally {
    await session.release();
  }
});

test('truncated and appended files are rejected', async () => {
  const { adapter, session } = await createSession();
  const jobs = new FileJobManager();
  const exporter = new SnapshotFileExporter({
    jobManager: jobs,
    downloadAdapter: mockDownloadAdapter()
  });
  const importer = new SnapshotFileImporter({ adapter, jobManager: jobs });
  try {
    const prepared = await exporter.prepare(session);
    const snapshot = jobs.get(prepared.jobId).snapshot.slice();
    exporter.release(prepared.jobId);
    await assert.rejects(
      importer.importFile(session, new Blob([snapshot.subarray(0, snapshot.length - 1)], {
        type: 'application/vnd.securitylibrary.sbsnapshot'
      })),
      error => error.code === 'ERR_IMPORT_TOO_SMALL' ||
        error.code === 'ERR_SNAPSHOT_FORMAT'
    );
    await assert.rejects(
      importer.importFile(session, new Blob([snapshot, new Uint8Array([1])], {
        type: 'application/vnd.securitylibrary.sbsnapshot'
      })),
      error => error.code === 'ERR_SNAPSHOT_FORMAT'
    );
    snapshot.fill(0);
  } finally {
    await session.release();
  }
});
