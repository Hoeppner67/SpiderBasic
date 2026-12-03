import initSqlcipher from '../dist/phase0443_5/sqlcipher.mjs';
import { Phase0442a5Adapter } from '../src/phase0442a5/sqlcipher-adapter.mjs';
import { IndexedDBStorageEngine } from '../src/phase0452/indexeddb-storage-engine.mjs';
import {
  createPersistentDataset,
  importPersistentBackup,
  openPersistentDataset,
  validatePersistentBackup
} from '../src/phase0452e/persistent-session.mjs';
import {
  getPersistentSessionTestEngine,
  installBackupImportTestHook,
  installBootstrapTestHook
} from '../src/phase0452e/internal-test-hooks.mjs';
import { installIndexedDBStorageTestHook } from '../src/phase0452/internal-test-hooks.mjs';
import { KeyManager } from '../src/phase0442a5/key-manager.mjs';
import { createKeyEnvelope } from '../src/phase0452e/key-envelope.mjs';

const PASSWORD = 'synthetic-password-for-test';
const NAME_KEY = 'synthetic-phase0452e-database-name';

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function expectCode(operation, code) {
  try {
    await operation();
  } catch (error) {
    if (error.code === code) return;
    throw error;
  }
  throw new Error(`Expected ${code}.`);
}

function equalBytes(left, right) {
  return left instanceof Uint8Array && right instanceof Uint8Array &&
    left.length === right.length && left.every((byte, index) => byte === right[index]);
}

async function deleteDatabase(name) {
  await new Promise((resolve, reject) => {
    const request = indexedDB.deleteDatabase(name);
    request.onsuccess = resolve;
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('Synthetic database cleanup was blocked.'));
  });
}

const STORES = ['datasets', 'snapshots', 'commits', 'keyPackages', 'recoveryKeyPackages'];

async function captureStorage(engine) {
  await engine.initialize({ existingOnly: true });
  const tx = engine.db.transaction(STORES, 'readonly');
  const requests = STORES.map(name => tx.objectStore(name).getAll());
  await new Promise((resolve, reject) => {
    tx.oncomplete = resolve;
    tx.onabort = () => reject(tx.error || new Error('Synthetic capture aborted.'));
  });
  return requests.map(request => request.result);
}

async function replaceStorage(engine, records) {
  await engine.initialize();
  const tx = engine.db.transaction(STORES, 'readwrite');
  const done = new Promise((resolve, reject) => {
    tx.oncomplete = resolve;
    tx.onabort = () => reject(tx.error || new Error('Synthetic replacement aborted.'));
  });
  STORES.forEach((name, index) => {
    const store = tx.objectStore(name);
    store.clear();
    for (const record of records[index]) store.put(record);
  });
  await done;
}

export async function prepareReload() {
  const name = `synthetic-0452e-integration-${crypto.randomUUID()}`;
  const module = await initSqlcipher();
  const session = await createPersistentDataset({ module, databaseName: name, password: PASSWORD });
  await session.exec('CREATE TABLE entries (id INTEGER PRIMARY KEY, label TEXT)');
  await session.exec('INSERT INTO entries(label) VALUES (?)', ['synthetic-one']);
  await session.commit('commit-2');
  sessionStorage.setItem(NAME_KEY, name);
  window.phase0452eSyntheticSession = session;
  return { status: 'PASS', phase: 'prepared', syntheticDataOnly: true };
}

export async function resumeBeforeSecondReload() {
  const name = sessionStorage.getItem(NAME_KEY);
  assert(name && name.startsWith('synthetic-0452e-integration-'), 'Synthetic dataset name is missing.');
  assert(!window.phase0452eSyntheticSession, 'Reload retained an unlocked session.');
  const module = await initSqlcipher();
  await expectCode(
    () => openPersistentDataset({ module, databaseName: name, password: 'synthetic-wrong-password' }),
    'ERR_ENVELOPE_AUTH'
  );
  const session = await openPersistentDataset({ module, databaseName: name, password: PASSWORD });
  assert((await session.query('SELECT label FROM entries')).length === 1, 'First reload lost data.');
  window.phase0452eSyntheticSession = session;
  return { status: 'PASS', phase: 'first-reload', syntheticDataOnly: true };
}

