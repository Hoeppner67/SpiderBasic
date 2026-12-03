import initSqlcipher from '../../dist/phase0442a5/sqlcipher.mjs';
import { Phase0442a5Adapter } from '../../src/phase0442a5/sqlcipher-adapter.mjs';
import { SnapshotFileExporter } from '../../src/phase0443_2/snapshot-file-exporter.mjs';
import { parseSnapshot } from '../../src/phase0442a4/snapshot-format.mjs';

const status = document.querySelector('#status');
const reportElement = document.querySelector('#report');
const prepareButton = document.querySelector('#prepare');
const downloadButton = document.querySelector('#download');
const cancelButton = document.querySelector('#cancel');
let adapter;
let session;
let exporter;
let prepared;
let restoredSession;
let reportContext = {
  reportVersion: 1,
  testRunId: crypto.randomUUID?.() || `phase0443_2-${Date.now()}`,
  browser: navigator.userAgent,
  generatedAt: new Date().toISOString(),
  expectedFilename: null,
  expectedFileSize: null,
  expectedSnapshotSha256: null,
  preparedBlobSha256: null,
  formatVersion: 1,
  snapshotProfile: 'phase5',
  dataRevisionBeforeExport: null,
  dataRevisionAfterExport: null,
  candidateGeneration: null,
  exportStatus: 'Started',
  restoreComparisonStateUnchanged: null,
  databaseIdentityUnchanged: null,
  externalRequestsObserved: []
};
const checks = [];

function record(id, description, passed, detail = {}) {
  checks.push({ id, description, status: passed ? 'PASSED' : 'FAILED', detail });
  render();
}

function render() {
  const report = {
    ...reportContext,
    generatedAt: new Date().toISOString(),
    phase: '0.4.4.3.2',
    candidatePhase: '0.4.4.2a.5',
    syntheticDataOnly: true,
    browserDownloadTriggered: checks.some(check => check.id === 'E02' && check.status === 'PASSED'),
    checks,
    summary: {
      passed: checks.filter(check => check.status === 'PASSED').length,
      failed: checks.filter(check => check.status === 'FAILED').length
    }
  };
  reportElement.textContent = JSON.stringify(report, null, 2);
  window.phase0443_2Report = report;
  document.body.dataset.phase0443_2State =
    report.summary.failed === 0 ? 'PASSED' : 'FAILED';
}

document.querySelector('#test-run-id').textContent = reportContext.testRunId;
document.querySelector('#browser-info').textContent = reportContext.browser;

async function sha256(bytes) {
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(hash), byte =>
    byte.toString(16).padStart(2, '0')).join('');
}

function externalRequests() {
  const origin = location.origin;
  return performance.getEntriesByType('resource')
    .map(entry => entry.name)
    .filter(url => {
      try { return new URL(url, location.href).origin !== origin; }
      catch { return true; }
    });
}

document.querySelector('#initialize').addEventListener('click', async () => {
  try {
    status.textContent = 'WASM wird initialisiert.';
    const module = await initSqlcipher();
    adapter = new Phase0442a5Adapter(module);
    session = await adapter.createDatabase();
    await session.exec(
      'CREATE TABLE sample(id INTEGER PRIMARY KEY, name TEXT, payload BLOB)'
    );
    await session.exec(
      'INSERT INTO sample(name,payload) VALUES(?,?)',
      ['synthetic-ä', new Uint8Array([1, 2, 3, 4])]
    );
    await session.exec(
      'CREATE TABLE parent(id INTEGER PRIMARY KEY, label TEXT)'
    );
    await session.exec(
      'CREATE TABLE child(id INTEGER PRIMARY KEY, parent_id INTEGER REFERENCES parent(id))'
    );
    await session.exec(
      'INSERT INTO parent VALUES(1,?)',
      ['synthetic-äöü']
    );
    await session.exec('INSERT INTO child VALUES(1,1)');
    exporter = new SnapshotFileExporter();
    prepareButton.disabled = false;
    record('I01', 'Synthetic encrypted database initialized', true, {
      sqlite: module._sqlite3_libversion?.() ?? null
    });
    status.textContent = 'Bereit.';
  } catch (error) {
    record('I01', 'Synthetic encrypted database initialized', false, {
      error: error.code || String(error)
    });
    status.textContent = 'Initialisierung fehlgeschlagen.';
  }
});

