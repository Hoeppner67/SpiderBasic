import assert from 'node:assert/strict';
import test from 'node:test';
import initHistoricalSqlcipher from '../dist/phase0443_5/sqlcipher.mjs';
import { Phase0442a5Database } from '../src/phase0442a5/phase0442a5-database.mjs';

function openDatabase(module, path, mode, key, identity) {
  const filenamePointer = module.allocateUTF8(path);
  const outputPointer = module._malloc(8);
  try {
    module.HEAPU8.fill(0, outputPointer, outputPointer + 8);
    const result = mode === 'create'
      ? module._phase0442a5_open_new(filenamePointer, outputPointer, outputPointer + 4)
      : module._phase0442a5_open_existing(filenamePointer, outputPointer, outputPointer + 4);
    const databasePointer = module.getValue(outputPointer, 'i32');
    const handle = module.getValue(outputPointer + 4, 'i32');
    if (result !== 0 || !databasePointer || !handle) {
      throw new Error(`Open failed: ${result}`);
    }
    assert.equal(module._phase0442a5_apply_raw_key(handle, 0, 32), 0);
  } catch (error) {
    throw error;
  } finally {
    module._free(outputPointer);
    module._free(filenamePointer);
  }
}

async function prepareDatabase(module, path, key, identity, mode) {
  const filenamePointer = module.allocateUTF8(path);
  const outputPointer = module._malloc(8);
  let databasePointer = 0;
  let handle = 0;
  try {
    const openResult = mode === 'create'
      ? module._phase0442a5_open_new(filenamePointer, outputPointer, outputPointer + 4)
      : module._phase0442a5_open_existing(filenamePointer, outputPointer, outputPointer + 4);
    databasePointer = module.getValue(outputPointer, 'i32');
    handle = module.getValue(outputPointer + 4, 'i32');
    if (openResult !== 0 || !databasePointer || !handle) {
      throw new Error(`Open failed: ${openResult}`);
    }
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
        assert.equal(
          module._phase0442a5_initialize(handle, identityPointer, 16),
          0
        );
      } finally {
        module.HEAPU8.fill(0, identityPointer, identityPointer + 16);
        module._free(identityPointer);
      }
    }
    assert.equal(module._phase0442a5_install_authorizer(handle), 0);
    return {
      handle,
      database: new Phase0442a5Database(module, databasePointer, handle)
    };
  } finally {
    module._free(outputPointer);
    module._free(filenamePointer);
  }
}

test('sqlite3_backup copies data and rebinds target identity/revision', async () => {
  const module = await initHistoricalSqlcipher();
  assert.equal(typeof module._phase0443_4_copy_database, 'function');
  assert.equal(typeof module._sqlite3_backup_init, 'function');
  assert.equal(typeof module._sqlite3_backup_step, 'function');
  assert.equal(typeof module._sqlite3_backup_finish, 'function');

  const keyA = new Uint8Array(32).fill(0x41);
  const keyB = new Uint8Array(32).fill(0x42);
  const identityA = new Uint8Array(16).fill(0xa1);
  const identityB = new Uint8Array(16).fill(0xb2);
  const sourcePath = '/phase0443_4-source.db';
  const targetPath = '/phase0443_4-target.db';

  let source;
  let target;
  try {
    source = await prepareDatabase(module, sourcePath, keyA, identityA, 'create');
    source.database.exec('CREATE TABLE parent(id INTEGER PRIMARY KEY, label TEXT)');
    source.database.exec('CREATE TABLE child(id INTEGER PRIMARY KEY, parent_id INTEGER REFERENCES parent(id))');
    source.database.exec('CREATE TABLE sample(id INTEGER PRIMARY KEY, payload BLOB)');
    source.database.exec('CREATE UNIQUE INDEX child_parent_uq ON child(parent_id)');
    source.database.exec('CREATE VIEW parent_view AS SELECT id,label FROM parent');
    source.database.exec('CREATE TRIGGER parent_insert AFTER INSERT ON parent BEGIN UPDATE parent SET label=label WHERE id=NEW.id; END');
    source.database.exec('INSERT INTO parent VALUES(1,?)', ['historisch-äöü']);
    source.database.exec('INSERT INTO child VALUES(1,1)');
    source.database.exec('INSERT INTO sample VALUES(1,?)', [new Uint8Array([1, 2, 3, 4])]);

    target = await prepareDatabase(module, targetPath, keyB, identityB, 'create');
    const sourceIdentityPointer = module._malloc(16);
    const sourceRevisionPointer = module._malloc(8);
    try {
      module.HEAPU8.set(identityA, sourceIdentityPointer);
      assert.equal(
        module._phase0442a5_read_metadata(
          source.handle,
          sourceIdentityPointer,
          sourceRevisionPointer
        ),
        0
      );
      const sourceRevision = module.getValue(sourceRevisionPointer, 'i64');
      assert.equal(
        module._phase0443_4_mark_historical_source(
          source.handle,
          sourceIdentityPointer,
          16,
          sourceRevision
        ),
        0
      );
    } finally {
      module.HEAPU8.fill(0, sourceIdentityPointer, sourceIdentityPointer + 16);
      module.HEAPU8.fill(0, sourceRevisionPointer, sourceRevisionPointer + 8);
      module._free(sourceIdentityPointer);
      module._free(sourceRevisionPointer);
    }
    assert.equal(
      module._phase0443_4_prepare_historical_target(target.handle),
      0
    );
    const identityPointer = module._malloc(16);
    try {
      module.HEAPU8.set(identityB, identityPointer);
      assert.equal(
        module._phase0443_4_copy_database(source.handle, target.handle, identityPointer, 16),
        0
      );
    } finally {
      module.HEAPU8.fill(0, identityPointer, identityPointer + 16);
      module._free(identityPointer);
    }

    assert.deepEqual(source.database.query('SELECT label FROM parent'), [
      { label: 'historisch-äöü' }
    ]);
    assert.deepEqual(target.database.query('SELECT label FROM parent'), [
      { label: 'historisch-äöü' }
    ]);
    assert.equal(target.database.query('SELECT * FROM parent_view')[0].label, 'historisch-äöü');
    assert.deepEqual(target.database.query('PRAGMA foreign_key_check'), []);
    assert.equal(target.database.query('PRAGMA integrity_check')[0].integrity_check, 'ok');

    const readIdentityPointer = module._malloc(16);
    const revisionPointer = module._malloc(8);
    try {
      const read = module._phase0442a5_read_metadata(
        target.handle,
        readIdentityPointer,
        revisionPointer
      );
      assert.equal(read, 0);
      assert.deepEqual(
        Array.from(module.HEAPU8.slice(readIdentityPointer, readIdentityPointer + 16)),
        Array.from(identityB)
      );
      assert.equal(module.getValue(revisionPointer, 'i64'), 1n);
    } finally {
      module.HEAPU8.fill(0, readIdentityPointer, readIdentityPointer + 16);
      module.HEAPU8.fill(0, revisionPointer, revisionPointer + 8);
      module._free(readIdentityPointer);
      module._free(revisionPointer);
    }

    assert.equal(module._phase0442a5_close(source.handle), 0);
    assert.equal(module._phase0442a5_close(target.handle), 0);
    source.database.closed = true;
    target.database.closed = true;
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
});
