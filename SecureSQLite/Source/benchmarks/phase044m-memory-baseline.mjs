import process from 'node:process';
import initSqlcipher from '../dist/phase0443_5/sqlcipher.mjs';
import { Phase0442a5Adapter } from '../src/phase0442a5/sqlcipher-adapter.mjs';

const sizes = [
  64 * 1024,
  1024 * 1024,
  8 * 1024 * 1024,
  16 * 1024 * 1024,
  32 * 1024 * 1024,
  64 * 1024 * 1024
];

function median(values) {
  const sorted = values.slice().sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

async function sha256(bytes) {
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(hash), value =>
    value.toString(16).padStart(2, '0')).join('');
}

const module = await initSqlcipher();
const adapter = new Phase0442a5Adapter(module);
const results = [];

for (const payloadSize of sizes) {
  const session = await adapter.createDatabase();
  await session.exec('CREATE TABLE payload(id INTEGER PRIMARY KEY, value BLOB)');
  const payload = new Uint8Array(payloadSize);
  for (let index = 0; index < payloadSize; index++) {
    payload[index] = (index * 31 + 17) & 0xff;
  }
  const createStart = performance.now();
  await session.exec('INSERT INTO payload VALUES(1,?)', [payload]);
  const createMs = performance.now() - createStart;
  payload.fill(0);

  await session.snapshot();
  const snapshots = [];
  const blobs = [];
  const heaps = [];
  for (let repeat = 0; repeat < 6; repeat++) {
    const memoryBefore = process.memoryUsage();
    const start = performance.now();
    const snapshot = await session.snapshot();
    const snapshotMs = performance.now() - start;
    if (snapshotMs && repeat > 0) snapshots.push(snapshotMs);
    const blobStart = performance.now();
    const blob = new Blob([snapshot], {
      type: 'application/vnd.securitylibrary.sbsnapshot'
    });
    blobs.push(performance.now() - blobStart);
    await sha256(await blob.arrayBuffer());
    const memoryAfter = process.memoryUsage();
    heaps.push({
      heapDelta: memoryAfter.heapUsed - memoryBefore.heapUsed,
      rssDelta: memoryAfter.rss - memoryBefore.rss,
      externalDelta: memoryAfter.external - memoryBefore.external
    });
    snapshot.fill(0);
  }
  const wasmBytes = module.HEAPU8?.byteLength ?? null;
  results.push({
    payloadSize,
    createMs,
    snapshotMedianMs: median(snapshots),
    snapshotMinimumMs: Math.min(...snapshots),
    snapshotMaximumMs: Math.max(...snapshots),
    blobMedianMs: median(blobs.slice(1)),
    blobMinimumMs: Math.min(...blobs.slice(1)),
    blobMaximumMs: Math.max(...blobs.slice(1)),
    wasmBytes,
    heapDeltas: heaps.map(item => item.heapDelta),
    rssDeltas: heaps.map(item => item.rssDelta),
    externalDeltas: heaps.map(item => item.externalDelta),
    memfsFiles: module.FS.readdir('/')
      .filter(name => /^phase0442a5-.*\.db$/.test(name))
  });
  await session.release();
  await session.deleteTemporaryFile();
}

console.log(JSON.stringify({
  phase: '0.4.4.M',
  node: process.version,
  platform: process.platform,
  warmups: 1,
  measuredRepeats: 5,
  method: 'process.memoryUsage plus WASM HEAPU8 byteLength',
  scope: 'Node synthetic baseline, no browser peak guarantee',
  results
}, null, 2));
