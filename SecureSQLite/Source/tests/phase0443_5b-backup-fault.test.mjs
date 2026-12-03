import assert from 'node:assert/strict';
import test from 'node:test';
import initFaultModule from '../dist/phase0443_5b-fault/sqlcipher.mjs';
import { Phase0442a5Database } from '../src/phase0442a5/phase0442a5-database.mjs';

const faults = {
  backupInit: 5,
  backupStepBeforeFirst: 6,
  backupStepPartial: 7,
  backupBusy: 8,
  backupFinish: 9,
  targetMetadata: 10,
  targetVerify: 11,
  cleanup: 12
};

async function openDatabase(module, path, key, identity, mode) {
  const filenamePointer = module.allocateUTF8(path);
  const outputPointer = module._malloc(8);
  try {
    const openResult = mode === 'create'
      ? module._phase0442a5_open_new(filenamePointer, outputPointer, outputPointer + 4)
      : module._phase0442a5_open_existing(filenamePointer, outputPointer, outputPointer + 4);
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
    if (mode === 'create') {
      const identityPointer = module._malloc(16);
      try {
        module.HEAPU8.set(identity, identityPointer);
        assert.equal(module._phase0442a5_initialize(handle, identityPointer, 16), 0);
      } finally {
        module.HEAPU8.fill(0, identityPointer, identityPointer + 16);
        module._free(identityPointer);
      }
    }
    assert.equal(module._phase0442a5_install_authorizer(handle), 0);
    return { handle, database: new Phase0442a5Database(module, databasePointer, handle) };
  } finally {
    module._free(outputPointer);
    module._free(filenamePointer);
  }
}

async function runFault(fault) {
  const module = await initFaultModule();
  assert.equal(typeof module._phase0443_5_test_inject_fault, 'function');
  const sourcePath = `/fault-source-${fault}.db`;
  const targetPath = `/fault-target-${fault}.db`;
  const keyA = new Uint8Array(32).fill(0x41);
  const keyB = new Uint8Array(32).fill(0x42);
  const identityA = new Uint8Array(16).fill(0xa1);
  const identityB = new Uint8Array(16).fill(0xb2);
  let source;
  let target;
  try {
    source = await openDatabase(module, sourcePath, keyA, identityA, 'create');
    source.database.exec('CREATE TABLE parent(id INTEGER PRIMARY KEY, label TEXT)');
    source.database.exec('INSERT INTO parent VALUES(1,?)', ['synthetic']);
    target = await openDatabase(module, targetPath, keyB, identityB, 'create');

    const sourceIdentityPointer = module._malloc(16);
    const revisionPointer = module._malloc(8);
    try {
      module.HEAPU8.set(identityA, sourceIdentityPointer);
      assert.equal(module._phase0442a5_read_metadata(
        source.handle, sourceIdentityPointer, revisionPointer
      ), 0);
      const revision = module.getValue(revisionPointer, 'i64');
      assert.equal(module._phase0443_4_mark_historical_source(
        source.handle, sourceIdentityPointer, 16, revision
      ), 0);
    } finally {
      module.HEAPU8.fill(0, sourceIdentityPointer, sourceIdentityPointer + 16);
      module.HEAPU8.fill(0, revisionPointer, revisionPointer + 8);
      module._free(sourceIdentityPointer);
      module._free(revisionPointer);
    }
    assert.equal(module._phase0443_4_prepare_historical_target(target.handle), 0);

    assert.equal(module._phase0443_5_test_inject_fault(fault), 0);
    const targetIdentityPointer = module._malloc(16);
    let copyResult;
    try {
      module.HEAPU8.set(identityB, targetIdentityPointer);
      copyResult = module._phase0443_4_copy_database(
        source.handle, target.handle, targetIdentityPointer, 16
      );
    } finally {
      module.HEAPU8.fill(0, targetIdentityPointer, targetIdentityPointer + 16);
      module._free(targetIdentityPointer);
    }
    assert.notEqual(copyResult, 0);
    assert.deepEqual(source.database.query('SELECT label FROM parent'), [
      { label: 'synthetic' }
    ]);
  } finally {
    for (const entry of [source, target]) {
      if (entry && !entry.database.closed) {
        module._phase0442a5_close(entry.handle);
        entry.database.closed = true;
      }
    }
    for (const path of [sourcePath, targetPath]) {
      if (module.FS.analyzePath(path).exists) module.FS.unlink(path);
    }
  }
}

for (const [name, fault] of Object.entries(faults)) {
  test(`backup fault ${name} leaves source and target atomic`, async () => {
    await runFault(fault);
  });
}
