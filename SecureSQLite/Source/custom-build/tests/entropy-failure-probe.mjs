import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

if (process.argv.length !== 3) {
  throw new Error('Usage: node entropy-failure-probe.mjs <checkout>');
}

const root = resolve(process.argv[2]);
const { default: initModule } = await import(pathToFileURL(resolve(root, 'dist', 'sqlcipher.mjs')));
const { SQLiteAPI } = await import(pathToFileURL(resolve(root, 'lib', 'sqlite-api.mjs')));
const diagnostics = [];
const module = await initModule({ printErr: message => diagnostics.push(String(message)) });
const sqlite = new SQLiteAPI(module);
const originalOpen = module._sqlite3_open;
let interruptedPointer;
module._sqlite3_open = (name, pointer) => {
  module.setValue(pointer, 0, 'i32');
  try {
    return originalOpen(name, pointer);
  } catch (error) {
    interruptedPointer = module.getValue(pointer, 'i32');
    throw error;
  }
};

const originalRandom = crypto.getRandomValues;
let requests = 0;
let failure;
crypto.getRandomValues = () => {
  requests++;
  throw new Error('synthetic entropy failure');
};
try {
  try {
    const db = sqlite.open('/entropy-failure-probe.db');
    db.close();
  } catch (error) {
    failure = error;
  }
} finally {
  crypto.getRandomValues = originalRandom;
}
assert.ok(requests > 0, 'Entropy failure was not triggered');
assert.ok(failure instanceof Error, 'Database unexpectedly opened without entropy');

const db = sqlite.open('/entropy-recovery-probe.db');
try {
  db.exec('CREATE TABLE probe(value INTEGER); INSERT INTO probe VALUES(42)');
  assert.equal(db.query('SELECT value FROM probe')[0].value, '42');
} finally {
  db.close();
}
console.log(JSON.stringify({
  requests,
  failure: failure.message,
  interruptedPointer,
  diagnostics,
  subsequentOpen: 'passed',
}));
