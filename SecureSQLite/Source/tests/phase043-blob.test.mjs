import test from 'node:test';
import assert from 'node:assert/strict';
import { init } from '../vendor/sqlcipher-wasm/lib/sqlite-api.mjs';

test('SQLCipher low-level BLOB binding preserves empty and binary data', async () => {
  const sqlite = await init();
  const { module } = sqlite;
  const path = '/phase043-blob-test.db';
  const key = crypto.getRandomValues(new Uint8Array(32));
  const db = sqlite.open(path);
  try {
    const hex = Array.from(key, byte => byte.toString(16).padStart(2, '0')).join('');
    db.exec(`PRAGMA key = "x'${hex}'"`);
    db.exec('CREATE TABLE blobs(value BLOB)');
    const samples = [new Uint8Array(0), new Uint8Array([0]), new Uint8Array([0, 128, 255, 0]),
      Uint8Array.from({ length: 4096 }, (_, index) => index % 256)];
    for (const sample of samples) {
      const sql = module.allocateUTF8('INSERT INTO blobs VALUES (?)');
      const statementPointer = module._malloc(4);
      const data = module._malloc(Math.max(1, sample.length));
      let statement = 0;
      try {
        assert.ok(sql && statementPointer && data);
        assert.equal(module._sqlite3_prepare_v2(db.dbPtr, sql, -1, statementPointer, 0), 0);
        statement = module.getValue(statementPointer, 'i32');
        assert.ok(statement);
        module.HEAPU8.set(sample, data);
        assert.equal(module._sqlite3_bind_blob(statement, 1, data, sample.length, -1), 0);
        assert.equal(module._sqlite3_step(statement), 101);
      } finally {
        if (statement) module._sqlite3_finalize(statement);
        module._free(data);
        module._free(statementPointer);
        module._free(sql);
      }
    }
    const values = db.queryTyped('SELECT value FROM blobs ORDER BY rowid');
    assert.equal(values.length, samples.length);
    for (let i = 0; i < samples.length; i++) {
      assert.equal(values[i].value.type, 'blob');
      assert.deepEqual(values[i].value.value, samples[i]);
    }
  } finally {
    key.fill(0);
    db.close();
    if (module.FS.analyzePath(path).exists) module.FS.unlink(path);
  }
});
