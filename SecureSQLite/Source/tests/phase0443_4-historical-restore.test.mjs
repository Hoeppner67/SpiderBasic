import assert from 'node:assert/strict';
import test from 'node:test';
import initHistoricalSqlcipher from '../dist/phase0443_5/sqlcipher.mjs';
import { Phase0442a5Adapter } from '../src/phase0442a5/sqlcipher-adapter.mjs';
import { HistoricalRestore } from '../src/phase0443_4/historical-restore.mjs';
import { FileJobManager } from '../src/phase0443_2/file-job-manager.mjs';
import { parseSnapshot } from '../src/phase0442a4/snapshot-format.mjs';

test('HistoricalRestore creates an independent target at revision 1', async () => {
  const module = await initHistoricalSqlcipher();
  const adapter = new Phase0442a5Adapter(module);
  const source = await adapter.createDatabase();
  await source.exec(
    'CREATE TABLE parent(id INTEGER PRIMARY KEY, label TEXT)'
  );
  await source.exec(
    'CREATE TABLE child(id INTEGER PRIMARY KEY, parent_id INTEGER REFERENCES parent(id))'
  );
  await source.exec(
    'CREATE TABLE sample(id INTEGER PRIMARY KEY, payload BLOB)'
  );
  await source.exec(
    'CREATE UNIQUE INDEX parent_label_uq ON parent(label)'
  );
  await source.exec(
    'CREATE VIEW parent_view AS SELECT id,label FROM parent'
  );
  await source.exec(
    'INSERT INTO parent VALUES(1,?)',
    ['historisch-äöü']
  );
  await source.exec('INSERT INTO child VALUES(1,1)');
  await source.exec(
    'INSERT INTO sample VALUES(1,?)',
    [new Uint8Array([1, 2, 3, 4])]
  );

  const historicalSnapshot = await source.snapshot();
  let parsedHistorical = parseSnapshot(historicalSnapshot, { allowPhase5: true });
  const historicalIdentity = parsedHistorical.metadata.databaseIdentity.slice();
  const historicalRevision = parsedHistorical.metadata.dataRevision;
  parsedHistorical.snapshot.fill(0);
  parsedHistorical.metadata.databaseIdentity.fill(0);

  await source.exec(
    'UPDATE parent SET label=? WHERE id=1',
    ['aktueller-stand']
  );

  const jobs = new FileJobManager();
  const restore = new HistoricalRestore({ adapter, jobManager: jobs });
  const file = new Blob([historicalSnapshot.slice()], {
    type: 'application/vnd.securitylibrary.sbsnapshot'
  });
  const prepared = await restore.prepare(source, file);
  const confirmed = await restore.confirm(prepared.jobId);
  const target = confirmed.targetSession;

  try {
    assert.deepEqual(await target.query('SELECT label FROM parent'), [
      { label: 'historisch-äöü' }
    ]);
    assert.deepEqual(await target.query('SELECT label FROM parent_view'), [
      { label: 'historisch-äöü' }
    ]);
    assert.deepEqual(await target.query('PRAGMA foreign_key_check'), []);
    assert.equal(
      (await target.query('PRAGMA integrity_check'))[0].integrity_check,
      'ok'
    );

    const targetSnapshot = await target.snapshot();
    const parsedTarget = parseSnapshot(targetSnapshot, { allowPhase5: true });
    const targetSnapshotCopy = targetSnapshot.slice();
    try {
      assert.equal(parsedTarget.metadata.dataRevision, 1);
      assert.notDeepEqual(
        parsedTarget.metadata.databaseIdentity,
        historicalIdentity
      );
    } finally {
      parsedTarget.snapshot.fill(0);
      parsedTarget.metadata.databaseIdentity.fill(0);
      targetSnapshot.fill(0);
    }

    assert.deepEqual(await source.query('SELECT label FROM parent'), [
      { label: 'aktueller-stand' }
    ]);
    await target.exec(
      'UPDATE parent SET label=? WHERE id=1',
      ['ziel-neuer-stand']
    );
    assert.deepEqual(await source.query('SELECT label FROM parent'), [
      { label: 'aktueller-stand' }
    ]);
    assert.deepEqual(await target.query('SELECT label FROM parent'), [
      { label: 'ziel-neuer-stand' }
    ]);

    await source.close();
    await assert.rejects(
      adapter.restoreSnapshot(source, targetSnapshotCopy),
      error => typeof error.code === 'string' && (
        error.code === 'ERR_SNAPSHOT_AUTH' ||
        error.code === 'ERR_RESTORE_COMPARISON_MISSING'
      )
    );
    await source.reopen();
    assert.deepEqual(await source.query('SELECT label FROM parent'), [
      { label: 'aktueller-stand' }
    ]);
    assert.ok(historicalRevision >= 1);
    targetSnapshotCopy.fill(0);
  } finally {
    await target.release();
    await source.release();
    await source.deleteTemporaryFile();
  }
  historicalSnapshot.fill(0);
  historicalIdentity.fill(0);
});
