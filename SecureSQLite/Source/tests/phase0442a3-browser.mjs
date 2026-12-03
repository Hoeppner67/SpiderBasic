import initSqlcipher from '../dist/phase0442a3/sqlcipher.mjs';
import { Phase0442Database } from '../src/phase0442-snapshot.mjs';
import { Phase0442a3Adapter } from '../src/phase0442a3/sqlcipher-adapter.mjs';
import { applyRawKeyToWasm } from '../src/phase0442a3/wasm-key-transfer.mjs';

const SQLITE_OK = 0;
const SQLITE_MISUSE = 21;
const module = await initSqlcipher();
const adapter = new Phase0442a3Adapter(module);
const output = document.querySelector('#report');
const status = document.querySelector('#status');
const key = Uint8Array.from({ length: 32 }, (_, index) => (index * 17 + 3) & 0xff);
const report = {
  phase: '0.4.4.2a.3b',
  generatedAt: new Date().toISOString(),
  browser: {
    userAgent: navigator.userAgent,
    brand: navigator.userAgentData?.brands?.find(item => item.brand === 'Chromium')?.version || null
  },
  runtimeVersions: null,
  tests: []
};

function check(condition, message) {
  if (!condition) throw new Error(message);
}

function equal(actual, expected, message) {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(`${message}: ${JSON.stringify(actual)}`);
  }
}

function testPath(label) {
  return `/phase0442a3-${label}-${crypto.randomUUID()}.db`;
}

function fileExists(path) {
  return module.FS.analyzePath(path).exists;
}

function removeFile(path) {
  if (fileExists(path)) module.FS.unlink(path);
  for (const suffix of ['-journal', '-wal', '-shm']) {
    if (fileExists(path + suffix)) module.FS.unlink(path + suffix);
  }
}

function allocateManagedDatabase(path, open = '_phase0442a3_open_new') {
  const filenamePointer = module.allocateUTF8(path);
  const outputPointer = module._malloc(8);
  check(filenamePointer && outputPointer, 'Unable to allocate database-open memory.');
  try {
    module.HEAPU8.fill(0, outputPointer, outputPointer + 8);
    const result = module[open](filenamePointer, outputPointer, outputPointer + 4);
    const databasePointer = module.getValue(outputPointer, 'i32');
    const handle = module.getValue(outputPointer + 4, 'i32');
    return { result, databasePointer, handle };
  } finally {
    module._free(outputPointer);
    module._free(filenamePointer);
  }
}

function allocateSqliteDatabase(path) {
  const filenamePointer = module.allocateUTF8(path);
  const outputPointer = module._malloc(4);
  check(filenamePointer && outputPointer, 'Unable to allocate SQLite-open memory.');
  try {
    module.HEAPU8.fill(0, outputPointer, outputPointer + 4);
    const result = module._sqlite3_open(filenamePointer, outputPointer);
    return { result, databasePointer: module.getValue(outputPointer, 'i32') };
  } finally {
    module._free(outputPointer);
    module._free(filenamePointer);
  }
}

function rawKeyPragma(bytes) {
  const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
  return `PRAGMA key = "x'${hex}'"`;
}

async function mustReject(promise, message) {
  try {
    await promise;
  } catch {
    return;
  }
  throw new Error(`${message} was accepted.`);
}

function closeManaged(database, handle) {
  const result = module._phase0442a3_close(handle);
  if (result === SQLITE_OK) database.closed = true;
  return result;
}

function closeSqlite(database) {
  const result = module._sqlite3_close(database.dbPtr);
  if (result === SQLITE_OK) database.closed = true;
  return result;
}

async function runTest(id, description, action) {
  const start = performance.now();
  try {
    const detail = await action();
    report.tests.push({
      id,
      description,
      status: 'PASSED',
      ms: performance.now() - start,
      ...(detail === undefined ? {} : { detail })
    });
  } catch (error) {
    report.tests.push({
      id,
      description,
      status: 'FAILED',
      ms: performance.now() - start,
      error: String(error.message || error)
    });
  }
  output.textContent = JSON.stringify(report, null, 2);
}

await runTest('V01', 'Read SQLCipher runtime version from the candidate module', () => {
  const path = testPath('version');
  const database = allocateManagedDatabase(path);
  check(database.result === SQLITE_OK && database.databasePointer && database.handle,
    'Managed database opening failed.');
  const db = new Phase0442Database(module, database.databasePointer);
  try {
    applyRawKeyToWasm(module, database.handle, key);
    report.runtimeVersions = {
      sqlite: db.query('SELECT sqlite_version() AS version')[0]?.version,
      sqlcipher: db.query('PRAGMA cipher_version')[0]?.cipher_version
    };
    check(typeof report.runtimeVersions.sqlcipher === 'string', 'SQLCipher version is unavailable.');
    return report.runtimeVersions;
  } finally {
    check(closeManaged(db, database.handle) === SQLITE_OK, 'Version probe close failed.');
    removeFile(path);
  }
});

