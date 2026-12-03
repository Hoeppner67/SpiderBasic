import assert from 'node:assert/strict';
import test from 'node:test';
import { createSecureSQLiteCore, createSpiderBasicMemory } from '../src/phase050/secure-sqlite-core.mjs';

const tick = () => new Promise(resolve => setTimeout(resolve, 0));

async function settled(core, job) {
  for (let attempt = 0; attempt < 50 && core.jobStatus(job) === 1; attempt++) await tick();
  return core.jobStatus(job);
}

function fakeSession(log) {
  const record = (sql, parameters) => log.push({
    sql,
    seen: parameters.map(value => (value instanceof Uint8Array ? value.slice() : value)),
    live: parameters
  });
  return {
    async exec(sql, parameters) { record(sql, parameters); },
    async query(sql, parameters) {
      record(sql, parameters);
      return [{ id: '7', text: 'x', data: Uint8Array.of(1, 2, 3), nothing: null, large: '9007199254740993' }];
    },
    async commit() {},
    async lock() { log.push('lock'); },
    async release() {},
    async getState() {
      return {
        open: true,
        transactionOpen: false,
        openStatements: 0,
        hasUncommittedChanges: false,
        pendingCommit: false,
        failed: false,
        canLock: true
      };
    },
    async changePassword() {},
    async exportBackup() { return Uint8Array.of(9, 8, 7, 6); }
  };
}

async function readyCore(overrides = {}) {
  const log = [];
  const imports = [];
  const core = createSecureSQLiteCore({
    testMode: true,
    initializeModule: async () => ({ fake: true }),
    persistence: {
      async createPersistentDataset() { return fakeSession(log); },
      async openPersistentDataset() { return fakeSession(log); },
      async validatePersistentBackup({ backupBytes }) {
        return { valid: true, databaseIdentity: Uint8Array.of(1, 2), snapshotGeneration: 1, dataRevision: 2, managementRevision: 3, copy: backupBytes.slice() };
      },
      async importPersistentBackup({ backupBytes, databaseName }) {
        await tick();
        imports.push({ bytes: backupBytes.slice(), databaseName, reference: backupBytes });
        return { imported: true, databaseIdentity: Uint8Array.of(1, 2), snapshotGeneration: 1, dataRevision: 2, managementRevision: 3 };
      },
      ...overrides
    }
  });
  assert.equal(core.startInitialize(), 1);
  await tick();
  await tick();
  assert.equal(core.isReady(), 1);
  return { core, log, imports };
}

async function openSession(core) {
  const job = core.startOpen('synthetic', 'synthetic-password');
  assert.equal(await settled(core, job), 2);
  const session = core.jobSession(job);
  core.finishJob(job);
  return session;
}

test('operations before initialization are refused without side effects', () => {
  const core = createSecureSQLiteCore({ initializeModule: async () => ({}), persistence: {} });
  assert.equal(core.startOpen('synthetic', 'synthetic-password'), 0);
  assert.equal(core.errorName(), 'ERR_NOT_INITIALIZED');
});

test('storage inspection is password-free, reports its state through a job and preserves storage errors', async () => {
  const calls = [];
  const { core } = await readyCore({
    async inspectPersistentDataset(options) {
      calls.push(options);
      if (options.databaseName === 'broken') {
        throw Object.assign(new Error('storage unavailable'), { code: 'STORAGE_UNAVAILABLE' });
      }
      return 'PRESENT';
    }
  });
  const job = core.startInspect('notes');
  assert.equal(await settled(core, job), 2);
  assert.deepEqual(JSON.parse(core.jobInfo(job)), { state: 'PRESENT' });
  assert.equal(core.jobSession(job), 0);
  assert.equal(core.finishJob(job), 1);
  assert.deepEqual(calls, [{ databaseName: 'notes' }]);

  const failed = core.startInspect('broken');
  assert.equal(await settled(core, failed), 3);
  assert.equal(core.jobErrorName(failed), 'STORAGE_UNAVAILABLE');
  assert.equal(core.finishJob(failed), 1);
  assert.equal(core.startInspect(''), 0);
  assert.equal(core.errorName(), 'ERR_BRIDGE_PARAMETER');
});

