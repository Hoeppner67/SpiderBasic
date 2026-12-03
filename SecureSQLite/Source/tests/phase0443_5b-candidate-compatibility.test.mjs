import assert from 'node:assert/strict';
import test from 'node:test';
import initPhase5 from '../dist/phase0442a5/sqlcipher.mjs';
import initPhase34 from '../dist/phase0443_4/sqlcipher.mjs';
import initPhase35 from '../dist/phase0443_5/sqlcipher.mjs';
import { Phase0442a5Adapter } from '../src/phase0442a5/sqlcipher-adapter.mjs';
import { parseSnapshot } from '../src/phase0442a4/snapshot-format.mjs';

test('phase 0.5, 0.3.4 and 0.3.5 snapshots share format/profile compatibility', async () => {
  const candidates = [
    ['0.4.4.2a.5', initPhase5],
    ['0.4.4.3.4', initPhase34],
    ['0.4.4.3.5', initPhase35]
  ];
  const snapshots = [];
  for (const [name, initialize] of candidates) {
    const module = await initialize();
    const adapter = new Phase0442a5Adapter(module);
    const session = await adapter.createDatabase();
    await session.exec('CREATE TABLE compatibility(id INTEGER PRIMARY KEY, text_value TEXT, blob_value BLOB)');
    await session.exec(
      'INSERT INTO compatibility VALUES(1,?,?)',
      ['synthetic-äöü', new Uint8Array([1, 2, 3, 4])]
    );
    const snapshot = await session.snapshot();
    const parsed = parseSnapshot(snapshot, { allowPhase5: true });
    try {
      assert.equal(parsed.metadata.snapshotProfile, 'phase5');
      assert.ok(parsed.metadata.dataRevision >= 1);
      assert.equal(
        String.fromCharCode(...parsed.snapshot.subarray(0, 8)),
        'SBSNAUTH'
      );
      snapshots.push({
        name,
        size: snapshot.length,
        profile: parsed.metadata.snapshotProfile,
        version: 1,
        algorithm: 1
      });
    } finally {
      parsed.snapshot.fill(0);
      parsed.metadata.databaseIdentity.fill(0);
      snapshot.fill(0);
    }
    await session.release();
  }
  assert.equal(snapshots.length, 3);
  assert.deepEqual(
    snapshots.map(item => [item.profile, item.version, item.algorithm]),
    [['phase5', 1, 1], ['phase5', 1, 1], ['phase5', 1, 1]]
  );
});
