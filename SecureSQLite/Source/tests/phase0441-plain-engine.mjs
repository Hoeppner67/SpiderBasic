import assert from 'node:assert/strict';
import test from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { init } from '../vendor/sqlcipher-wasm/lib/sqlite-api.mjs';

test('ordinary SQLite rejects each encrypted SQLCipher export on actual access', async () => {
  const api = await init();
  const key = crypto.getRandomValues(new Uint8Array(32));
  const path = '/phase0441-plain-engine.db';
  const vacuumPath = '/phase0441-plain-engine-vacuum.db';
  const encrypted = api.open(path);
  try {
    const hex = Array.from(key, byte => byte.toString(16).padStart(2, '0')).join('');
    encrypted.exec(`PRAGMA key = "x'${hex}'"`);
    encrypted.exec("CREATE TABLE sample(value); INSERT INTO sample VALUES('synthetic')");
    encrypted.exec(`VACUUM INTO '${vacuumPath}'`);
    const copies = [api.module.FS.readFile(path), api.module.FS.readFile(vacuumPath)];
    assert.equal(encrypted.query('SELECT value FROM sample')[0].value, 'synthetic');
    encrypted.close();
    copies.push(api.module.FS.readFile(path));
    for (const bytes of copies) {
      const plain = new DatabaseSync(':memory:');
      try {
        plain.deserialize(bytes);
        assert.throws(() => plain.prepare('SELECT * FROM sample').all(),
          /not a database|malformed|file is encrypted/i);
      } finally { plain.close(); }
    }
  } finally {
    key.fill(0);
    encrypted.close();
    if (api.module.FS.analyzePath(path).exists) api.module.FS.unlink(path);
    if (api.module.FS.analyzePath(vacuumPath).exists) api.module.FS.unlink(vacuumPath);
  }
});