await runTest('K01', 'Raw-key bridge writes a database readable through SQLCipher PRAGMA x-hex', () => {
  const path = testPath('bridge-to-pragma');
  const opened = allocateManagedDatabase(path);
  check(opened.result === SQLITE_OK && opened.databasePointer && opened.handle,
    'Managed database opening failed.');
  const managed = new Phase0442Database(module, opened.databasePointer);
  let standard;
  try {
    applyRawKeyToWasm(module, opened.handle, key);
    managed.exec('CREATE TABLE sample(value TEXT NOT NULL)');
    managed.exec('INSERT INTO sample(value) VALUES(?)', ['SYNTHETIC-BRIDGE-TO-PRAGMA']);
    check(closeManaged(managed, opened.handle) === SQLITE_OK, 'Managed database close failed.');

    const rawOpen = allocateSqliteDatabase(path);
    check(rawOpen.result === SQLITE_OK && rawOpen.databasePointer, 'Standard SQLite open failed.');
    standard = new Phase0442Database(module, rawOpen.databasePointer);
    standard.query(rawKeyPragma(key));
    equal(standard.query('SELECT value FROM sample'),
      [{ value: 'SYNTHETIC-BRIDGE-TO-PRAGMA' }], 'PRAGMA raw-key round trip');
    return { keyBytes: key.byteLength, interoperable: true };
  } finally {
    if (standard && !standard.closed) check(closeSqlite(standard) === SQLITE_OK, 'Standard SQLite close failed.');
    if (!managed.closed) check(closeManaged(managed, opened.handle) === SQLITE_OK, 'Managed database cleanup failed.');
    removeFile(path);
  }
});

await runTest('K02', 'SQLCipher PRAGMA raw-key database opens through the managed bridge', async () => {
  const path = testPath('pragma-to-bridge');
  const rawOpen = allocateSqliteDatabase(path);
  check(rawOpen.result === SQLITE_OK && rawOpen.databasePointer, 'Standard SQLite open failed.');
  const standard = new Phase0442Database(module, rawOpen.databasePointer);
  try {
    standard.query(rawKeyPragma(key));
    standard.exec('CREATE TABLE sample(value TEXT NOT NULL)');
    standard.exec('INSERT INTO sample(value) VALUES(?)', ['SYNTHETIC-PRAGMA-TO-BRIDGE']);
  } finally {
    check(closeSqlite(standard) === SQLITE_OK, 'Standard SQLite close failed.');
  }

  const wrongKey = new Uint8Array(32).fill(0xa6);
  await mustReject(adapter.openExisting(path, wrongKey), 'Wrong-key open');
  check(fileExists(path), 'Wrong-key handling removed the existing database.');
  const session = await adapter.openExisting(path, key);
  try {
    equal(await session.query('SELECT value FROM sample'),
      [{ value: 'SYNTHETIC-PRAGMA-TO-BRIDGE' }], 'managed raw-key round trip');
  } finally {
    await session.release();
    try {
      await session.deleteTemporaryFile();
      throw new Error('An existing database file was deleted by a non-owner session.');
    } catch (error) {
      check(error.code === 'ERR_FILE_OWNERSHIP', 'Existing-file deletion failed for an unexpected reason.');
    }
    check(fileExists(path), 'A non-owner session removed the existing database.');
    removeFile(path);
  }
  return { wrongKeyRejected: true, existingFilePreserved: true };
});

await runTest('K03', 'Concurrent encrypted databases and snapshot restore remain isolated', async () => {
  const first = await adapter.createDatabase();
  const second = await adapter.createDatabase();
  let restored;
  try {
    await first.exec('CREATE TABLE sample(value TEXT NOT NULL)');
    await first.exec('INSERT INTO sample(value) VALUES(?)', ['SYNTHETIC-DATABASE-ONE']);
    await second.exec('CREATE TABLE sample(value TEXT NOT NULL)');
    await second.exec('INSERT INTO sample(value) VALUES(?)', ['SYNTHETIC-DATABASE-TWO']);
    equal(await first.query('SELECT value FROM sample'),
      [{ value: 'SYNTHETIC-DATABASE-ONE' }], 'first database isolation');
    equal(await second.query('SELECT value FROM sample'),
      [{ value: 'SYNTHETIC-DATABASE-TWO' }], 'second database isolation');

    const snapshot = await first.snapshot();
    check(snapshot.byteLength > 16, 'Encrypted snapshot is unexpectedly small.');
    check(new TextDecoder().decode(snapshot).indexOf('SYNTHETIC-DATABASE-ONE') === -1,
      'Snapshot contains plaintext marker data.');
    await first.close();
    restored = await adapter.restoreSnapshot(first, snapshot);
    equal(await restored.query('SELECT value FROM sample'),
      [{ value: 'SYNTHETIC-DATABASE-ONE' }], 'restored snapshot contents');
    return { independentDatabases: 2, restoredBytes: snapshot.byteLength };
  } finally {
    if (restored) {
      await restored.release();
      await restored.deleteTemporaryFile();
    }
    await first.deleteTemporaryFile();
    await second.release();
    await second.deleteTemporaryFile();
  }
});

