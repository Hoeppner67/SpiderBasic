import initSqlcipher from '../dist/phase0442a5/sqlcipher.mjs';
import { Phase0442a5Adapter } from '../src/phase0442a5/sqlcipher-adapter.mjs';
import { FileJobManager } from '../src/phase0443_2/file-job-manager.mjs';
import { SnapshotFileExporter } from '../src/phase0443_2/snapshot-file-exporter.mjs';
import { BrowserDownloadAdapter } from '../src/phase0443_2/browser-download-adapter.mjs';
import { SnapshotFileImporter } from '../src/phase0443_3/snapshot-file-importer.mjs';

const sizes = [
  64 * 1024,
  1024 * 1024,
  8 * 1024 * 1024,
  32 * 1024 * 1024,
  64 * 1024 * 1024
];
function median(values) {
  const sorted = values.slice().sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}
const module = await initSqlcipher();
const adapter = new Phase0442a5Adapter(module);
const results = [];

for (const size of sizes) {
  const session = await adapter.createDatabase();
  await session.exec('CREATE TABLE payload(value BLOB)');
  await session.exec('INSERT INTO payload VALUES(?)', [new Uint8Array(size)]);
  const jobs = new FileJobManager();
  const exporter = new SnapshotFileExporter({
    jobManager: jobs,
    downloadAdapter: new BrowserDownloadAdapter({
      createObjectURL: () => 'blob:benchmark',
      revokeObjectURL: () => {},
      documentRef: {
        createElement: () => ({ click() {}, remove() {} }),
        body: { append() {}, removeChild() {} }
      }
    })
  });
  const importer = new SnapshotFileImporter({ adapter, jobManager: jobs });
  const prepared = await exporter.prepare(session);
  const snapshot = jobs.get(prepared.jobId).snapshot.slice();
  exporter.release(prepared.jobId);
  const file = new Blob([snapshot], {
    type: 'application/vnd.securitylibrary.sbsnapshot'
  });
  snapshot.fill(0);

  const samples = [];
  let current = session;
  for (let repeat = 0; repeat < 6; repeat++) {
    const start = performance.now();
    const imported = await importer.importFile(current, file);
    const elapsed = performance.now() - start;
    current = imported.session;
    if (repeat > 0) samples.push(elapsed);
  }
  results.push({
    sizeBytes: size,
    medianMs: median(samples),
    minimumMs: Math.min(...samples),
    maximumMs: Math.max(...samples),
    samplesMs: samples
  });
  await current.release();
}

console.log(JSON.stringify({
  phase: '0.4.4.3.3',
  node: process.version,
  warmups: 1,
  measuredRepeats: 5,
  results
}, null, 2));
