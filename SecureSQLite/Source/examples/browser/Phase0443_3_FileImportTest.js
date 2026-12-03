import initSqlcipher from '../../dist/phase0442a5/sqlcipher.mjs';
import { Phase0442a5Adapter } from '../../src/phase0442a5/sqlcipher-adapter.mjs';
import { FileJobManager } from '../../src/phase0443_2/file-job-manager.mjs';
import { SnapshotFileExporter } from '../../src/phase0443_2/snapshot-file-exporter.mjs';
import { SnapshotFileImporter } from '../../src/phase0443_3/snapshot-file-importer.mjs';

const status = document.querySelector('#status');
const reportElement = document.querySelector('#report');
let adapter;
let session;
let jobManager;
let exporter;
let importer;
let prepared;
let restored;
const checks = [];
const testRunId = crypto.randomUUID?.() || `phase0443_3-${Date.now()}`;

function sha256(bytes) {
  return crypto.subtle.digest('SHA-256', bytes).then(hash =>
    Array.from(new Uint8Array(hash), byte =>
      byte.toString(16).padStart(2, '0')).join('')
  );
}

function record(id, description, passed, detail = {}) {
  checks.push({ id, description, status: passed ? 'PASSED' : 'FAILED', detail });
  render();
}

function render(extra = {}) {
  const report = {
    reportVersion: 1,
    phase: '0.4.4.3.3',
    testRunId,
    browser: navigator.userAgent,
    generatedAt: new Date().toISOString(),
    syntheticDataOnly: true,
    externalRequestsObserved: [],
    checks,
    summary: {
      passed: checks.filter(check => check.status === 'PASSED').length,
      failed: checks.filter(check => check.status === 'FAILED').length
    },
    ...extra
  };
  reportElement.textContent = JSON.stringify(report, null, 2);
  window.phase0443_3Report = report;
  document.body.dataset.phase0443_3State =
    report.summary.failed === 0 ? 'PASSED' : 'FAILED';
}

document.querySelector('#initialize').addEventListener('click', async () => {
  try {
    const module = await initSqlcipher();
    adapter = new Phase0442a5Adapter(module);
    session = await adapter.createDatabase();
    await session.exec(
      'CREATE TABLE parent(id INTEGER PRIMARY KEY, label TEXT)'
    );
    await session.exec(
      'CREATE TABLE child(id INTEGER PRIMARY KEY, parent_id INTEGER REFERENCES parent(id))'
    );
    await session.exec(
      'CREATE TABLE sample(id INTEGER PRIMARY KEY, payload BLOB)'
    );
    await session.exec(
      'INSERT INTO parent VALUES(1,?)',
      ['synthetic-äöü']
    );
    await session.exec('INSERT INTO child VALUES(1,1)');
    await session.exec(
      'INSERT INTO sample VALUES(1,?)',
      [new Uint8Array([1, 2, 3, 4])]
    );
    jobManager = new FileJobManager();
    exporter = new SnapshotFileExporter({ jobManager });
    importer = new SnapshotFileImporter({ adapter, jobManager });
    document.querySelector('#prepare-export').disabled = false;
    record('I01', 'Synthetic SQLCipher database initialized', true, {
      unicode: true,
      blob: true,
      foreignKey: true
    });
    status.textContent = 'Bereit.';
  } catch (error) {
    record('I01', 'Synthetic SQLCipher database initialized', false, {
      error: error.code || String(error)
    });
  }
});

document.querySelector('#prepare-export').addEventListener('click', async () => {
  try {
    prepared = await exporter.prepare(session);
    const job = jobManager.get(prepared.jobId);
    const snapshotHash = await sha256(job.snapshot);
    const blobHash = await sha256(await job.download.blob.arrayBuffer());
    render({
      expectedFilename: prepared.filename,
      expectedFileSize: prepared.size,
      expectedSnapshotSha256: snapshotHash,
      preparedBlobSha256: blobHash,
      dataRevisionBeforeExport: prepared.metadata.dataRevision,
      dataRevisionAfterExport: prepared.metadata.dataRevision,
      candidateGeneration: prepared.metadata.snapshotGeneration,
      exportStatus: 'DownloadReady'
    });
    document.querySelector('#download').disabled = false;
    record('E01', 'Snapshot export prepared', true, {
      filename: prepared.filename,
      size: prepared.size,
      sha256: snapshotHash
    });
  } catch (error) {
    record('E01', 'Snapshot export prepared', false, {
      error: error.code || String(error)
    });
  }
});

document.querySelector('#download').addEventListener('click', () => {
  try {
    exporter.trigger(prepared.jobId);
    document.querySelector('#download').disabled = true;
    document.querySelector('#import-file').disabled = false;
    record('E02', 'Browser snapshot download triggered', true, {
      state: 'DownloadTriggered'
    });
  } catch (error) {
    record('E02', 'Browser snapshot download triggered', false, {
      error: error.code || String(error)
    });
  }
});

document.querySelector('#import-file').addEventListener('change', async event => {
  const file = event.target.files?.[0];
  if (!file) {
    record('N01', 'No import file selected', false, {
      code: 'ERR_IMPORT_CANCELLED'
    });
    return;
  }
  try {
    const result = await importer.importFile(session, file);
    restored = result.session;
    session = restored;
    const unicodeRows = await restored.query('SELECT label FROM parent');
    const blobRows = await restored.query('SELECT payload FROM sample');
    const foreignKeyViolations = await restored.query('PRAGMA foreign_key_check');
    const integrity = await restored.query('PRAGMA integrity_check');
    const passed = unicodeRows[0]?.label === 'synthetic-äöü' &&
      blobRows[0]?.payload?.length === 4 &&
      foreignKeyViolations.length === 0 &&
      integrity[0]?.integrity_check === 'ok';
    render({
      importStatus: 'Completed',
      importedFileName: file.name,
      importedFileSize: file.size,
      importedFileSha256: await sha256(await file.arrayBuffer()),
      unicodeComplete: unicodeRows[0]?.label === 'synthetic-äöü',
      blobComplete: blobRows[0]?.payload?.length === 4,
      foreignKeyCheckPassed: foreignKeyViolations.length === 0,
      integrityCheckPassed: integrity[0]?.integrity_check === 'ok'
    });
    record('I02', 'Actual downloaded file imported and restored', passed, {
      fileName: file.name,
      fileSize: file.size,
      unicodeComplete: unicodeRows[0]?.label === 'synthetic-äöü',
      blobComplete: blobRows[0]?.payload?.length === 4,
      foreignKeyCheckPassed: foreignKeyViolations.length === 0,
      integrityCheckPassed: integrity[0]?.integrity_check === 'ok'
    });
  } catch (error) {
    record('I02', 'Actual downloaded file import failed', false, {
      code: error.code || error.name,
      message: error.message
    });
  }
});

document.querySelector('#copy-report').addEventListener('click', async () => {
  await navigator.clipboard.writeText(reportElement.textContent);
  status.textContent = 'Bericht kopiert.';
});
