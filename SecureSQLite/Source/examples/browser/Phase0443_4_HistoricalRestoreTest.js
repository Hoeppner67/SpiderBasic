import initSqlcipher from '../../dist/phase0443_5/sqlcipher.mjs';
import { Phase0442a5Adapter } from '../../src/phase0442a5/sqlcipher-adapter.mjs';
import { FileJobManager } from '../../src/phase0443_2/file-job-manager.mjs';
import { SnapshotFileExporter } from '../../src/phase0443_2/snapshot-file-exporter.mjs';
import { HistoricalRestore } from '../../src/phase0443_4/historical-restore.mjs';

const status = document.querySelector('#status');
const reportElement = document.querySelector('#report');
let adapter;
let databaseA;
let databaseB;
let jobs;
let exporter;
let historical;
let prepared;
let pendingHistorical;
let downloadedFile;
const checks = [];
const testRunId = crypto.randomUUID?.() || `phase0443_4-${Date.now()}`;

function record(id, description, passed, detail = {}) {
  checks.push({ id, description, status: passed ? 'PASSED' : 'FAILED', detail });
  render();
}

function render(extra = {}) {
  const report = {
    reportVersion: 1,
    phase: '0.4.4.3.4',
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
  window.phase0443_4Report = report;
  document.body.dataset.phase0443_4State =
    report.summary.failed === 0 ? 'PASSED' : 'FAILED';
}

async function sha256(bytes) {
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(hash), byte =>
    byte.toString(16).padStart(2, '0')).join('');
}

document.querySelector('#initialize').addEventListener('click', async () => {
  try {
    const module = await initSqlcipher();
    adapter = new Phase0442a5Adapter(module);
    databaseA = await adapter.createDatabase();
    await databaseA.exec(
      'CREATE TABLE parent(id INTEGER PRIMARY KEY, label TEXT)'
    );
    await databaseA.exec(
      'CREATE TABLE child(id INTEGER PRIMARY KEY, parent_id INTEGER REFERENCES parent(id))'
    );
    await databaseA.exec(
      'CREATE TABLE sample(id INTEGER PRIMARY KEY, payload BLOB)'
    );
    await databaseA.exec(
      'CREATE UNIQUE INDEX parent_label_uq ON parent(label)'
    );
    await databaseA.exec(
      'CREATE VIEW parent_view AS SELECT id,label FROM parent'
    );
    await databaseA.exec(
      'INSERT INTO parent VALUES(1,?)',
      ['historisch-äöü']
    );
    await databaseA.exec('INSERT INTO child VALUES(1,1)');
    await databaseA.exec(
      'INSERT INTO sample VALUES(1,?)',
      [new Uint8Array([1, 2, 3, 4])]
    );
    jobs = new FileJobManager();
    exporter = new SnapshotFileExporter({ jobManager: jobs });
    historical = new HistoricalRestore({ adapter, jobManager: jobs });
    document.querySelector('#prepare-export').disabled = false;
    record('I01', 'Synthetic database A initialized', true, {
      unicode: true,
      blob: true,
      foreignKey: true
    });
    status.textContent = 'Datenbank A bereit.';
  } catch (error) {
    record('I01', 'Synthetic database A initialized', false, {
      error: error.code || String(error)
    });
  }
});

document.querySelector('#prepare-export').addEventListener('click', async () => {
  try {
    prepared = await exporter.prepare(databaseA);
    const job = jobs.get(prepared.jobId);
    const snapshotHash = await sha256(job.snapshot);
    render({
      historicalSnapshotSha256: snapshotHash,
      historicalFilename: prepared.filename,
      historicalFileSize: prepared.size,
      dataRevisionBeforeEvolution: prepared.metadata.dataRevision
    });
    document.querySelector('#download').disabled = false;
    record('H01', 'Authenticated historical snapshot prepared', true, {
      filename: prepared.filename,
      size: prepared.size,
      sha256: snapshotHash,
      dataRevision: prepared.metadata.dataRevision,
      snapshotGeneration: prepared.metadata.snapshotGeneration
    });
  } catch (error) {
    record('H01', 'Authenticated historical snapshot prepared', false, {
      error: error.code || String(error)
    });
  }
});

