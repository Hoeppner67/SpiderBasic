import assert from 'node:assert/strict';
import test from 'node:test';
import initCandidate from '../dist/phase0443_5/sqlcipher.mjs';

test('backup bridge rejects invalid handles and missing source/target marks', async () => {
  const module = await initCandidate();
  const identityPointer = module._malloc(16);
  try {
    module.HEAPU8.fill(1, identityPointer, identityPointer + 16);
    assert.notEqual(
      module._phase0443_4_copy_database(0xffffffff, 0xfffffffe, identityPointer, 16),
      0
    );
  } finally {
    module.HEAPU8.fill(0, identityPointer, identityPointer + 16);
    module._free(identityPointer);
  }

  const filenamePointer = module.allocateUTF8('/bridge-negative.db');
  const outputPointer = module._malloc(8);
  let handle = 0;
  try {
    const openResult = module._phase0442a5_open_new(
      filenamePointer,
      outputPointer,
      outputPointer + 4
    );
    handle = module.getValue(outputPointer + 4, 'i32');
    assert.equal(openResult, 0);
    assert.ok(handle);
  } finally {
    module._free(outputPointer);
    module._free(filenamePointer);
  }
  assert.notEqual(
    module._phase0443_4_prepare_historical_target(handle),
    0
  );
  assert.equal(module._phase0442a5_close(handle), 0);
  if (module.FS.analyzePath('/bridge-negative.db').exists) {
    module.FS.unlink('/bridge-negative.db');
  }
});