await runTest('L01', 'Snapshot restore transfers exclusive key ownership from the closed source', async () => {
  const source = await adapter.createDatabase();
  await source.exec('CREATE TABLE sample(value TEXT NOT NULL)');
  await source.exec('INSERT INTO sample(value) VALUES(?)', ['SYNTHETIC-RESTORE-OWNERSHIP']);
  const snapshot = await source.snapshot();
  await source.close();
  let target;
  let sourceReopened = false;
  try {
    target = await adapter.restoreSnapshot(source, snapshot);
    try {
      sourceReopened = await source.reopen();
    } catch (error) {
      check(error.code === 'ERR_DATABASE_STATE', 'Source reopen failed for an unexpected reason.');
    }
    check(!sourceReopened, 'The source database reopened after key ownership was transferred.');
    equal(await target.query('SELECT value FROM sample'),
      [{ value: 'SYNTHETIC-RESTORE-OWNERSHIP' }], 'restored target contents');
    return { sourceCannotReopen: true };
  } finally {
    if (sourceReopened) await source.close();
    if (target) {
      await target.release();
      await target.deleteTemporaryFile();
    }
    await source.deleteTemporaryFile();
  }
});

await runTest('L02', 'A transferred source permits only one successful snapshot restore', async () => {
  const source = await adapter.createDatabase();
  await source.exec('CREATE TABLE sample(value INTEGER)');
  const snapshot = await source.snapshot();
  await source.close();
  let firstTarget;
  let secondTarget;
  try {
    class ForgedLengthSnapshot extends Uint8Array {
      get byteLength() {
        return snapshot.byteLength;
      }
    }
    try {
      await adapter.restoreSnapshot(source, new ForgedLengthSnapshot(0));
      throw new Error('Malformed snapshot length was accepted.');
    } catch (error) {
      check(error.code === 'ERR_SNAPSHOT_FORMAT', 'Malformed snapshot failed for an unexpected reason.');
    }
    firstTarget = await adapter.restoreSnapshot(source, snapshot);
    try {
      secondTarget = await adapter.restoreSnapshot(source, snapshot);
    } catch (error) {
      check(error.code === 'ERR_SNAPSHOT_SOURCE', 'Second restore failed for an unexpected reason.');
    }
    check(!secondTarget, 'A second database acquired the transferred key.');
    return { malformedSnapshotRejected: true, successfulRestores: 1 };
  } finally {
    if (secondTarget) await secondTarget.close();
    if (firstTarget) {
      await firstTarget.release();
      await firstTarget.deleteTemporaryFile();
    }
    if (secondTarget) await secondTarget.deleteTemporaryFile();
    await source.deleteTemporaryFile();
  }
});

await runTest('L03', 'Reopen and release cannot reactivate a stale database state', async () => {
  const session = await adapter.createDatabase();
  await session.exec('CREATE TABLE sample(value INTEGER)');
  await session.close();
  const reopening = session.reopen();
  await mustReject(session.release(), 'Release during reopen');
  check(await reopening, 'Reopen did not complete after the conflicting release was rejected.');
  await session.close();
  await session.release();
  await session.deleteTemporaryFile();
  return { conflictingReleaseRejected: true, finalReleaseCompleted: true };
});

await runTest('L04', 'Close and release serialize without leaking an open handle', async () => {
  const session = await adapter.createDatabase();
  await session.exec('CREATE TABLE sample(value INTEGER)');
  const closing = session.close();
  await mustReject(session.release(), 'Release during close');
  check(await closing, 'Close did not complete.');
  check(await session.release(), 'Release after close did not complete.');
  await session.deleteTemporaryFile();
  return { conflictingReleaseRejected: true, closedBeforeRelease: true };
});