export async function runCommitFailureRegression() {
  const name = `synthetic-0452e-integration-${crypto.randomUUID()}`;
  const module = await initSqlcipher();
  let session;
  try {
    session = await createPersistentDataset({ module, databaseName: name, password: PASSWORD });
    await session.exec('CREATE TABLE entries (id INTEGER PRIMARY KEY, label TEXT)');
    await session.exec('INSERT INTO entries(label) VALUES (?)', ['synthetic-one']);
    const engine = getPersistentSessionTestEngine(session);
    const removeFault = installIndexedDBStorageTestHook(
      engine, stage => stage === 'commit_after_snapshot_put' ? 'abort' : null
    );
    await expectCode(() => session.commit('retry-commit'), 'STORAGE_TRANSACTION_ABORTED');
    await expectCode(() => session.query('SELECT label FROM entries'), 'ERR_COMMIT_PENDING');
    await expectCode(() => session.commit('different-id'), 'ERR_COMMIT_PENDING');
    removeFault();
    await session.commit('retry-commit');
    assert((await engine.readHead('dataset')).snapshotGeneration === 2, 'Retry skipped a snapshot generation.');

    await session.exec('INSERT INTO entries(label) VALUES (?)', ['synthetic-two']);
    const original = engine.commitSnapshot.bind(engine);
    engine.commitSnapshot = async args => {
      await original(args);
      throw Object.assign(new Error('Synthetic completion suppression.'), { code: 'STORAGE_COMMIT_UNKNOWN' });
    };
    await expectCode(() => session.commit('confirmed-but-unknown'), 'STORAGE_COMMIT_UNKNOWN');
    engine.commitSnapshot = original;
    await expectCode(() => session.commit('confirmed-but-unknown'), 'ERR_COMMIT_PENDING');
    assert(await session.resolveCommit() === 'Commit_Confirmed', 'Confirmed commit could not be resolved.');
    assert((await session.query('SELECT label FROM entries')).length === 2, 'Resolved commit changed the database.');

    await session.exec('INSERT INTO entries(label) VALUES (?)', ['synthetic-not-persisted']);
    engine.commitSnapshot = async () => {
      throw Object.assign(new Error('Synthetic unresolved result.'), { code: 'STORAGE_COMMIT_UNKNOWN' });
    };
    await expectCode(() => session.commit('unknown-absent'), 'STORAGE_COMMIT_UNKNOWN');
    engine.commitSnapshot = original;
    assert(await session.resolveCommit() === 'Commit_Unknown', 'Missing operation did not remain unknown.');
    await expectCode(() => session.commit('unknown-absent'), 'ERR_COMMIT_PENDING');
    await session.release();
    session = null;
    session = await openPersistentDataset({ module, databaseName: name, password: PASSWORD });
    assert((await session.query('SELECT label FROM entries')).length === 2,
      'Unknown uncommitted changes were persisted.');
    return { status: 'PASS', checks: [
      'aborted-commit-explicit-retry', 'confirmed-completion-suppressed-resolution',
      'unknown-no-automatic-retry', 'reopen-contains-only-confirmed-data'
    ], syntheticDataOnly: true };
  } finally {
    if (session) await session.release();
    await deleteDatabase(name);
  }
}