test('bound parameters are contiguous, copied and cleared after each statement', async () => {
  const { core, log } = await readyCore();
  const session = await openSession(core);
  const blob = createSpiderBasicMemory(Uint8Array.of(4, 5, 6));
  assert.equal(core.bind(session, 1, 'integer', 42), 1);
  assert.equal(core.bind(session, 2, 'blob', blob), 1);
  new Uint8Array(blob)[0] = 99;
  assert.equal(await settled(core, core.startUpdate(session, 'INSERT INTO t VALUES (?, ?)')), 2);
  assert.deepEqual([...log[0].seen[1]], [4, 5, 6], 'The bridge must copy the SpiderBasic buffer when binding.');
  assert.deepEqual([...log[0].live[1]], [0, 0, 0], 'The bridge copy must be wiped after the statement.');
  assert.equal(new Uint8Array(blob)[0], 99);

  core.bind(session, 1, 'integer', 1);
  core.bind(session, 3, 'integer', 3);
  const gapJob = core.startUpdate(session, 'SELECT ?, ?, ?');
  assert.equal(await settled(core, gapJob), 3);
  assert.equal(core.jobErrorName(gapJob), 'ERR_BRIDGE_PARAMETER');
  assert.equal(core.bind(session, 1, 'integer', 2 ** 53), 0);
  assert.equal(core.errorName(), 'ERR_BRIDGE_PARAMETER');
  assert.equal(core.bind(session, 1, 'double', Number.NaN), 0);
  assert.equal(core.bind(99, 1, 'null', null), 0);
  assert.equal(core.errorName(), 'ERR_BRIDGE_HANDLE');
});

test('parameters are captured sequentially and competing jobs are rejected', async () => {
  const { core, log } = await readyCore();
  const session = await openSession(core);

  core.bind(session, 1, 'text', 'first');
  const first = core.startUpdate(session, 'INSERT INTO t VALUES (?)');
  assert.equal(await settled(core, first), 2);

  core.bind(session, 1, 'text', 'second');
  const second = core.startUpdate(session, 'INSERT INTO t VALUES (?)');
  assert.equal(await settled(core, second), 2);

  core.bind(session, 1, 'text', 'queued');
  const firstRunning = core.startUpdate(session, 'INSERT INTO t VALUES (?)');
  const competing = core.startUpdate(session, 'INSERT INTO t VALUES (?)');
  assert.equal(competing, 0);
  assert.equal(core.errorName(), 'ERR_OPERATION_IN_PROGRESS');
  assert.equal(await settled(core, firstRunning), 2);

  assert.deepEqual(log.map(item => item.seen[0]), ['first', 'second', 'queued']);
});

test('query results expose typed cells and one-shot buffers', async () => {
  const { core } = await readyCore();
  const session = await openSession(core);
  const query = core.startQuery(session, 'SELECT *');
  assert.equal(await settled(core, query), 2);
  assert.equal(core.rowCount(query), 1);
  assert.equal(core.columnCount(query), 5);
  assert.equal(core.columnName(query, 1), 'text');
  assert.equal(core.cellKind(query, 0, 0), 3);
  assert.equal(core.cellKind(query, 0, 2), 4);
  assert.equal(core.cellKind(query, 0, 3), 5);
  assert.equal(core.getNumber(query, 0, 0, true), 7);
  assert.equal(core.getString(query, 0, 4), '9007199254740993');
  assert.equal(core.getNumber(query, 0, 4, true), 0);
  assert.equal(core.errorName(), 'ERR_BRIDGE_RESULT');
  assert.equal(core.getString(query, 0, 2), '');
  assert.equal(core.errorName(), 'ERR_BRIDGE_RESULT');
  const blob = core.getBlob(query, 0, 2);
  assert.deepEqual([...new Uint8Array(blob)], [1, 2, 3]);
  assert.ok(blob.viewu8 instanceof Uint8Array && blob.view instanceof DataView);
  assert.equal(core.cellKind(query, 1, 0), 0);
  assert.deepEqual([...new Uint8Array(blob)], [1, 2, 3], 'A returned BLOB is an independent copy.');
  assert.equal(core.finishJob(query), 1);
  assert.equal(core.rowCount(query), 0);

  const exported = core.startExportBackup(session, 'synthetic-password');
  assert.equal(await settled(core, exported), 2);
  const memory = core.takeBuffer(exported);
  assert.deepEqual([...new Uint8Array(memory)], [9, 8, 7, 6]);
  assert.equal(core.takeBuffer(exported), 0);
  assert.equal(core.errorName(), 'ERR_BRIDGE_JOB_STATE');
});