await runTest('S01', 'Snapshot refuses a database file with another open connection', async () => {
  const path = testPath('shared-snapshot');
  const opened = allocateManagedDatabase(path);
  check(opened.result === SQLITE_OK && opened.handle, 'Shared-file test database creation failed.');
  const rawDatabase = new Phase0442Database(module, opened.databasePointer);
  let first;
  let second;
  try {
    applyRawKeyToWasm(module, opened.handle, key);
    rawDatabase.exec('CREATE TABLE sample(value TEXT NOT NULL)');
    rawDatabase.exec('INSERT INTO sample(value) VALUES(?)', ['SYNTHETIC-SHARED-FILE']);
    check(closeManaged(rawDatabase, opened.handle) === SQLITE_OK, 'Shared-file source close failed.');

    first = await adapter.openExisting(path, key);
    second = await adapter.openExisting(path, key);
    try {
      await first.snapshot();
      throw new Error('Snapshot was accepted while a second connection was open.');
    } catch (error) {
      check(error.code === 'ERR_SNAPSHOT_SHARED', 'Shared-file snapshot failed for an unexpected reason.');
    }
    return { concurrentConnections: 2, snapshotRejected: true };
  } finally {
    if (second) await second.release();
    if (first) await first.release();
    if (!rawDatabase.closed) closeManaged(rawDatabase, opened.handle);
    removeFile(path);
  }
});

await runTest('S02', 'Existing WAL databases are rejected without file removal', async () => {
  const path = testPath('wal-existing');
  const opened = allocateManagedDatabase(path);
  check(opened.result === SQLITE_OK && opened.handle, 'WAL test database creation failed.');
  const rawDatabase = new Phase0442Database(module, opened.databasePointer);
  try {
    applyRawKeyToWasm(module, opened.handle, key);
    const journalMode = rawDatabase.query('PRAGMA journal_mode=WAL')[0]?.journal_mode;
    check(journalMode === 'wal', `Unable to enable WAL for the regression test: ${journalMode}.`);
    rawDatabase.exec('CREATE TABLE sample(value INTEGER)');
    check(closeManaged(rawDatabase, opened.handle) === SQLITE_OK, 'WAL test database close failed.');

    let accepted;
    try {
      accepted = await adapter.openExisting(path, key);
    } catch (error) {
      check(error.code === 'ERR_DATABASE_JOURNAL', 'WAL database failed for an unexpected reason.');
    }
    if (accepted) {
      await accepted.release();
      throw new Error('An existing WAL database was accepted.');
    }
    check(fileExists(path), 'Rejected WAL database was removed.');
    return { walRejected: true, sourceFilePreserved: true };
  } finally {
    if (!rawDatabase.closed) closeManaged(rawDatabase, opened.handle);
    removeFile(path);
  }
});

await runTest('S03', 'Snapshot leaves an active transaction untouched', async () => {
  const session = await adapter.createDatabase();
  try {
    await session.exec('CREATE TABLE sample(value INTEGER)');
    await session.exec('BEGIN');
    await session.exec('INSERT INTO sample(value) VALUES(7)');
    try {
      await session.snapshot();
      throw new Error('Snapshot was accepted during an active transaction.');
    } catch (error) {
      check(error.code === 'ERR_SNAPSHOT_BUSY', 'Active-transaction snapshot failed unexpectedly.');
    }
    await session.exec('ROLLBACK');
    equal(await session.query('SELECT count(*) AS n FROM sample'), [{ n: '0' }],
      'snapshot must not commit an active transaction');
    return { activeTransactionRejected: true, explicitRollbackPreserved: true };
  } finally {
    await session.release();
    await session.deleteTemporaryFile();
  }
});

await runTest('S04', 'WASM failure poisons every adapter sharing one module instance', async () => {
  const isolatedModule = await initSqlcipher();
  const firstAdapter = new Phase0442a3Adapter(isolatedModule);
  const secondAdapter = new Phase0442a3Adapter(isolatedModule);
  const first = await firstAdapter.createDatabase();
  const second = await secondAdapter.createDatabase();
  isolatedModule._phase0442a3_transaction_state = () => {
    throw new Error('synthetic snapshot-state failure');
  };
  try {
    try {
      await first.snapshot();
      throw new Error('A throwing WASM state call was accepted.');
    } catch (error) {
      check(error.code === 'ERR_WASM_POISONED', 'WASM state failure was not reported as poisoned.');
    }
    check(firstAdapter.poisoned && secondAdapter.poisoned,
      'A second adapter did not observe the shared module poison state.');
    try {
      await second.query('SELECT 1');
      throw new Error('A sibling adapter accepted SQL after WASM poisoning.');
    } catch (error) {
      check(error.code === 'ERR_DATABASE_UNAVAILABLE',
        'The sibling adapter failed for an unexpected reason after poisoning.');
    }
    return { modulePoisonShared: true, siblingOperationsBlocked: true };
  } finally {
    isolatedModule._phase0442a3_transaction_state = () => {
      throw new Error('module is intentionally poisoned after the regression probe');
    };
  }
});