export async function runPasswordChangeRegression() {
  const name = `synthetic-0452e-password-change-${crypto.randomUUID()}`;
  const mismatchName = `synthetic-0452e-key-mismatch-${crypto.randomUUID()}`;
  const oldPassword = 'synthetic-password-before-change';
  const newPassword = 'synthetic-password-after-change';
  const finalPassword = 'synthetic-password-after-relock';
  const module = await initSqlcipher();
  let session;
  let mismatchSession;
  let mismatchManager;
  let forgedKeyReference;
  try {
    session = await createPersistentDataset({ module, databaseName: name, password: oldPassword });
    await session.exec('CREATE TABLE entries (id INTEGER PRIMARY KEY, label TEXT)');
    await session.exec('INSERT INTO entries(label) VALUES (?)', ['confirmed']);
    await session.commit('password-change-initial');
    const engine = getPersistentSessionTestEngine(session);
    const before = await engine.readBootstrapState('dataset');

    await expectCode(() => session.changePassword({
      currentPassword: 'synthetic-incorrect-password',
      newPassword
    }), 'ERR_ENVELOPE_AUTH');
    const afterWrongPassword = await engine.readBootstrapState('dataset');
    assert(equalBytes(before.keyPackage.envelope, afterWrongPassword.keyPackage.envelope),
      'Incorrect current password changed the key envelope.');
    assert((await session.query('SELECT label FROM entries')).length === 1,
      'Incorrect current password damaged the active session.');
    await expectCode(() => session.changePassword({
      currentPassword: oldPassword,
      newPassword: 'short'
    }), 'ERR_ENVELOPE_PASSWORD');

    const removeFault = installIndexedDBStorageTestHook(
      engine, stage => stage === 'key_envelope_after_put' ? 'abort' : null
    );
    await expectCode(() => session.changePassword({ currentPassword: oldPassword, newPassword }),
      'STORAGE_TRANSACTION_ABORTED');
    removeFault();
    const afterAbort = await engine.readBootstrapState('dataset');
    assert(equalBytes(before.keyPackage.envelope, afterAbort.keyPackage.envelope),
      'Aborted envelope transaction was not atomic.');

    const originalReplace = engine.replaceKeyEnvelope.bind(engine);
    let unresolvedAttempts = 0;
    engine.replaceKeyEnvelope = async () => {
      unresolvedAttempts++;
      throw Object.assign(new Error('Synthetic unresolved envelope outcome.'), { code: 'STORAGE_COMMIT_UNKNOWN' });
    };
    await expectCode(() => session.changePassword({ currentPassword: oldPassword, newPassword }),
      'STORAGE_COMMIT_UNKNOWN');
    engine.replaceKeyEnvelope = originalReplace;
    assert(unresolvedAttempts === 1, 'Unknown password-change outcome was automatically retried.');
    const afterUnresolved = await engine.readBootstrapState('dataset');
    assert(equalBytes(before.keyPackage.envelope, afterUnresolved.keyPackage.envelope),
      'An unresolved, uncommitted envelope change altered persistent state.');

    engine.replaceKeyEnvelope = async options => {
      await originalReplace(options);
      throw Object.assign(new Error('Synthetic completion suppression.'), { code: 'STORAGE_COMMIT_UNKNOWN' });
    };
    assert(await session.changePassword({ currentPassword: oldPassword, newPassword }),
      'Confirmed envelope replacement was not resolved as successful.');
    engine.replaceKeyEnvelope = originalReplace;
    const afterChange = await engine.readBootstrapState('dataset');
    assert(JSON.stringify(before.head) === JSON.stringify(afterChange.head) &&
      JSON.stringify(before.commit) === JSON.stringify(afterChange.commit) &&
      equalBytes(before.snapshot.bytes, afterChange.snapshot.bytes),
    'Password change modified the data head, commit history, or snapshot.');
    assert(afterChange.keyPackage.packageRevision === 1 &&
      !equalBytes(before.keyPackage.envelope.subarray(48, 76), afterChange.keyPackage.envelope.subarray(48, 76)),
    'Password change did not rotate envelope salt and nonce while preserving package revision.');
    assert((await session.query('SELECT label FROM entries'))[0].label === 'confirmed',
      'Active session stopped working after password change.');

    let releaseChange;
    let signalChange;
    const entered = new Promise(resolve => { signalChange = resolve; });
    const gate = new Promise(resolve => { releaseChange = resolve; });
    engine.replaceKeyEnvelope = async options => {
      signalChange();
      await gate;
      return originalReplace(options);
    };
    const changing = session.changePassword({
      currentPassword: newPassword,
      newPassword: finalPassword
    });
    try {
      await entered;
      let queryCompleted = false;
      const queuedQuery = session.query('SELECT count(*) AS count FROM entries').then(rows => {
        queryCompleted = true;
        return rows;
      });
      await new Promise(resolve => setTimeout(resolve, 0));
      assert(!queryCompleted, 'A session query overlapped an in-flight password change.');
      releaseChange();
      await changing;
      assert(Number((await queuedQuery)[0].count) === 1,
        'A queued query did not resume after password change.');
    } finally {
      releaseChange();
      engine.replaceKeyEnvelope = originalReplace;
      await changing.catch(() => {});
    }

    await session.exec('INSERT INTO entries(label) VALUES (?)', ['uncommitted']);
    await expectCode(() => session.lock(), 'ERR_UNCOMMITTED_CHANGES');
    assert(Number((await session.query('SELECT count(*) AS count FROM entries'))[0].count) === 2,
      'A rejected lock discarded uncommitted session changes.');
    await session.commit('password-change-final-data');
    assert(await session.lock(), 'A clean session did not lock successfully.');
    await expectCode(() => session.query('SELECT label FROM entries'), 'ERR_SESSION_CLOSED');
    session = null;
    await expectCode(
      () => openPersistentDataset({ module, databaseName: name, password: oldPassword }),
      'ERR_ENVELOPE_AUTH'
    );
    await expectCode(
      () => openPersistentDataset({ module, databaseName: name, password: newPassword }),
      'ERR_ENVELOPE_AUTH'
    );
    session = await openPersistentDataset({ module, databaseName: name, password: finalPassword });
    assert((await session.query('SELECT label FROM entries')).length === 2,
      'New password did not reopen the committed database contents.');
    await session.release();
    session = null;

    mismatchSession = await createPersistentDataset({
      module, databaseName: mismatchName, password: oldPassword
    });
    const mismatchEngine = getPersistentSessionTestEngine(mismatchSession);
    const packageBefore = await mismatchEngine.readKeyPackage('dataset');
    mismatchManager = new KeyManager();
    const forged = await createKeyEnvelope({
      password: oldPassword,
      databaseIdentity: packageBefore.envelope.subarray(16, 32),
      keyIdentity: packageBefore.envelope.subarray(32, 48),
      keyManager: mismatchManager,
      owner: {}
    });
    forgedKeyReference = forged.keyReference;
    const transaction = mismatchEngine.db.transaction(['keyPackages'], 'readwrite');
    const done = new Promise((resolve, reject) => {
      transaction.oncomplete = resolve;
      transaction.onabort = () => reject(transaction.error || new Error('Synthetic key substitution aborted.'));
    });
    transaction.objectStore('keyPackages').put({ ...packageBefore, envelope: forged.envelope });
    await done;
    await expectCode(() => mismatchSession.changePassword({
      currentPassword: oldPassword,
      newPassword
    }), 'ERR_PASSWORD_CHANGE_KEY_MISMATCH');
    mismatchSession = null;

    return { status: 'PASS', checks: [
      'wrong-current-password', 'invalid-new-password', 'atomic-envelope-abort',
      'unknown-no-retry-and-readback',
      'data-history-unchanged', 'session-operations-serialized', 'lock-rejects-uncommitted-data',
      'lock-and-bootstrap-unlock', 'active-dek-match-required'
    ], syntheticDataOnly: true };
  } finally {
    if (session) await session.release();
    if (mismatchSession) await mismatchSession.release();
    if (mismatchManager && forgedKeyReference &&
        mismatchManager.status(forgedKeyReference).state !== 'released') {
      await mismatchManager.release(forgedKeyReference, async () => {});
    }
    await deleteDatabase(name);
    await deleteDatabase(mismatchName);
  }
}

