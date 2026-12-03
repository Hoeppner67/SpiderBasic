import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

if (process.argv.length < 4 || process.argv.length > 5) {
  throw new Error('Usage: node entropy-path-probe.mjs <checkout> <fail-on-random-call> [fail-count|all]');
}

const root = resolve(process.argv[2]);
const failOnCall = Number(process.argv[3]);
const failCount = process.argv[4] ?? 'all';
const wrapperFormat = process.env.ENTROPY_PROBE_WRAPPER === 'cjs' ? 'cjs' : 'mjs';
if (!Number.isSafeInteger(failOnCall) || failOnCall < 1) {
  throw new Error('fail-on-random-call must be a positive integer');
}
if (failCount !== 'all' && (!Number.isSafeInteger(Number(failCount)) || Number(failCount) < 1)) {
  throw new Error('fail-count must be a positive integer or "all"');
}

const { default: initModule } = await import(pathToFileURL(resolve(root, 'dist', 'sqlcipher.mjs')));
const { SQLiteAPI } = await import(pathToFileURL(resolve(root, 'lib', `sqlite-api.${wrapperFormat}`)));
const diagnostics = [];
const module = await initModule({ printErr: message => diagnostics.push(String(message)) });
const sqlite = new SQLiteAPI(module);
const filename = '/entropy-path-probe.db';
const randomCalls = [];
const openCalls = [];
const originalRandom = globalThis.crypto.getRandomValues.bind(globalThis.crypto);
const originalOpen = module._sqlite3_open;
let interceptedOpen = false;

module._sqlite3_open = (namePointer, dbPointerPointer) => {
  interceptedOpen = true;
  const call = { pointerBefore: module.getValue(dbPointerPointer, 'i32') };
  try {
    call.returnCode = originalOpen(namePointer, dbPointerPointer);
    call.pointerAfter = module.getValue(dbPointerPointer, 'i32');
    openCalls.push(call);
    return call.returnCode;
  } catch (error) {
    call.pointerAtException = module.getValue(dbPointerPointer, 'i32');
    call.exception = { name: error.name, message: error.message, stack: error.stack };
    openCalls.push(call);
    throw error;
  }
};

const fsState = () => ({
  databaseExists: module.FS.analyzePath(filename).exists,
  rootEntries: module.FS.readdir('/').filter(name => name !== '.' && name !== '..').sort(),
  devEntries: module.FS.readdir('/dev').filter(name => name !== '.' && name !== '..').sort(),
  wasmMemoryBytes: module.HEAPU8.byteLength,
});

const before = fsState();
let failure;
globalThis.crypto.getRandomValues = view => {
  const call = { number: randomCalls.length + 1, requestedBytes: view.byteLength };
  const shouldFail = call.number >= failOnCall &&
    (failCount === 'all' || call.number < failOnCall + Number(failCount));
  if (shouldFail) {
    call.outcome = 'injected exception';
    call.stack = new Error('trace entropy callback').stack;
    randomCalls.push(call);
    throw new Error('synthetic entropy failure');
  }
  originalRandom(view);
  call.outcome = 'success';
  randomCalls.push(call);
  return view;
};

try {
  const opened = sqlite.open(filename);
  opened.close();
} catch (error) {
  failure = { name: error.name, message: error.message, stack: error.stack };
} finally {
  globalThis.crypto.getRandomValues = originalRandom;
}

const afterFailure = fsState();
if (module.FS.analyzePath(filename).exists) module.FS.unlink(filename);
let recovery;
const recoveryPath = '/entropy-path-recovery.db';
let recoveryDb;
let recoveryBytes;
try {
  if (failure) {
    try {
      recoveryDb = sqlite.open(recoveryPath);
    } catch (error) {
      recovery = {
        status: error.message.startsWith('Cannot open database: this module must be reinitialized')
          ? 'blocked'
          : 'failed',
        name: error.name,
        message: error.message,
      };
    }
    if (recoveryDb) {
      try {
        recoveryDb.exec('CREATE TABLE unkeyed_probe(value INTEGER); INSERT INTO unkeyed_probe VALUES(42)');
        recovery = { status: 'opened without key', unkeyedWrite: 'passed' };
      } catch (error) {
        recovery = {
          status: 'opened without key',
          unkeyedWrite: 'failed',
          writeError: { name: error.name, message: error.message },
        };
      }
      recoveryDb.setKey('synthetic-entropy-recovery-key');
    }
  } else {
    recoveryDb = sqlite.open(recoveryPath, 'synthetic-entropy-recovery-key');
    recovery = { status: 'opened with key' };
  }
  if (recoveryDb) {
    recoveryDb.exec('CREATE TABLE probe(value INTEGER); INSERT INTO probe VALUES(42)');
    recovery.status = 'passed';
    recovery.value = recoveryDb.query('SELECT value FROM probe')[0].value;
  }
} catch (error) {
  recovery = {
    ...recovery,
    status: 'failed',
    name: error.name,
    message: error.message,
  };
} finally {
  if (recoveryDb && !recoveryDb.closed) recoveryDb.close();
  if (module.FS.analyzePath(recoveryPath).exists) {
    recoveryBytes = module.FS.readFile(recoveryPath).slice();
    module.FS.unlink(recoveryPath);
  }
}
if (recoveryBytes) {
  recovery.header = new TextDecoder().decode(recoveryBytes.subarray(0, 16));
  recovery.fileSize = recoveryBytes.byteLength;
  recovery.encrypted = recoveryBytes.byteLength >= 16 &&
    recovery.header !== 'SQLite format 3\0';
}

let freshInstanceRecovery;
const freshModule = await initModule({ printErr: message => diagnostics.push(String(message)) });
const freshSqlite = new SQLiteAPI(freshModule);
const freshPath = '/entropy-path-fresh-recovery.db';
let freshDb;
let freshBytes;
try {
  freshDb = freshSqlite.open(freshPath, 'synthetic-entropy-fresh-key');
  freshDb.exec('CREATE TABLE probe(value INTEGER); INSERT INTO probe VALUES(42)');
  freshInstanceRecovery = {
    status: 'passed',
    value: freshDb.query('SELECT value FROM probe')[0].value,
  };
} catch (error) {
  freshInstanceRecovery = { status: 'failed', name: error.name, message: error.message };
} finally {
  if (freshDb && !freshDb.closed) freshDb.close();
  if (freshModule.FS.analyzePath(freshPath).exists) {
    freshBytes = freshModule.FS.readFile(freshPath).slice();
    freshModule.FS.unlink(freshPath);
  }
}
if (freshBytes) {
  freshInstanceRecovery.header = new TextDecoder().decode(freshBytes.subarray(0, 16));
  freshInstanceRecovery.fileSize = freshBytes.byteLength;
  freshInstanceRecovery.encrypted = freshBytes.byteLength >= 16 &&
    freshInstanceRecovery.header !== 'SQLite format 3\0';
}

const report = {
  wrapperFormat,
  failOnCall,
  randomCalls,
  openCalls,
  interceptedOpen,
  failure,
  diagnostics,
  before,
  afterFailure,
  afterRecovery: fsState(),
  recovery,
  freshInstanceRecovery,
};
console.log(JSON.stringify(report, null, 2));
if (process.env.EXPECT_FAIL_CLOSED === '1' && failure && recovery.status !== 'blocked') {
  process.exitCode = 1;
}
