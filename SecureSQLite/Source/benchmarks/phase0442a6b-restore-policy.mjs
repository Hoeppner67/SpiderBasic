import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { performance } from 'node:perf_hooks';
import { Phase0442a5Adapter } from '../src/phase0442a5/sqlcipher-adapter.mjs';
import { SnapshotAuthenticator } from '../src/phase0442a4/snapshot-authenticator.mjs';
import { KeyManager } from '../src/phase0442a5/key-manager.mjs';

const candidatePath = resolve(
  process.env.PHASE0442A5_CANDIDATE ||
  fileURLToPath(new URL('../dist/phase0442a5/sqlcipher.mjs', import.meta.url))
);
const outputPath = resolve(
  process.env.PHASE0442A6B_PERFORMANCE_OUTPUT ||
  fileURLToPath(new URL('../tests/phase0442a6b-performance-result.json', import.meta.url))
);
const sizes = [
  64 * 1024,
  1024 ** 2,
  8 * 1024 ** 2,
  32 * 1024 ** 2,
  64 * 1024 ** 2
];
const repeats = 5;
const warmups = 1;
const writeCount = 100;
const { default: initializeSqlcipher } = await import(pathToFileURL(candidatePath).href);
const candidateBytes = await readFile(candidatePath);
const module = await initializeSqlcipher();
const adapter = new Phase0442a5Adapter(module);

function summarize(values) {
  const sorted = [...values].sort((a, b) => a - b);
  return {
    minMs: Number(sorted[0].toFixed(3)),
    medianMs: Number(sorted[Math.floor(sorted.length / 2)].toFixed(3)),
    maxMs: Number(sorted[sorted.length - 1].toFixed(3))
  };
}

function memorySample() {
  const usage = process.memoryUsage();
  return {
    rssBytes: usage.rss,
    heapUsedBytes: usage.heapUsed,
    externalBytes: usage.external,
    arrayBuffersBytes: usage.arrayBuffers,
    wasmMemoryBytes: module.HEAPU8.byteLength,
    processMaxRssPlatformUnits: process.resourceUsage().maxRSS
  };
}

async function sample(name, prepare, action, cleanup) {
  const warmup = await prepare();
  try {
    await action(warmup);
  } finally {
    await cleanup(warmup);
  }

  const elapsed = [];
  const details = [];
  const memory = [];
  for (let index = 0; index < repeats; index++) {
    const state = await prepare();
    const before = memorySample();
    const started = performance.now();
    let detail;
    try {
      detail = await action(state);
      details.push(detail);
    } finally {
      elapsed.push(performance.now() - started);
      memory.push({ before, after: memorySample() });
      await cleanup(state, detail);
    }
  }
  return { name, samples: repeats, milliseconds: summarize(elapsed), details, memory };
}

async function createDatabaseWithPayload(size) {
  const session = await adapter.createDatabase();
  try {
    await session.exec('CREATE TABLE payload(value BLOB NOT NULL)');
    await session.exec('INSERT INTO payload(value) VALUES(zeroblob(?))', [size]);
    return session;
  } catch (error) {
    await session.release();
    await session.deleteTemporaryFile();
    throw error;
  }
}

async function removeSession(session) {
  if (!session) return;
  await session.release();
  await session.deleteTemporaryFile();
}

async function benchmarkWrites(name, transactional) {
  return sample(
    name,
    async () => {
      const session = await adapter.createDatabase();
      await session.exec('CREATE TABLE writes(value INTEGER NOT NULL)');
      if (transactional) await session.exec('BEGIN');
      return session;
    },
    async session => {
      const started = performance.now();
      for (let index = 0; index < writeCount; index++) {
        await session.exec('INSERT INTO writes(value) VALUES(?)', [index]);
      }
      if (transactional) await session.exec('COMMIT');
      return {
        elapsedMs: performance.now() - started,
        writes: writeCount,
        transactional
      };
    },
    removeSession
  );
}