export async function runBackupRoundtripRegression() {
  const module = await initSqlcipher();
  const oldPassword = 'synthetic-original-backup-password';
  const newPassword = 'synthetic-updated-backup-password';
  const names = [];
  let source;
  const checks = [];
  const makeName = prefix => {
    const name = `synthetic-0452e-${prefix}-${crypto.randomUUID()}`;
    names.push(name);
    return name;
  };
  const originalName = makeName('backup-source');
  const originalTarget = makeName('backup-original-import');
  const updatedTarget = makeName('backup-updated-import');
  let originalBackup;
  let updatedBackup;
  let sourceIdentity;
  let beforeExport;
  let afterExport;
  try {
    source = await createPersistentDataset({
      module, databaseName: originalName, password: oldPassword
    });
    await source.exec('CREATE TABLE backup_rows (id INTEGER PRIMARY KEY, label TEXT)');
    await source.exec('INSERT INTO backup_rows(label) VALUES (?)', ['before-password-change']);
    await source.commit('backup-source-initial');
    sourceIdentity = source.getDatabaseIdentity();
    const engine = getPersistentSessionTestEngine(source);
    await source.exec('INSERT INTO backup_rows(label) VALUES (?)', ['unconfirmed']);
    await expectCode(() => source.exportBackup({ password: oldPassword }), 'ERR_UNCOMMITTED_CHANGES');
    checks.push('unconfirmed-export-rejected');
    await source.commit('backup-source-confirmed');

    beforeExport = await engine.readBootstrapState('dataset');
    originalBackup = await source.exportBackup({ password: oldPassword });
    afterExport = await engine.readBootstrapState('dataset');
    assert(JSON.stringify(beforeExport.head) === JSON.stringify(afterExport.head) &&
      JSON.stringify(beforeExport.commit) === JSON.stringify(afterExport.commit) &&
      equalBytes(beforeExport.snapshot.bytes, afterExport.snapshot.bytes),
    'Backup export changed the persistent head, commit, or snapshot.');
    assert(beforeExport.head.snapshotGeneration === afterExport.head.snapshotGeneration &&
      beforeExport.head.dataRevision === afterExport.head.dataRevision,
    'Backup export changed the snapshot generation or data revision.');
    beforeCleanup(afterExport);
    afterExport = null;
    checks.push('confirmed-export-does-not-advance-state');

    const originalValidation = await validatePersistentBackup({
      module, backupBytes: originalBackup, password: oldPassword
    });
    assert(originalValidation.valid &&
      equalBytes(originalValidation.databaseIdentity, sourceIdentity),
    'Original backup failed password or identity validation.');
    originalValidation.databaseIdentity.fill(0);
    originalValidation.keyIdentity.fill(0);
    await expectCode(() => validatePersistentBackup({
      module, backupBytes: originalBackup, password: newPassword
    }), 'ERR_ENVELOPE_AUTH');
    checks.push('original-password-and-wrong-password');
    const headerLength = 120 + beforeExport.head.operationId.length;
    for (const [offset, expectedCode] of [
      [headerLength + 80, 'ERR_ENVELOPE_AUTH'],
      [120, 'ERR_BACKUP_AUTH'],
      [headerLength + 124 + 32 + 56, 'ERR_BACKUP_AUTH'],
      [originalBackup.byteLength - 1, 'ERR_BACKUP_AUTH']
    ]) {
      const tampered = originalBackup.slice();
      tampered[offset] ^= 1;
      await expectCode(() => validatePersistentBackup({
        module, backupBytes: tampered, password: oldPassword
      }), expectedCode);
      tampered.fill(0);
    }
    checks.push('tampered-envelope-commit-snapshot-and-package-tag');

    await source.changePassword({ currentPassword: oldPassword, newPassword });
    updatedBackup = await source.exportBackup({ password: newPassword });
    const oldStillValid = await validatePersistentBackup({
      module, backupBytes: originalBackup, password: oldPassword
    });
    oldStillValid.databaseIdentity.fill(0);
    oldStillValid.keyIdentity.fill(0);
    const newValid = await validatePersistentBackup({
      module, backupBytes: updatedBackup, password: newPassword
    });
    newValid.databaseIdentity.fill(0);
    newValid.keyIdentity.fill(0);
    await expectCode(() => validatePersistentBackup({
      module, backupBytes: originalBackup, password: newPassword
    }), 'ERR_ENVELOPE_AUTH');
    await expectCode(() => validatePersistentBackup({
      module, backupBytes: updatedBackup, password: oldPassword
    }), 'ERR_ENVELOPE_AUTH');
    checks.push('password-change-does-not-rewrite-existing-backup');

    await importPersistentBackup({
      module, databaseName: originalTarget, backupBytes: originalBackup, password: oldPassword
    });
    let restored = await openPersistentDataset({
      module, databaseName: originalTarget, password: oldPassword
    });
    try {
      assert(equalBytes(restored.getDatabaseIdentity(), sourceIdentity),
        'Original backup import changed the dataset identity.');
      const state = await getPersistentSessionTestEngine(restored).readBootstrapState('dataset');
      assert(state.head.snapshotGeneration === beforeExport.head.snapshotGeneration &&
        state.head.dataRevision === beforeExport.head.dataRevision,
      'Original backup import changed the snapshot generation or data revision.');
      assert((await restored.query('SELECT label FROM backup_rows ORDER BY id')).map(row => row.label)
        .join('|') === 'before-password-change|unconfirmed',
      'Original backup import changed database contents.');
      checks.push('first-empty-namespace-import-and-bootstrap');
    } finally {
      await restored.release();
      restored = null;
    }

    await importPersistentBackup({
      module, databaseName: updatedTarget, backupBytes: updatedBackup, password: newPassword
    });
    restored = await openPersistentDataset({
      module, databaseName: updatedTarget, password: newPassword
    });
    try {
      assert((await restored.query('SELECT label FROM backup_rows ORDER BY id')).length === 2,
        'Updated-password backup did not restore all rows.');
      checks.push('updated-password-empty-namespace-import');
    } finally {
      await restored.release();
      restored = null;
    }

    const offsetName = makeName('backup-offset-import');
    const offsetBuffer = new Uint8Array(originalBackup.byteLength + 23);
    offsetBuffer.set(originalBackup, 11);
    const offsetView = offsetBuffer.subarray(11, 11 + originalBackup.byteLength);
    const importing = importPersistentBackup({
      module, databaseName: offsetName, backupBytes: offsetView, password: oldPassword
    });
    offsetView.fill(0);
    await importing;
    restored = await openPersistentDataset({
      module, databaseName: offsetName, password: oldPassword
    });
    await restored.release();
    restored = null;
    checks.push('offset-view-and-immediate-mutation');

    return {
      status: 'PASS',
      rounds: 3,
      checks,
      packageBytes: originalBackup.byteLength,
      snapshotGeneration: beforeExport.head.snapshotGeneration,
      dataRevision: beforeExport.head.dataRevision,
      syntheticDataOnly: true
    };
  } finally {
    if (source) await source.release();
    beforeCleanup(beforeExport);
    sourceIdentity?.fill(0);
    originalBackup?.fill(0);
    updatedBackup?.fill(0);
    for (const name of names) await deleteDatabase(name);
  }
}

function beforeCleanup(state) {
  state?.snapshot?.bytes?.fill(0);
  state?.commit?.authenticationTag?.fill(0);
  state?.keyPackage?.envelope?.fill(0);
}

