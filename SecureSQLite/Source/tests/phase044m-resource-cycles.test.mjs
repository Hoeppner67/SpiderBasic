import assert from 'node:assert/strict';
import test from 'node:test';
import initCandidate from '../dist/phase0443_5/sqlcipher.mjs';
import { Phase0442a5Adapter } from '../src/phase0442a5/sqlcipher-adapter.mjs';

test('20 repeated snapshot/export/close/release cycles leave no managed files', async () => {
  const module = await initCandidate();
  const adapter = new Phase0442a5Adapter(module);
  for (let cycle = 0; cycle < 20; cycle++) {
    const session = await adapter.createDatabase();
    await session.exec('CREATE TABLE sample(id INTEGER PRIMARY KEY, value BLOB)');
    await session.exec('INSERT INTO sample VALUES(1,?)', [
      new Uint8Array(64 * 1024).fill(cycle & 0xff)
    ]);
    const snapshot = await session.snapshot();
    assert.ok(snapshot.byteLength > 64 * 1024);
    const blob = new Blob([snapshot], {
      type: 'application/vnd.securitylibrary.sbsnapshot'
    });
    assert.equal(blob.size, snapshot.byteLength);
    snapshot.fill(0);
    await session.close();
    await session.deleteTemporaryFile();
  }
  const managedFiles = module.FS.readdir('/')
    .filter(name => /^phase0442a5-.*\.db$/.test(name));
  assert.deepEqual(managedFiles, []);
});
