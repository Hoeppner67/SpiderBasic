import initSqlcipher from '../dist/phase0442a5/sqlcipher.mjs';
import { Phase0442a5Adapter } from '../src/phase0442a5/sqlcipher-adapter.mjs';
import { SnapshotFileExporter } from '../src/phase0443_2/snapshot-file-exporter.mjs';
import { BrowserDownloadAdapter } from '../src/phase0443_2/browser-download-adapter.mjs';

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
const downloadAdapter = new BrowserDownloadAdapter({
  createObjectURL: () => 'blob:phase0443_2-benchmark',
  revokeObjectURL: () => {},
  documentRef: {
    createElement: () => ({ click() {}, remove() {} }),
    body: { append() {}, removeChild() {} }
  },
  revokeDelayMs: 1
});
const exporter = new SnapshotFileExporter({ downloadAdapter });
const results = [];

for (const size of sizes) {
  const session = await adapter.createDatabase();
  await session.exec('CREATE TABLE payload(value BLOB)');
  await session.exec('INSERT INTO payload VALUES(?)', [new Uint8Array(size)]);

  const samples = [];
  for (let repeat = 0; repeat < 6; repeat++) {
    const start = performance.now();
    const prepared = await exporter.prepare(session);
    const elapsed = performance.now() - start;
    if (repeat > 0) samples.push(elapsed);
    exporter.release(prepared.jobId);
  }
  results.push({
    sizeBytes: size,
    medianMs: median(samples),
    minimumMs: Math.min(...samples),
    maximumMs: Math.max(...samples),
    samplesMs: samples
  });
  await session.release();
}

console.log(JSON.stringify({
  phase: '0.4.4.3.2',
  warmups: 1,
  measuredRepeats: 5,
  node: process.version,
  results
}, null, 2));