export async function runBackupImportFailureRegression() {
  const module = await initSqlcipher();
  const sourceName = `synthetic-0452e-backup-failure-source-${crypto.randomUUID()}`;
  const targets = [];
  const password = 'synthetic-import-failure-password';
  let source;
  let backup;
  let occupied;
  try {
    source = await createPersistentDataset({ module, databaseName: sourceName, password });
    await source.exec('CREATE TABLE import_rows (value TEXT)');
    await source.exec('INSERT INTO import_rows VALUES (?)', ['confirmed']);
    await source.commit('import-source-commit');
    backup = await source.exportBackup({ password });
    await source.release();
    source = null;
    const invalidTarget = `synthetic-0452e-backup-invalid-${crypto.randomUUID()}`;
    targets.push(invalidTarget);
    const invalidBackup = backup.slice();
    invalidBackup[invalidBackup.length - 1] ^= 1;
    await expectCode(() => importPersistentBackup({
      module, databaseName: invalidTarget, backupBytes: invalidBackup, password
    }), 'ERR_BACKUP_AUTH');
    invalidBackup.fill(0);
    assert(!(await indexedDB.databases()).some(database => database.name === invalidTarget),
      'Invalid backup created or modified its target namespace.');

    const abortStages = [
      'backup_import_after_head_put',
      'backup_import_after_commit_put',
      'backup_import_before_complete'
    ];
    for (const stage of abortStages) {
      const target = `synthetic-0452e-backup-abort-${crypto.randomUUID()}`;
      targets.push(target);
      let removeFault;
      const removeHook = installBackupImportTestHook(target, engine => {
        removeFault = installIndexedDBStorageTestHook(
          engine, current => current === stage ? 'abort' : null
        );
      });
      try {
        await expectCode(() => importPersistentBackup({
          module, databaseName: target, backupBytes: backup, password
        }), 'STORAGE_TRANSACTION_ABORTED');
      } finally {
        removeFault?.();
        removeHook();
      }
      await expectCode(
        () => openPersistentDataset({ module, databaseName: target, password }),
        'STORAGE_DATASET_INCOMPLETE'
      );
      await importPersistentBackup({ module, databaseName: target, backupBytes: backup, password });
      const restored = await openPersistentDataset({ module, databaseName: target, password });
      try {
        assert((await restored.query('SELECT value FROM import_rows'))[0].value === 'confirmed',
          `${stage} recovery did not restore the full backup.`);
      } finally {
        await restored.release();
      }
    }

    const unknownTarget = `synthetic-0452e-backup-unknown-${crypto.randomUUID()}`;
    targets.push(unknownTarget);
    let calls = 0;
    const removeUnknownHook = installBackupImportTestHook(unknownTarget, engine => {
      const original = engine.importBackupState.bind(engine);
      engine.importBackupState = async options => {
        calls++;
        await original(options);
        throw Object.assign(new Error('Synthetic completion suppression.'), {
          code: 'STORAGE_COMMIT_UNKNOWN'
        });
      };
    });
    try {
      await importPersistentBackup({
        module, databaseName: unknownTarget, backupBytes: backup, password
      });
    } finally {
      removeUnknownHook();
    }
    assert(calls === 1, 'Unknown import outcome triggered an automatic storage retry.');
    const unknownRestored = await openPersistentDataset({
      module, databaseName: unknownTarget, password
    });
    await unknownRestored.release();

    const occupiedTarget = `synthetic-0452e-backup-occupied-${crypto.randomUUID()}`;
    targets.push(occupiedTarget);
    occupied = await createPersistentDataset({
      module, databaseName: occupiedTarget, password
    });
    await occupied.exec('CREATE TABLE occupied_rows (value TEXT)');
    await occupied.exec('INSERT INTO occupied_rows VALUES (?)', ['must-survive']);
    await occupied.commit('occupied-commit');
    await occupied.release();
    occupied = null;
    await expectCode(() => importPersistentBackup({
      module, databaseName: occupiedTarget, backupBytes: backup, password
    }), 'STORAGE_CONFLICT');
    occupied = await openPersistentDataset({
      module, databaseName: occupiedTarget, password
    });
    assert((await occupied.query('SELECT value FROM occupied_rows'))[0].value === 'must-survive',
      'Rejected import modified the pre-existing dataset.');
    await occupied.release();

    const concurrentTarget = `synthetic-0452e-backup-concurrent-${crypto.randomUUID()}`;
    targets.push(concurrentTarget);
    let entered;
    let resume;
    const importEntered = new Promise(resolve => { entered = resolve; });
    const gate = new Promise(resolve => { resume = resolve; });
    const removeConcurrentHook = installBackupImportTestHook(concurrentTarget, engine => {
      const original = engine.importBackupState.bind(engine);
      engine.importBackupState = async options => {
        entered();
        await gate;
        return original(options);
      };
    });
    const importInFlight = importPersistentBackup({
      module, databaseName: concurrentTarget, backupBytes: backup, password
    });
    try {
      await importEntered;
      const attempts = await Promise.allSettled(Array.from({ length: 3 }, () =>
        openPersistentDataset({ module, databaseName: concurrentTarget, password })
      ));
      assert(attempts.every(result =>
        result.status === 'rejected' && result.reason.code === 'STORAGE_BUSY'),
      'Concurrent access was not excluded for the duration of backup import.');
    } finally {
      resume();
      removeConcurrentHook();
      await importInFlight.catch(() => {});
    }
    await importInFlight;
    const concurrentRestored = await openPersistentDataset({
      module, databaseName: concurrentTarget, password
    });
    await concurrentRestored.release();

    return {
      status: 'PASS',
      abortRuns: abortStages.length,
      concurrentAttempts: 3,
      checks: [
        'invalid-backup-rejected-before-target-storage',
        'three-atomic-import-aborts-and-recovery',
        'unknown-outcome-readback-without-retry',
        'existing-dataset-preserved',
        'three-concurrent-accesses-rejected'
      ],
      syntheticDataOnly: true
    };
  } finally {
    if (source) await source.release();
    if (occupied) await occupied.release();
    backup?.fill(0);
    await deleteDatabase(sourceName);
    for (const name of targets) await deleteDatabase(name);
  }
}

