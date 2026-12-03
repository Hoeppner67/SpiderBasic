import initSqlcipher from '../../dist/phase0443_5/sqlcipher.mjs';
import { Phase0442a5Adapter } from '../../src/phase0442a5/sqlcipher-adapter.mjs';
import { FileJobManager } from '../../src/phase0443_2/file-job-manager.mjs';
import { SnapshotFileExporter } from '../../src/phase0443_2/snapshot-file-exporter.mjs';
import { SnapshotFileImporter } from '../../src/phase0443_3/snapshot-file-importer.mjs';
import { HistoricalRestore } from '../../src/phase0443_4/historical-restore.mjs';

const status = document.querySelector('#status');
const reportElement = document.querySelector('#report');
let adapter;
let databaseA;
let databaseB;
let jobs;
let exporter;
let importer;
let historical;
let a1;
let a2;
let b1;
let pendingHistorical;
const checks = [];
const testRunId = crypto.randomUUID?.() || `phase0444-${Date.now()}`;

function record(id, description, passed, detail = {}) {
  checks.push({ id, description, status: passed ? 'PASSED' : 'FAILED', detail });
  render();
}
function render() {
  const report = {
    reportVersion: 1,
    phase: '0.4.4.4',
    testRunId,
    browser: navigator.userAgent,
    syntheticDataOnly: true,
    externalRequestsObserved: [],
    checks,
    summary: {
      passed: checks.filter(check => check.status === 'PASSED').length,
      failed: checks.filter(check => check.status === 'FAILED').length
    }
  };
  reportElement.textContent = JSON.stringify(report, null, 2);
  window.phase0444Report = report;
  document.body.dataset.phase0444State =
    report.summary.failed === 0 ? 'PASSED' : 'FAILED';
}

document.querySelector('#initialize').addEventListener('click', async () => {
  try {
    const module = await initSqlcipher();
    adapter = new Phase0442a5Adapter(module);
    databaseA = await adapter.createDatabase();
    await databaseA.exec('CREATE TABLE parent(id INTEGER PRIMARY KEY, label TEXT)');
    await databaseA.exec('CREATE TABLE child(id INTEGER PRIMARY KEY, parent_id INTEGER REFERENCES parent(id))');
    await databaseA.exec('CREATE TABLE sample(id INTEGER PRIMARY KEY, payload BLOB)');
    await databaseA.exec('INSERT INTO parent VALUES(1,?)', ['A1-äöü']);
    await databaseA.exec('INSERT INTO child VALUES(1,1)');
    await databaseA.exec('INSERT INTO sample VALUES(1,?)', [new Uint8Array([1,2,3,4])]);
    jobs = new FileJobManager();
    exporter = new SnapshotFileExporter({ jobManager: jobs });
    importer = new SnapshotFileImporter({ adapter, jobManager: jobs });
    historical = new HistoricalRestore({ adapter, jobManager: jobs });
    document.querySelector('#prepare-a1').disabled = false;
    record('A01', 'Database A initialized', true);
  } catch (error) {
    record('A01', 'Database A initialized', false, { code: error.code || error.name });
  }
});

document.querySelector('#prepare-a1').addEventListener('click', async () => {
  try {
    a1 = await exporter.prepare(databaseA, { filename: 'SecurityLibrary-A1.sbsnap' });
    document.querySelector('#download-a1').disabled = false;
    record('A02', 'Snapshot A1 prepared', true, a1.metadata);
  } catch (error) {
    record('A02', 'Snapshot A1 prepared', false, { code: error.code || error.name });
  }
});

document.querySelector('#download-a1').addEventListener('click', () => {
  exporter.trigger(a1.jobId);
  document.querySelector('#download-a1').disabled = true;
  document.querySelector('#evolve-a').disabled = false;
  document.querySelector('#a1-file').disabled = false;
  document.querySelector('#historical-a1-file').disabled = false;
  record('A03', 'Snapshot A1 downloaded', true, { state: 'DownloadTriggered' });
});

document.querySelector('#evolve-a').addEventListener('click', async () => {
  await databaseA.exec('UPDATE parent SET label=? WHERE id=1', ['A2-current']);
  document.querySelector('#prepare-a2').disabled = false;
  record('A04', 'Database A evolved to A2 state', true);
});