await runTest('F01', 'Plaintext and corrupt files are rejected without removal', async () => {
  const plaintextPath = testPath('plaintext');
  const corruptPath = testPath('corrupt');
  const plaintext = new Uint8Array(32);
  plaintext.set(new TextEncoder().encode('SQLite format 3\0'));
  module.FS.writeFile(plaintextPath, plaintext);
  module.FS.writeFile(corruptPath, new Uint8Array(64).fill(0x3c));
  try {
    await mustReject(adapter.openExisting(plaintextPath, key), 'Plaintext open');
    await mustReject(adapter.openExisting(corruptPath, key), 'Corrupt-file open');
    check(fileExists(plaintextPath) && fileExists(corruptPath),
      'A rejected existing file was removed.');
    return { plaintextRejected: true, corruptRejected: true, filesPreserved: true };
  } finally {
    removeFile(plaintextPath);
    removeFile(corruptPath);
  }
});

await runTest('F02', 'Exclusive creation and invalid managed handles are rejected safely', () => {
  const path = testPath('exclusive');
  const opened = allocateManagedDatabase(path);
  check(opened.result === SQLITE_OK && opened.handle, 'Initial managed database creation failed.');
  const db = new Phase0442Database(module, opened.databasePointer);
  try {
    applyRawKeyToWasm(module, opened.handle, key);
    let duplicateKeyRejected = false;
    try {
      applyRawKeyToWasm(module, opened.handle, key);
    } catch (error) {
      duplicateKeyRejected = error.code === 'ERR_RAW_KEY';
    }
    check(duplicateKeyRejected, 'The managed handle accepted a second raw-key application.');
    check(module._phase0442a3_install_authorizer(opened.handle) === SQLITE_OK,
      'Authorizer installation failed.');
    check(module._phase0442a3_install_authorizer(opened.handle) === SQLITE_MISUSE,
      'The managed handle accepted a second authorizer installation.');
    db.exec('CREATE TABLE sample(value INTEGER)');
    const duplicate = allocateManagedDatabase(path);
    check(duplicate.result !== SQLITE_OK, 'Exclusive creation accepted an existing file.');
    check(module._phase0442a3_close(0x7ffffffe) === SQLITE_MISUSE,
      'Invalid managed handle was accepted.');
    const pointer = module._malloc(32);
    check(pointer, 'Unable to allocate invalid-handle probe memory.');
    try {
      module.HEAPU8.fill(0x5a, pointer, pointer + 32);
      check(module._phase0442a3_apply_raw_key(0x7ffffffe, pointer, 32) === SQLITE_MISUSE,
        'Raw key was applied to an invalid managed handle.');
    } finally {
      module.HEAPU8.fill(0, pointer, pointer + 32);
      module._free(pointer);
    }
    equal(db.query('SELECT count(*) AS n FROM sample'), [{ n: '0' }],
      'original database after duplicate create');
    return {
      exclusiveCreate: true,
      invalidHandlesRejected: true,
      rawKeySetOnce: true,
      authorizerInstalledOnce: true
    };
  } finally {
    check(closeManaged(db, opened.handle) === SQLITE_OK, 'Exclusive-create probe close failed.');
    removeFile(path);
  }
});

report.networkResources = [...new Set(performance.getEntriesByType('resource').map(entry => entry.name))];
report.externalRequests = report.networkResources.filter(url => new URL(url, location.href).origin !== location.origin);
report.tests.push({
  id: 'N01',
  description: 'No external network resources are loaded',
  status: report.externalRequests.length === 0 ? 'PASSED' : 'FAILED',
  ...(report.externalRequests.length === 0 ? {} : { detail: report.externalRequests })
});
report.completedAt = new Date().toISOString();
report.summary = {
  passed: report.tests.filter(item => item.status === 'PASSED').length,
  failed: report.tests.filter(item => item.status === 'FAILED').length
};
const failed = report.summary.failed > 0;
document.body.dataset.phase0442a3bState = failed ? 'FAILED' : 'PASSED';
status.textContent = failed
  ? 'Abgeschlossen: mindestens eine Prüfung fehlgeschlagen.'
  : 'Abgeschlossen: alle ausgeführten Prüfungen bestanden.';
output.textContent = JSON.stringify(report, null, 2);