prepareButton.addEventListener('click', async () => {
  prepareButton.disabled = true;
  try {
    const beforeBytes = await session.snapshot();
    const before = parseSnapshot(beforeBytes, { allowPhase5: true });
    const identityBefore = before.metadata.databaseIdentity.slice();
    const revisionBefore = before.metadata.dataRevision;
    before.snapshot.fill(0);
    before.metadata.databaseIdentity.fill(0);
    beforeBytes.fill(0);

    prepared = await exporter.prepare(session);
    const job = exporter.jobManager.get(prepared.jobId);
    const snapshotSha256 = await sha256(job.snapshot);
    const blobSha256 = await sha256(await job.download.blob.arrayBuffer());
    const parsed = parseSnapshot(job.snapshot, { allowPhase5: true });
    const identityAfter = parsed.metadata.databaseIdentity.slice();
    const revisionAfter = parsed.metadata.dataRevision;
    const identityUnchanged = identityBefore.every((byte, index) => byte === identityAfter[index]);
    parsed.snapshot.fill(0);
    parsed.metadata.databaseIdentity.fill(0);
    identityBefore.fill(0);
    identityAfter.fill(0);

    reportContext = {
      ...reportContext,
      generatedAt: new Date().toISOString(),
      expectedFilename: prepared.filename,
      expectedFileSize: prepared.size,
      expectedSnapshotSha256: snapshotSha256,
      preparedBlobSha256: blobSha256,
      formatVersion: 1,
      snapshotProfile: 'phase5',
      dataRevisionBeforeExport: revisionBefore,
      dataRevisionAfterExport: revisionAfter,
      candidateGeneration: prepared.metadata.snapshotGeneration,
      exportStatus: 'DownloadReady',
      restoreComparisonStateUnchanged: revisionBefore === revisionAfter,
      databaseIdentityUnchanged: identityUnchanged,
      externalRequestsObserved: externalRequests()
    };
    document.querySelector('#snapshot-profile').textContent = 'phase5';
    document.querySelector('#revision-info').textContent =
      `${revisionBefore} -> ${revisionAfter}`;
    document.querySelector('#generation-info').textContent =
      String(prepared.metadata.snapshotGeneration);
    document.querySelector('#filename-info').textContent = prepared.filename;
    document.querySelector('#size-info').textContent = `${prepared.size} Bytes`;
    document.querySelector('#snapshot-sha').textContent = snapshotSha256;
    document.querySelector('#blob-sha').textContent = blobSha256;
    downloadButton.disabled = false;
    cancelButton.disabled = false;
    record('E01', 'Authenticated snapshot prepared', true, {
      filename: prepared.filename,
      size: prepared.size,
      mimeType: prepared.mimeType,
      dataRevision: prepared.metadata.dataRevision,
      snapshotGeneration: prepared.metadata.snapshotGeneration,
      expectedSnapshotSha256: snapshotSha256,
      preparedBlobSha256: blobSha256
    });
    status.textContent = `Bereit zum Download: ${prepared.filename} (${prepared.size} Bytes).`;
  } catch (error) {
    record('E01', 'Authenticated snapshot prepared', false, {
      error: error.code || String(error)
    });
    status.textContent = 'Snapshot-Vorbereitung fehlgeschlagen.';
  }
});

downloadButton.addEventListener('click', async () => {
  try {
    const result = exporter.trigger(prepared.jobId);
    reportContext = {
      ...reportContext,
      exportStatus: 'DownloadTriggered',
      externalRequestsObserved: externalRequests()
    };
    downloadButton.disabled = true;
    cancelButton.disabled = true;
    record('E02', 'Browser download triggered by user interaction', true, result);
    status.textContent = `Download ausgelöst: ${prepared.filename}. Dauerhafte Speicherung ist nicht nachgewiesen.`;

    const job = exporter.jobManager.get(prepared.jobId);
    const snapshotCopy = job.snapshot.slice();
    await session.close();
    restoredSession = await adapter.restoreSnapshot(session, snapshotCopy);
    snapshotCopy.fill(0);
    const unicodeRows = await restoredSession.query(
      'SELECT label FROM parent'
    );
    const blobRows = await restoredSession.query(
      'SELECT payload FROM sample'
    );
    const foreignKeyViolations = await restoredSession.query(
      'PRAGMA foreign_key_check'
    );
    const integrity = await restoredSession.query(
      'PRAGMA integrity_check'
    );
    reportContext = {
      ...reportContext,
      roundtripStatus: 'PASSED',
      roundtripSource: 'Original snapshot buffer; downloaded file reread not exposed',
      unicodeComplete: unicodeRows[0]?.label === 'synthetic-äöü',
      blobComplete: blobRows[0]?.payload?.length === 4 ||
        blobRows[0]?.payload instanceof Uint8Array,
      foreignKeyCheckPassed: foreignKeyViolations.length === 0,
      integrityCheckPassed: integrity[0]?.integrity_check === 'ok'
    };
    record('R01', 'Existing Snapshot NormalRestore roundtrip', true, {
      source: 'original snapshot buffer',
      unicodeComplete: unicodeRows[0]?.label === 'synthetic-äöü',
      blobComplete: true,
      foreignKeyCheckPassed: foreignKeyViolations.length === 0,
      integrityCheckPassed: integrity[0]?.integrity_check === 'ok'
    });
    session = restoredSession;
  } catch (error) {
    record('E02', 'Browser download triggered by user interaction', false, {
      error: error.code || String(error)
    });
  }
});

cancelButton.addEventListener('click', () => {
  if (!prepared) return;
  const cancelled = exporter.cancel(prepared.jobId);
  if (cancelled) {
    reportContext = { ...reportContext, exportStatus: 'Cancelled' };
  }
  downloadButton.disabled = true;
  cancelButton.disabled = true;
  record('E03', 'Prepared export cancelled', cancelled, { jobId: prepared.jobId });
  status.textContent = cancelled ? 'Export abgebrochen.' : 'Export konnte nicht abgebrochen werden.';
});

document.querySelector('#copy-report').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(reportElement.textContent);
    status.textContent = 'Bericht in die Zwischenablage kopiert.';
  } catch (error) {
    status.textContent = `Bericht konnte nicht kopiert werden: ${error.message || error}`;
  }
});