export async function runBackupLargeRoundtripRegression() {
  const module = await initSqlcipher();
  const databaseName = `synthetic-0452e-backup-25m-source-${crypto.randomUUID()}`;
  const targetName = `synthetic-0452e-backup-25m-target-${crypto.randomUUID()}`;
  const password = 'synthetic-25m-backup-password';
  let source;
  let restored;
  let backup;
  let before;
  try {
    source = await createPersistentDataset({ module, databaseName, password });
    await source.exec('CREATE TABLE large_payloads (id INTEGER PRIMARY KEY, payload BLOB)');
    const payload = new Uint8Array(25 * 1024 * 1024).fill(0x5a);
    payload.set([0, 1, 2, 3, 4, 5, 6, 7], 0);
    payload.set([8, 9, 10, 11, 12, 13, 14, 15], payload.length - 8);
    try {
      await source.exec('INSERT INTO large_payloads(payload) VALUES (?)', [payload]);
    } finally {
      payload.fill(0);
    }
    await source.commit('backup-25m-commit');
    before = await getPersistentSessionTestEngine(source).readBootstrapState('dataset');
    const databaseBytes = Number(new DataView(
      before.snapshot.bytes.buffer,
      before.snapshot.bytes.byteOffset,
      before.snapshot.bytes.byteLength
    ).getBigUint64(48, false));
    backup = await source.exportBackup({ password });
    await validatePersistentBackup({ module, backupBytes: backup, password });
    await importPersistentBackup({
      module, databaseName: targetName, backupBytes: backup, password
    });
    restored = await openPersistentDataset({
      module, databaseName: targetName, password
    });
    const row = (await restored.query(
      'SELECT length(payload) AS payload_length, hex(substr(payload, 1, 8)) AS first_bytes, ' +
      'hex(substr(payload, -8)) AS last_bytes FROM large_payloads WHERE id = 1'
    ))[0];
    assert(Number(row.payload_length) === 25 * 1024 * 1024 &&
      row.first_bytes === '0001020304050607' &&
      row.last_bytes === '08090A0B0C0D0E0F',
    '25-MiB backup roundtrip changed the SQLite BLOB.');
    return {
      status: 'PASS',
      databaseBytes,
      packageBytes: backup.byteLength,
      payloadBytes: 25 * 1024 * 1024,
      checks: ['export', 'package-authentication', 'atomic-import', 'bootstrap', 'blob-content'],
      syntheticDataOnly: true
    };
  } finally {
    if (restored) await restored.release();
    if (source) await source.release();
    beforeCleanup(before);
    backup?.fill(0);
    await deleteDatabase(databaseName);
    await deleteDatabase(targetName);
  }
}

