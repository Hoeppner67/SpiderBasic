import assert from 'node:assert/strict';
import test from 'node:test';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseSnapshot } from '../../src/phase0442a4/snapshot-format.mjs';
import { Phase0442a5Adapter } from '../../src/phase0442a5/sqlcipher-adapter.mjs';

const testModulePath = process.env.PHASE0442A5_TEST_MODULE;
if (!testModulePath) {
  throw new Error('Set PHASE0442A5_TEST_MODULE to the isolated test-build sqlcipher.mjs path.');
}

const { default: initializeSqlcipher } = await import(
  pathToFileURL(resolve(testModulePath)).href
);
const module = await initializeSqlcipher();
const adapter = new Phase0442a5Adapter(module);
const injectedFaults = Object.freeze({
  metadataRead: 1,
  revisionStage: 2,
  statementRollback: 3,
  commitAfterRevisionStage: 4
});

async function assertRevision(session, expectedRevision) {
  const bytes = await session.snapshot();
  const parsed = parseSnapshot(bytes, { allowPhase5: true });
  try {
    assert.equal(parsed.metadata.dataRevision, expectedRevision);
  } finally {
    parsed.snapshot.fill(0);
    parsed.metadata.databaseIdentity.fill(0);
    bytes.fill(0);
  }
}

function injectFault(fault) {
  assert.equal(typeof module._phase0442a5_test_inject_fault, 'function');
  assert.equal(module._phase0442a5_test_inject_fault(fault), 0);
}

test('metadata read failure rolls back the snapshot lock and permits a retry', async () => {
  const session = await adapter.createDatabase();
  try {
    injectFault(injectedFaults.metadataRead);
    await assert.rejects(session.snapshot());
    const snapshot = await session.snapshot();
    assert.ok(snapshot.byteLength > 0);
    snapshot.fill(0);
  } finally {
    await session.release();
    await session.deleteTemporaryFile();
  }
});

test('revision-stage failure leaves the transaction retryable and data atomic', async () => {
  const session = await adapter.createDatabase();
  try {
    await session.exec('CREATE TABLE sample(value INTEGER)');
    await session.exec('BEGIN');
    await session.exec('INSERT INTO sample VALUES(42)');

    injectFault(injectedFaults.revisionStage);
    await assert.rejects(session.exec('COMMIT'));
    assert.deepEqual(await session.query('SELECT value FROM sample'), [{ value: '42' }]);
    await session.exec('COMMIT');

    assert.deepEqual(await session.query('SELECT value FROM sample'), [{ value: '42' }]);
    await assertRevision(session, 3);
  } finally {
    await session.release();
    await session.deleteTemporaryFile();
  }
});

test('commit failure after revision staging rolls back data and revision together', async () => {
  const session = await adapter.createDatabase();
  try {
    await session.exec('CREATE TABLE sample(value INTEGER)');
    await session.exec('BEGIN');
    await session.exec('INSERT INTO sample VALUES(42)');

    injectFault(injectedFaults.commitAfterRevisionStage);
    await assert.rejects(session.exec('COMMIT'));
    await session.exec('ROLLBACK');

    assert.deepEqual(await session.query('SELECT value FROM sample'), []);
    await assertRevision(session, 2);

    await session.exec('INSERT INTO sample VALUES(7)');
    assert.deepEqual(await session.query('SELECT value FROM sample'), [{ value: '7' }]);
    await assertRevision(session, 3);
  } finally {
    await session.release();
    await session.deleteTemporaryFile();
  }
});

test('failed statement rollback poisons the connection until close and reopen', async () => {
  const session = await adapter.createDatabase();
  try {
    await session.exec('CREATE TABLE sample(value INTEGER UNIQUE)');
    injectFault(injectedFaults.statementRollback);
    await assert.rejects(session.exec('INSERT OR FAIL INTO sample VALUES(1),(1)'));
    await assert.rejects(session.query('SELECT value FROM sample'));

    await session.close();
    assert.equal(await session.reopen(), true);
    assert.deepEqual(await session.query('SELECT value FROM sample'), []);
    await assertRevision(session, 2);
  } finally {
    await session.release();
    await session.deleteTemporaryFile();
  }
});