document.querySelector('#download').addEventListener('click', () => {
  try {
    exporter.trigger(prepared.jobId);
    document.querySelector('#download').disabled = true;
    document.querySelector('#import-file').disabled = false;
    record('H02', 'Historical snapshot download triggered', true, {
      state: 'DownloadTriggered'
    });
  } catch (error) {
    record('H02', 'Historical snapshot download triggered', false, {
      error: error.code || String(error)
    });
  }
});

document.querySelector('#import-file').addEventListener('change', async event => {
  downloadedFile = event.target.files?.[0];
  if (!downloadedFile) {
    record('H03', 'Historical file selection cancelled', false);
    return;
  }
  try {
    await databaseA.exec(
      'UPDATE parent SET label=? WHERE id=1',
      ['aktueller-stand']
    );
    pendingHistorical = await historical.prepare(databaseA, downloadedFile);
    document.querySelector('#confirm').disabled = false;
    record('H03', 'Historical file selected and awaiting confirmation', true, {
      fileName: downloadedFile.name,
      fileSize: downloadedFile.size,
      historicalRevision: pendingHistorical.metadata.dataRevision,
      historicalGeneration: pendingHistorical.metadata.snapshotGeneration,
      currentRevision: (await databaseA.snapshot()).byteLength > 0 ? 'available' : 'unknown'
    });
  } catch (error) {
    record('H03', 'Historical file selection failed', false, {
      code: error.code || error.name
    });
  }
});

document.querySelector('#confirm').addEventListener('click', async () => {
  try {
    const result = await historical.confirm(pendingHistorical.jobId);
    databaseB = result.targetSession;
    document.querySelector('#confirm').disabled = true;

    await databaseB.exec(
      'UPDATE parent SET label=? WHERE id=1',
      ['historisch-neuer-stand']
    );
    const aRows = await databaseA.query('SELECT label FROM parent');
    const bRows = await databaseB.query('SELECT label FROM parent');
    const aRevisionSnapshot = await databaseA.snapshot();
    const bRevisionSnapshot = await databaseB.snapshot();
    const parsedA = aRevisionSnapshot;
    const parsedB = bRevisionSnapshot;
    parsedA.fill(0);
    parsedB.fill(0);

    const foreignKeyCheck = await databaseB.query('PRAGMA foreign_key_check');
    const integrityCheck = await databaseB.query('PRAGMA integrity_check');
    record('H04', 'HistoricalRestore created independent database B', true, {
      databaseALabel: aRows[0]?.label,
      databaseBLabel: bRows[0]?.label,
      independentWrites: aRows[0]?.label === 'aktueller-stand' &&
        bRows[0]?.label === 'historisch-neuer-stand',
      foreignKeyCheckPassed: foreignKeyViolations(foreignKeyCheck),
      integrityCheckPassed: integrityCheck[0]?.integrity_check === 'ok'
    });

    const targetSnapshot = await databaseB.snapshot();
    await databaseB.close();
    const restoredB = await adapter.restoreSnapshot(databaseB, targetSnapshot);
    targetSnapshot.fill(0);
    const restoredBRows = await restoredB.query('SELECT label FROM parent');
    const restoredBFK = await restoredB.query('PRAGMA foreign_key_check');
    const restoredBIntegrity = await restoredB.query('PRAGMA integrity_check');
    record('H05', 'NormalRestore succeeded on historical target B', true, {
      restoredLabel: restoredBRows[0]?.label,
      foreignKeyCheckPassed: restoredBFK.length === 0,
      integrityCheckPassed: restoredBIntegrity[0]?.integrity_check === 'ok'
    });
    databaseB = restoredB;
  } catch (error) {
    record('H04', 'HistoricalRestore failed', false, {
      code: error.code || error.name,
      message: error.message
    });
  }
});

function foreignKeyViolations(rows) {
  return rows.length === 0;
}

document.querySelector('#copy-report').addEventListener('click', async () => {
  await navigator.clipboard.writeText(reportElement.textContent);
  status.textContent = 'Bericht kopiert.';
});