export async function verifyAfterReload() {
  const name = sessionStorage.getItem(NAME_KEY);
  assert(name && name.startsWith('synthetic-0452e-integration-'), 'Synthetic dataset name is missing.');
  assert(!window.phase0452eSyntheticSession, 'Reload retained an unlocked session.');
  const module = await initSqlcipher();
  let session;
  let popup;
  let secondName;
  const engines = [];
  const checks = ['reload-starts-locked'];
  try {
    const adapter = new Phase0442a5Adapter(module);
    await expectCode(() => adapter.restoreSnapshot({}, new Uint8Array(0)), 'ERR_SNAPSHOT_SOURCE');
    checks.push('normal-restore-requires-context');
    await expectCode(
      () => openPersistentDataset({ module, databaseName: name, password: 'synthetic-wrong-password' }),
      'ERR_ENVELOPE_AUTH'
    );
    checks.push('wrong-password');
    session = await openPersistentDataset({ module, databaseName: name, password: PASSWORD });
    const expectedIdentity = session.getDatabaseIdentity();
    const rows = await session.query('SELECT label FROM entries');
    assert(rows.length === 1 && rows[0].label === 'synthetic-one', 'Reloaded database content is wrong.');
    checks.push('correct-password-and-query');

    popup = window.open('/examples/browser/Phase0452b_IndexedDBValidationTest.html', '_blank');
    if (!popup) throw new Error('Second browser window could not be opened.');
    await new Promise((resolve, reject) => {
      popup.addEventListener('load', resolve, { once: true });
      setTimeout(() => reject(new Error('Second browser window load timed out.')), 10000);
    });
    const otherInit = (await popup.eval('import("/dist/phase0443_5/sqlcipher.mjs")')).default;
    const otherModule = await otherInit();
    const other = await popup.eval('import("/src/phase0452e/persistent-session.mjs")');
    await expectCode(() => other.openPersistentDataset({
      module: otherModule, databaseName: name, password: PASSWORD
    }), 'STORAGE_BUSY');
    checks.push('second-window-unlock-rejected');

    const reader = new IndexedDBStorageEngine({ databaseName: name });
    engines.push(reader);
    const oldState = await captureStorage(reader);
    const currentSnapshot = (await reader.readHeadAndSnapshot('dataset')).snapshot.bytes;
    await session.normalRestore(currentSnapshot);
    assert((await session.query('SELECT label FROM entries'))[0].label === 'synthetic-one',
      'NormalRestore after bootstrap failed.');
    checks.push('normal-restore-after-bootstrap');
    const invalidRestore = currentSnapshot.slice();
    invalidRestore[invalidRestore.length - 1] ^= 1;
    await expectCode(() => session.normalRestore(invalidRestore), 'ERR_SNAPSHOT_AUTH');
    await expectCode(() => session.query('SELECT label FROM entries'), 'ERR_SESSION_CLOSED');
    session = null;
    session = await openPersistentDataset({ module, databaseName: name, password: PASSWORD });
    await expectCode(() => session.normalRestore('invalid-input'), 'ERR_SNAPSHOT_FORMAT');
    await expectCode(() => session.query('SELECT label FROM entries'), 'ERR_SESSION_CLOSED');
    session = null;
    session = await openPersistentDataset({ module, databaseName: name, password: PASSWORD });
    checks.push('failed-normal-restore-closes-session');
    await session.exec('INSERT INTO entries(label) VALUES (?)', ['synthetic-two']);
    await session.commit('commit-3');
    const releasedSession = session;
    await session.release();
    session = null;
    await expectCode(() => releasedSession.query('SELECT label FROM entries'), 'ERR_SESSION_CLOSED');
    checks.push('released-session-rejects-operations');
    const attempts = await Promise.allSettled([
      openPersistentDataset({ module, databaseName: name, password: PASSWORD }),
      other.openPersistentDataset({ module: otherModule, databaseName: name, password: PASSWORD })
    ]);
    const winner = attempts.find(result => result.status === 'fulfilled');
    assert(winner && attempts.filter(result => result.status === 'fulfilled').length === 1 &&
      attempts.filter(result => result.status === 'rejected' && result.reason.code === 'STORAGE_BUSY').length === 1,
    'Concurrent unlocks did not produce exactly one session.');
    await winner.value.release();
    checks.push('simultaneous-two-window-unlock');
    const otherSession = await other.openPersistentDataset({
      module: otherModule, databaseName: name, password: PASSWORD
    });
    assert((await otherSession.query('SELECT label FROM entries')).length === 2, 'Second window reopened wrong data.');
    checks.push('second-window-after-release');
    popup.close();
    popup = null;
    for (let attempt = 0; attempt < 40; attempt++) {
      try {
        session = await openPersistentDataset({ module, databaseName: name, password: PASSWORD });
        break;
      } catch (error) {
        if (error.code !== 'STORAGE_BUSY') throw error;
        await new Promise(resolve => setTimeout(resolve, 50));
      }
    }
    assert(session, 'Lock remained held after closing the second browser window.');
    await session.release();
    session = null;
    checks.push('tab-close-releases-session-lock');

    const state = await reader.readBootstrapState('dataset');
    async function alter(store, method, value) {
      const tx = reader.db.transaction([store], 'readwrite');
      const done = new Promise((resolve, reject) => {
        tx.oncomplete = resolve;
        tx.onabort = () => reject(tx.error || new Error('Synthetic alteration aborted.'));
      });
      tx.objectStore(store)[method](value);
      await done;
    }
    const open = () => openPersistentDataset({ module, databaseName: name, password: PASSWORD });
    const damaged = state.snapshot.bytes.slice();
    damaged[damaged.length - 1] ^= 1;
    await alter('snapshots', 'put', { ...state.snapshot, bytes: damaged });
    await expectCode(open, 'ERR_COMMIT_AUTH');
    await alter('snapshots', 'put', state.snapshot);
    checks.push('tampered-snapshot');
    const badTag = state.commit.authenticationTag.slice();
    badTag[0] ^= 1;
    await alter('commits', 'put', { ...state.commit, authenticationTag: badTag });
    await expectCode(open, 'ERR_COMMIT_AUTH');
    await alter('commits', 'put', state.commit);
    checks.push('tampered-commit-authentication');
    async function replaceOperation(id, commit, snapshot, head) {
      const tx = reader.db.transaction(['datasets', 'snapshots', 'commits'], 'readwrite');
      const done = new Promise((resolve, reject) => {
        tx.oncomplete = resolve;
        tx.onabort = () => reject(tx.error || new Error('Synthetic commit substitution aborted.'));
      });
      tx.objectStore('commits').delete(id);
      tx.objectStore('commits').put(commit);
      tx.objectStore('snapshots').put(snapshot);
      tx.objectStore('datasets').put(head);
      await done;
    }
    const forged = 'synthetic-forged-operation';
    await replaceOperation(state.commit.key,
      { ...state.commit, key: forged, operationId: forged },
      { ...state.snapshot, operationId: forged },
      { ...state.head, operationId: forged });
    await expectCode(open, 'ERR_COMMIT_AUTH');
    await replaceOperation(forged, state.commit, state.snapshot, state.head);
    checks.push('coherent-commit-metadata-substitution-rejected');
    popup = window.open('/examples/browser/Phase0452b_IndexedDBValidationTest.html', '_blank');
    if (!popup) throw new Error('Second browser window could not be opened.');
    await new Promise((resolve, reject) => {
      popup.addEventListener('load', resolve, { once: true });
      setTimeout(() => reject(new Error('Second browser window load timed out.')), 10000);
    });
    const rivalModule = await popup.eval('import("/src/phase0452/indexeddb-storage-engine.mjs")');
    const concurrentWriter = new rivalModule.IndexedDBStorageEngine({ databaseName: name });
    engines.push(concurrentWriter);
    const nextBytes = popup.Uint8Array.from(state.snapshot.bytes);
    new popup.DataView(nextBytes.buffer).setBigUint64(32, BigInt(state.head.snapshotGeneration + 1));
    const removeHook = installBootstrapTestHook(name, async () => {
      await expectCode(() => concurrentWriter.commitSnapshot({
        databaseIdentity: 'dataset',
        expectedSnapshotGeneration: state.head.snapshotGeneration,
        expectedManagementRevision: state.head.managementRevision,
        expectedDataRevision: state.head.dataRevision,
        snapshotBytes: nextBytes,
        newSnapshotGeneration: state.head.snapshotGeneration + 1,
        newDataRevision: state.head.dataRevision,
        operationId: 'concurrent-bootstrap-test',
        authenticationTag: new popup.Uint8Array(32),
        authenticated: true
      }), 'STORAGE_BUSY');
      await alter('commits', 'put', { ...state.commit, authenticationTag: badTag });
    });
    try {
      await expectCode(open, 'ERR_SESSION_STATE');
    } finally {
      removeHook();
    }
    assert((await reader.readCommit(state.commit.operationId)).authenticationTag[0] === badTag[0],
      'Failed bootstrap silently overwrote the concurrent alteration.');
    await alter('commits', 'put', state.commit);
    checks.push('state-change-during-bootstrap-rejected');
    checks.push('second-window-commit-during-bootstrap-blocked');
    concurrentWriter.close();
    popup.close();
    popup = null;
    await alter('datasets', 'put', { ...state.head, dataRevision: state.head.dataRevision + 1 });
    await expectCode(open, 'STORAGE_SNAPSHOT_INVALID');
    await expectCode(
      () => createPersistentDataset({ module, databaseName: name, password: PASSWORD }),
      'STORAGE_CONFLICT'
    );
    assert((await reader.readHead('dataset')).dataRevision === state.head.dataRevision + 1,
      'Failed bootstrap silently overwrote the damaged head.');
    await alter('datasets', 'put', state.head);
    await alter('datasets', 'put', { ...state.head, headGeneration: state.head.headGeneration - 1 });
    await expectCode(open, 'STORAGE_DATASET_INCOMPLETE');
    await alter('datasets', 'put', state.head);
    await alter('datasets', 'put', oldState[0][0]);
    await expectCode(open, 'STORAGE_DATASET_INCOMPLETE');
    await alter('datasets', 'put', state.head);
    checks.push('contradictory-revision-and-generation');
    checks.push('partial-rollback-with-newer-records-rejected');
    const damagedEnvelope = state.keyPackage.envelope.slice();
    damagedEnvelope[damagedEnvelope.length - 1] ^= 1;
    await alter('keyPackages', 'put', { ...state.keyPackage, envelope: damagedEnvelope });
    await expectCode(open, 'ERR_ENVELOPE_AUTH');
    await alter('keyPackages', 'put', state.keyPackage);
    checks.push('tampered-key-envelope');
    await alter('commits', 'delete', state.commit.key);
    await expectCode(open, 'STORAGE_DATASET_INCOMPLETE');
    await alter('commits', 'put', state.commit);
    await alter('snapshots', 'delete', state.snapshot.key);
    await expectCode(open, 'STORAGE_SNAPSHOT_INVALID');
    await alter('snapshots', 'put', state.snapshot);
    await alter('datasets', 'delete', state.head.key);
    await expectCode(open, 'STORAGE_DATASET_INCOMPLETE');
    await alter('datasets', 'put', state.head);
    checks.push('missing-head-commit-and-snapshot');
    checks.push('corrupted-dataset-not-overwritten');
    session = await open();
    assert((await session.query('SELECT label FROM entries')).length === 2, 'Tamper tests altered the database.');
    await session.release();
    session = null;
    const descriptor = Object.getOwnPropertyDescriptor(navigator, 'locks');
    Object.defineProperty(navigator, 'locks', { value: undefined, configurable: true });
    try {
      await expectCode(open, 'ERR_STORAGE_LOCK_UNAVAILABLE');
    } finally {
      if (descriptor) Object.defineProperty(navigator, 'locks', descriptor);
      else delete navigator.locks;
    }
    checks.push('missing-web-locks');

    await replaceStorage(reader, oldState);
    session = await open();
    assert((await session.query('SELECT label FROM entries')).length === 1,
      'Complete rollback did not reproduce the earlier authenticated state.');
    await session.release();
    session = null;
    checks.push('complete-rollback-accepted-without-external-anchor');

    secondName = `synthetic-0452e-integration-${crypto.randomUUID()}`;
    session = await createPersistentDataset({ module, databaseName: secondName, password: PASSWORD });
    await session.exec('CREATE TABLE entries (id INTEGER PRIMARY KEY, label TEXT)');
    await session.exec('INSERT INTO entries(label) VALUES (?)', ['synthetic-foreign']);
    await session.commit('foreign-commit');
    await session.release();
    session = null;
    const secondReader = new IndexedDBStorageEngine({ databaseName: secondName });
    engines.push(secondReader);
    const foreignState = await captureStorage(secondReader);
    await alter('keyPackages', 'put', foreignState[3][0]);
    await expectCode(open, 'STORAGE_DATASET_INCOMPLETE');
    await alter('keyPackages', 'put', state.keyPackage);
    checks.push('foreign-key-envelope-rejected');
    await replaceStorage(reader, foreignState);
    await expectCode(() => openPersistentDataset({
      module, databaseName: name, password: PASSWORD, expectedDatabaseIdentity: expectedIdentity
    }), 'ERR_SNAPSHOT_IDENTITY');
    checks.push('foreign-dataset-rejected-with-independent-identity');
    session = await open();
    assert((await session.query('SELECT label FROM entries'))[0].label === 'synthetic-foreign',
      'Complete dataset substitution did not reproduce the foreign authenticated state.');
    await session.release();
    session = null;
    checks.push('complete-dataset-substitution-accepted-without-identity-anchor');
    return { status: 'PASS', checks, syntheticDataOnly: true };
  } finally {
    if (session) await session.release();
    if (popup) popup.close();
    for (const engine of engines) engine.close();
    await deleteDatabase(name);
    if (secondName) await deleteDatabase(secondName);
    sessionStorage.removeItem(NAME_KEY);
  }
}