async function benchmarkHmac(size) {
  const keyManager = new KeyManager();
  const identity = Object.freeze({});
  const keyReference = keyManager.create(identity);
  const authenticator = new SnapshotAuthenticator(keyManager);
  const identityBytes = new Uint8Array(16);
  const encryptedDatabase = new Uint8Array(size);
  const timings = [];
  try {
    for (let index = -warmups; index < repeats; index++) {
      const metadata = {
        databaseIdentity: identityBytes,
        snapshotGeneration: index + warmups + 1,
        dataRevision: 1,
        snapshotProfile: 'phase5'
      };
      const created = await authenticator.create(keyReference, metadata, encryptedDatabase);
      const verified = await authenticator.verify(
        keyReference,
        created.bytes,
        { allowPhase5: true }
      );
      if (verified.metadata.snapshotProfile !== 'phase5') {
        throw new Error('The phase .5 snapshot profile was not retained during HMAC verification.');
      }
      verified.destroy();
      created.bytes.fill(0);
      if (index >= 0) {
        timings.push({
          createTotalMs: created.timings.totalMs,
          createHmacMs: created.timings.hmacMs,
          verifyTotalMs: verified.timings.totalMs,
          verifyHmacMs: verified.timings.hmacMs
        });
      }
    }
  } finally {
    encryptedDatabase.fill(0);
    identityBytes.fill(0);
    await keyManager.release(keyReference, async () => {});
  }
  return {
    name: `standalone HMAC create/verify for ${size} encrypted bytes`,
    samples: repeats,
    createTotalMs: summarize(timings.map(item => item.createTotalMs)),
    createHmacMs: summarize(timings.map(item => item.createHmacMs)),
    verifyTotalMs: summarize(timings.map(item => item.verifyTotalMs)),
    verifyHmacMs: summarize(timings.map(item => item.verifyHmacMs)),
    details: timings
  };
}

async function benchmarkSize(size) {
  const snapshotResult = await sample(
    `snapshot creation for ${size} payload bytes`,
    () => createDatabaseWithPayload(size),
    async session => {
      const snapshot = await session.snapshot();
      const result = { snapshotBytes: snapshot.byteLength };
      snapshot.fill(0);
      return result;
    },
    removeSession
  );

  const restoreResult = await sample(
    `authenticated restore for ${size} payload bytes`,
    async () => {
      const source = await createDatabaseWithPayload(size);
      const snapshot = await source.snapshot();
      await source.close();
      return { source, snapshot };
    },
    async state => {
      const restored = await adapter.restoreSnapshot(state.source, state.snapshot);
      state.restored = restored;
      state.transferred = true;
      const bytes = await restored.query('SELECT length(value) AS bytes FROM payload');
      return { restoredPayloadBytes: Number(bytes[0]?.bytes) };
    },
    async state => {
      state.snapshot.fill(0);
      if (state.restored) await removeSession(state.restored);
      if (state.transferred) {
        await state.source.deleteTemporaryFile();
      } else {
        await removeSession(state.source);
      }
    }
  );

  return {
    payloadBytes: size,
    snapshotCreation: snapshotResult,
    hmac: await benchmarkHmac(size),
    restore: restoreResult
  };
}

const report = {
  phase: '0.4.4.2a.6b',
  capturedAt: new Date().toISOString(),
  candidate: candidatePath,
  candidateSha256: createHash('sha256').update(candidateBytes).digest('hex'),
  runtime: {
    platform: process.platform,
    architecture: process.arch,
    node: process.version,
    sqlite: (await (async () => {
      const session = await adapter.createDatabase();
      try {
        return (await session.query('SELECT sqlite_version() AS version'))[0]?.version;
      } finally {
        await removeSession(session);
      }
    })()),
    sqlcipher: (await (async () => {
      const session = await adapter.createDatabase();
      try {
        return (await session.query('PRAGMA cipher_version'))[0]?.cipher_version;
      } finally {
        await removeSession(session);
      }
    })()),
    repeats,
    warmups,
    writeCount,
    memoryNote: 'RSS/heap/WASM heap are sampled before and after each operation; they are not operation peak-memory measurements.'
  },
  writeOperations: [
    await benchmarkWrites(`${writeCount} autocommit writes`, false),
    await benchmarkWrites(`${writeCount} writes in one transaction`, true)
  ],
  sizes: []
};

for (const size of sizes) report.sizes.push(await benchmarkSize(size));

await writeFile(outputPath, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
console.log(JSON.stringify({
  outputPath,
  candidateSha256: report.candidateSha256,
  runtime: report.runtime,
  writeOperations: report.writeOperations.map(item => ({
    name: item.name,
    milliseconds: item.milliseconds
  })),
  sizes: report.sizes.map(item => ({
    payloadBytes: item.payloadBytes,
    snapshotMs: item.snapshotCreation.milliseconds,
    hmacCreateMs: item.hmac.createTotalMs,
    hmacVerifyMs: item.hmac.verifyTotalMs,
    restoreMs: item.restore.milliseconds
  }))
}, null, 2));
