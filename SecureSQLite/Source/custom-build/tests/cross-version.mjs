import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

if (process.argv.length !== 4) {
  throw new Error('Usage: node cross-version.mjs <first-checkout> <second-checkout>');
}

async function load(root) {
  const moduleUrl = pathToFileURL(resolve(root, 'lib', 'sqlite-api.mjs'));
  return (await import(moduleUrl.href)).init();
}

const first = await load(process.argv[2]);
const second = await load(process.argv[3]);
const password = 'synthetic-cross-version-password';
const rawKey = "x'000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f'";
const wrongRawKey = "x'100102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f'";
const marker = 'synthetic-cross-version-ä😀';

function open(api, file, mode, wrong = false) {
  const db = api.open(file, mode === 'password' ? (wrong ? 'incorrect-password' : password) : null);
  if (mode === 'raw') db.exec(`PRAGMA key = "${wrong ? wrongRawKey : rawKey}"`);
  return db;
}

for (const [label, source, destination] of [
  ['first-to-second', first, second],
  ['second-to-first', second, first],
]) {
  for (const mode of ['password', 'raw']) {
    const sourcePath = `/cross-${label}-${mode}.db`;
    const destinationPath = `/import-${label}-${mode}.db`;
    const created = open(source, sourcePath, mode);
    try {
      created.exec('CREATE TABLE sample(value TEXT NOT NULL)');
      created.query('INSERT INTO sample(value) VALUES(?)', [marker]);
    } finally {
      created.close();
    }

    const encrypted = source.module.FS.readFile(sourcePath).slice();
    assert.notEqual(new TextDecoder().decode(encrypted.subarray(0, 16)), 'SQLite format 3\0');
    assert.equal(new TextDecoder().decode(encrypted).includes(marker), false);
    destination.module.FS.writeFile(destinationPath, encrypted);

    const reopened = open(destination, destinationPath, mode);
    try {
      assert.equal(reopened.query('SELECT value FROM sample')[0].value, marker);
      assert.equal(reopened.query('PRAGMA integrity_check')[0].integrity_check, 'ok');
      assert.deepEqual(reopened.query('PRAGMA cipher_integrity_check'), []);
    } finally {
      reopened.close();
    }

    const rejected = open(destination, destinationPath, mode, true);
    try {
      assert.throws(() => rejected.query('SELECT count(*) FROM sqlite_master'));
    } finally {
      rejected.close();
    }
    source.module.FS.unlink(sourcePath);
    destination.module.FS.unlink(destinationPath);
    console.log(`${label} ${mode}: passed`);
  }
}
