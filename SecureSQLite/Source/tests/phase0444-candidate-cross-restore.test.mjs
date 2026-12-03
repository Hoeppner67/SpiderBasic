import assert from 'node:assert/strict';
import test from 'node:test';
import initPhase5 from '../dist/phase0442a5/sqlcipher.mjs';
import initPhase34 from '../dist/phase0443_4/sqlcipher.mjs';
import initPhase35 from '../dist/phase0443_5/sqlcipher.mjs';
import { Phase0442a5Adapter } from '../src/phase0442a5/sqlcipher-adapter.mjs';
import { Phase0442a5Database } from '../src/phase0442a5/phase0442a5-database.mjs';
import { parseSnapshot } from '../src/phase0442a4/snapshot-format.mjs';

async function createFixture(module, path, key, identity) {
  const filenamePointer = module.allocateUTF8(path);
  const outputPointer = module._malloc(8);
  try {
    const openResult = module._phase0442a5_open_new(
      filenamePointer,
      outputPointer,
      outputPointer + 4
    );
    const databasePointer = module.getValue(outputPointer, 'i32');
    const handle = module.getValue(outputPointer + 4, 'i32');
    assert.equal(openResult, 0);
    const keyPointer = module._malloc(32);
    try {
      module.HEAPU8.set(key, keyPointer);
      assert.equal(module._phase0442a5_apply_raw_key(handle, keyPointer, 32), 0);
    } finally {
      module.HEAPU8.fill(0, keyPointer, keyPointer + 32);
      module._free(keyPointer);
    }
    const identityPointer = module._malloc(16);
    try {
      module.HEAPU8.set(identity, identityPointer);
      assert.equal(module._phase0442a5_initialize(handle, identityPointer, 16), 0);
    } finally {
      module.HEAPU8.fill(0, identityPointer, identityPointer + 16);
      module._free(identityPointer);
    }
    assert.equal(module._phase0442a5_install_authorizer(handle), 0);
    const database = new Phase0442a5Database(module, databasePointer, handle);
    database.exec('CREATE TABLE cross_restore(id INTEGER PRIMARY KEY, label TEXT, payload BLOB)');
    database.exec(
      'INSERT INTO cross_restore VALUES(1,?,?)',
      ['synthetic-äöü', new Uint8Array([1, 2, 3, 4])]
    );
    assert.equal(module._phase0442a5_close(handle), 0);
    database.closed = true;
  } finally {
    module._free(outputPointer);
    module._free(filenamePointer);
  }
}

async function sourceSnapshot(module, path, key) {
  const adapter = new Phase0442a5Adapter(module);
  const session = await adapter.openExisting(path, key);
  const snapshot = await session.snapshot();
  await session.close();
  return { adapter, snapshot };
}

async function crossRestore(initializeSource, initializeTarget, label) {
  const sourceModule = await initializeSource();
  const targetModule = await initializeTarget();
  const key = new Uint8Array(32).fill(0x44);
  const identity = new Uint8Array(16).fill(0x55);
  const sourcePath = `/phase0444-source-${label}.db`;
  const targetPath = `/phase0444-target-${label}.db`;

  await createFixture(sourceModule, sourcePath, key, identity);
  const source = await sourceSnapshot(sourceModule, sourcePath, key);
  const parsed = parseSnapshot(source.snapshot, { allowPhase5: true });
  const encryptedDatabaseBytes = parsed.encryptedDatabaseBytes.slice();

  targetModule.FS.writeFile(targetPath, encryptedDatabaseBytes);
  sourceModule.FS.unlink(sourcePath);
  const targetAdapter = new Phase0442a5Adapter(targetModule);
  const targetSession = await targetAdapter.openExisting(targetPath, key);
  await targetSession.snapshot();
  await targetSession.close();

  const restored = await targetAdapter.restoreSnapshot(targetSession, source.snapshot);
  assert.deepEqual(await restored.query('SELECT label,payload FROM cross_restore'), [
    { label: 'synthetic-äöü', payload: new Uint8Array([1, 2, 3, 4]) }
  ]);
  await restored.close();
  await restored.deleteTemporaryFile();
  parsed.snapshot.fill(0);
  parsed.metadata.databaseIdentity.fill(0);
  encryptedDatabaseBytes.fill(0);
  source.snapshot.fill(0);
  targetModule.FS.unlink(targetPath);
  source.adapter.keyManager.activeKeyCount;
}

test('Phase .5 snapshot restores in Phase .3.5 and .3.4 candidates', async () => {
  await crossRestore(initPhase5, initPhase35, '05-to-35');
  await crossRestore(initPhase35, initPhase5, '35-to-05');
  await crossRestore(initPhase34, initPhase35, '34-to-35');
  await crossRestore(initPhase35, initPhase34, '35-to-34');
});