test('backup import copies the caller memory, wipes its copy and reports failures by code', async () => {
  const { core, imports } = await readyCore({
    async importPersistentBackup() {
      const error = new Error('conflict');
      error.code = 'STORAGE_CONFLICT';
      throw new AggregateError([error], 'wrapped');
    }
  });
  const memory = createSpiderBasicMemory(Uint8Array.of(1, 2, 3, 4));
  const failing = core.startImportBackup('synthetic', memory, 'synthetic-password');
  assert.equal(await settled(core, failing), 3);
  assert.equal(core.jobErrorName(failing), 'STORAGE_CONFLICT');
  assert.equal(core.startImportBackup('synthetic', {}, 'synthetic-password'), 0);
  assert.equal(core.errorName(), 'ERR_BRIDGE_BUFFER');
  assert.equal(imports.length, 0);

  const ok = await readyCore();
  const source = createSpiderBasicMemory(Uint8Array.of(5, 6, 7));
  const job = ok.core.startImportBackup('synthetic-copy', source, 'synthetic-password');
  new Uint8Array(source)[0] = 0;
  assert.equal(await settled(ok.core, job), 2);
  assert.deepEqual([...ok.imports[0].bytes], [5, 6, 7]);
  assert.deepEqual([...ok.imports[0].reference], [0, 0, 0], 'The bridge copy must be wiped after the import call.');
  assert.match(ok.core.jobInfo(job), /"imported":true/);
});

test('locking and releasing remove session handles', async () => {
  const { core } = await readyCore();
  const session = await openSession(core);
  assert.equal(core.diagnostics.openSessionCount(), 1);
  const lock = core.startLock(session);
  assert.equal(await settled(core, lock), 2);
  assert.equal(core.diagnostics.openSessionCount(), 0);
  assert.equal(core.startQuery(session, 'SELECT 1'), 0);
  assert.equal(core.errorName(), 'ERR_BRIDGE_HANDLE');
  assert.equal(core.finishJob(lock), 1);
  assert.equal(core.finishJob(lock), 0);
  assert.equal(core.errorName(), 'ERR_BRIDGE_HANDLE');
  assert.equal(core.jobStatus(99999), 0);
  assert.equal(core.jobError(99999), '');
  assert.equal(core.errorName(), 'ERR_BRIDGE_HANDLE');
});

test('session status reports persistence boundaries and release refuses uncommitted state', async () => {
  const { core } = await readyCore();
  const session = await openSession(core);
  const statusJob = core.startGetState(session);
  assert.equal(await settled(core, statusJob), 2);
  const state = JSON.parse(core.jobInfo(statusJob));
  assert.equal(state.open, true);
  assert.equal(state.canLock, true);
  assert.equal(state.pendingCommit, false);

  const record = core.diagnostics.sessionForTest(session);
  record.getState = async () => ({
    open: true,
    transactionOpen: true,
    openStatements: 0,
    hasUncommittedChanges: true,
    pendingCommit: false,
    failed: false,
    canLock: false
  });
  const release = core.startRelease(session);
  assert.equal(await settled(core, release), 3);
  assert.equal(core.jobErrorName(release), 'ERR_UNCOMMITTED_CHANGES');
  assert.equal(core.diagnostics.openSessionCount(), 1);
});