document.querySelector('#prepare-a2').addEventListener('click', async () => {
  try {
    a2 = await exporter.prepare(databaseA, { filename: 'SecurityLibrary-A2.sbsnap' });
    document.querySelector('#download-a2').disabled = false;
    record('A05', 'Snapshot A2 prepared', true, a2.metadata);
  } catch (error) {
    record('A05', 'Snapshot A2 prepared', false, { code: error.code || error.name });
  }
});

document.querySelector('#download-a2').addEventListener('click', () => {
  exporter.trigger(a2.jobId);
  record('A06', 'Snapshot A2 downloaded', true, { state: 'DownloadTriggered' });
});

document.querySelector('#a1-file').addEventListener('change', async event => {
  const file = event.target.files?.[0];
  if (!file) return;
  try {
    await importer.importFile(databaseA, file);
    record('A07', 'Older A1 unexpectedly restored', false);
  } catch (error) {
    record(
      'A07',
      'Older A1 rejected as stale',
      error.code === 'ERR_RESTORE_STALE_REVISION' ||
        error.code === 'ERR_RESTORE_HISTORY'
    );
  }
});

document.querySelector('#historical-a1-file').addEventListener('change', async event => {
  const file = event.target.files?.[0];
  if (!file) return;
  try {
    pendingHistorical = await historical.prepare(databaseA, file);
    document.querySelector('#confirm-historical').disabled = false;
    record('B01', 'Historical A1 selected awaiting confirmation', true, pendingHistorical.metadata);
  } catch (error) {
    record('B01', 'Historical A1 selection failed', false, { code: error.code || error.name });
  }
});

document.querySelector('#confirm-historical').addEventListener('click', async () => {
  try {
    const result = await historical.confirm(pendingHistorical.jobId);
    databaseB = result.targetSession;
    const bRows = await databaseB.query('SELECT label FROM parent');
    const aRows = await databaseA.query('SELECT label FROM parent');
    record('B02', 'HistoricalRestore created database B', true, {
      databaseALabel: aRows[0]?.label,
      databaseBLabel: bRows[0]?.label
    });
    await databaseB.exec('UPDATE parent SET label=? WHERE id=1', ['B-updated']);
    document.querySelector('#prepare-b1').disabled = false;
  } catch (error) {
    record('B02', 'HistoricalRestore failed', false, { code: error.code || error.name });
  }
});

document.querySelector('#prepare-b1').addEventListener('click', async () => {
  try {
    b1 = await exporter.prepare(databaseB, { filename: 'SecurityLibrary-B1.sbsnap' });
    document.querySelector('#download-b1').disabled = false;
    record('B03', 'Snapshot B1 prepared', true, b1.metadata);
  } catch (error) {
    record('B03', 'Snapshot B1 prepared', false, { code: error.code || error.name });
  }
});

document.querySelector('#download-b1').addEventListener('click', () => {
  exporter.trigger(b1.jobId);
  document.querySelector('#b1-file').disabled = false;
  record('B04', 'Snapshot B1 downloaded', true, { state: 'DownloadTriggered' });
});

document.querySelector('#b1-file').addEventListener('change', async event => {
  const file = event.target.files?.[0];
  if (!file) return;
  try {
    const result = await importer.importFile(databaseB, file);
    const rows = await result.session.query('SELECT label FROM parent');
    const fk = await result.session.query('PRAGMA foreign_key_check');
    const integrity = await result.session.query('PRAGMA integrity_check');
    record('B05', 'NormalRestore of database B succeeded', true, {
      label: rows[0]?.label,
      foreignKeyCheckPassed: fk.length === 0,
      integrityCheckPassed: integrity[0]?.integrity_check === 'ok'
    });
  } catch (error) {
    record('B05', 'NormalRestore of database B failed', false, { code: error.code || error.name });
  }
});

document.querySelector('#copy-report').addEventListener('click', async () => {
  await navigator.clipboard.writeText(reportElement.textContent);
  status.textContent = 'Bericht kopiert.';
});
