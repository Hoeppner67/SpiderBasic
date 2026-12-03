import { Phase0442a5Adapter } from '../phase0442a5/sqlcipher-adapter.mjs';
import { KeyManager } from '../phase0442a5/key-manager.mjs';
import { IndexedDBStorageEngine } from '../phase0452/indexeddb-storage-engine.mjs';
import { copyValidatedKeyEnvelope, unlockKeyEnvelope } from './key-envelope.mjs';
import { buildBackupPackage, parseBackupPackage } from './backup-package.mjs';
import { acquireStorageLock } from './storage-lock.mjs';
import { commitAuthenticationFields, encodeCommitAuthentication } from './commit-auth.mjs';
import { copySnapshotBytes } from '../phase0442a4/snapshot-format.mjs';
import {
  applyBackupImportTestHook,
  getBootstrapTestHook,
  registerPersistentSessionTestEngine
} from './internal-test-hooks.mjs';

const DATASET_KEY = 'dataset';

function sessionError(code, message, cause) {
  const error = new Error(message, cause === undefined ? undefined : { cause });
  error.code = code;
  return error;
}

function equalBytes(left, right) {
  return left instanceof Uint8Array && right instanceof Uint8Array &&
    left.length === right.length && left.every((byte, index) => byte === right[index]);
}

function sameBootstrapState(left, right) {
  return JSON.stringify(left.head) === JSON.stringify(right.head) &&
    JSON.stringify(left.commit) === JSON.stringify(right.commit) &&
    left.snapshot.key === right.snapshot.key &&
    left.snapshot.operationId === right.snapshot.operationId &&
    left.keyPackage.key === right.keyPackage.key &&
    equalBytes(left.snapshot.bytes, right.snapshot.bytes) &&
    equalBytes(left.keyPackage.envelope, right.keyPackage.envelope);
}

function sameBootstrapCore(left, right) {
  return JSON.stringify(left.head) === JSON.stringify(right.head) &&
    JSON.stringify(left.commit) === JSON.stringify(right.commit) &&
    left.snapshot.key === right.snapshot.key &&
    left.snapshot.operationId === right.snapshot.operationId &&
    equalBytes(left.snapshot.bytes, right.snapshot.bytes) &&
    left.keyPackage.key === right.keyPackage.key &&
    left.keyPackage.databaseIdentity === right.keyPackage.databaseIdentity &&
    left.keyPackage.packageRevision === right.keyPackage.packageRevision;
}

// Zero the private IndexedDB read copies before releasing bootstrap state.
function wipeBootstrapCopy(state) {
  state?.snapshot?.bytes?.fill(0);
  state?.commit?.authenticationTag?.fill(0);
  state?.keyPackage?.envelope?.fill(0);
}

function bootstrapRecordsMatch(left, right) {
  return JSON.stringify(left.head) === JSON.stringify(right.head) &&
    JSON.stringify(left.commit) === JSON.stringify(right.commit) &&
    left.snapshot.key === right.snapshot.key &&
    left.snapshot.operationId === right.snapshot.operationId &&
    left.keyPackage.key === right.keyPackage.key &&
    left.keyPackage.packageRevision === right.keyPackage.packageRevision &&
    left.keyPackage.databaseIdentity === right.keyPackage.databaseIdentity &&
    equalBytes(left.snapshot.bytes, right.snapshot.bytes) &&
    equalBytes(left.keyPackage.envelope, right.keyPackage.envelope);
}

function packageCommit(parsed) {
  return parsed.commit;
}

// Authenticate backup layers and validate SQLite using isolated temporary storage, then clean it up.
async function validateBackupContents(module, parsed, password) {
  const manager = new KeyManager();
  const owner = Object.freeze({});
  let keyReference;
  let lock;
  let adapter;
  let session;
  let primaryError;
  let cleanupError;
  let cleanupSafe = true;
  let validationSucceeded = false;
  try {
    keyReference = await unlockKeyEnvelope({
      password,
      envelope: parsed.keyPackage.envelope,
      databaseIdentity: parsed.databaseIdentity,
      keyIdentity: parsed.keyIdentity,
      keyManager: manager,
      owner
    });
    if (!await manager.verifyBackupPackage(
      keyReference,
      parsed.authenticatedBytes,
      parsed.packageAuthenticationTag
    )) {
      throw sessionError('ERR_BACKUP_AUTH', 'Backup package authentication failed.');
    }

    const snapshotVerification = await manager.verifySnapshot(
      keyReference,
      parsed.snapshot.bytes.subarray(0, parsed.snapshot.bytes.length - 32),
      parsed.snapshot.bytes.subarray(parsed.snapshot.bytes.length - 32)
    );
    if (!snapshotVerification.valid) {
      throw sessionError('ERR_SNAPSHOT_AUTH', 'Backup snapshot authentication failed.');
    }

    const encodedCommit = await encodeCommitAuthentication(
      commitAuthenticationFields(packageCommit(parsed)),
      parsed.snapshot.bytes
    );
    try {
      if (!await manager.verifyStorageCommit(
        keyReference,
        encodedCommit,
        parsed.commit.authenticationTag
      )) {
        throw sessionError('ERR_COMMIT_AUTH', 'Backup commit authentication failed.');
      }
    } finally {
      encodedCommit.fill(0);
    }

    const namespace = `SecurityLibrary:Phase047BackupValidation:${crypto.randomUUID()}`;
    lock = await acquireStorageLock(namespace);
    adapter = new Phase0442a5Adapter(module, manager);
    session = await adapter.openBootstrapSession({
      namespace,
      storageLock: lock,
      keyReference,
      snapshotBytes: parsed.snapshot.bytes,
      commit: parsed.commit
    });
    validationSucceeded = true;
  } catch (error) {
    primaryError = error;
  } finally {
    if (session) {
      try {
        await session.release();
        await session.deleteTemporaryFile();
        session = null;
      } catch (error) {
        cleanupSafe = false;
        cleanupError = error;
      }
    } else if (keyReference && manager.status(keyReference).state !== 'released') {
      try {
        await manager.release(keyReference, async () => {});
      } catch (error) {
        cleanupSafe = false;
        cleanupError = error;
      }
    }
    if (adapter?.poisoned) {
      cleanupSafe = false;
      try {
        await manager.wipeFailedKeys();
      } catch (error) {
        cleanupError = cleanupError
          ? new AggregateError([cleanupError, error], 'Backup validation key cleanup failed.')
          : error;
      }
    }
    if (lock && cleanupSafe) {
      try {
        await lock.release();
      } catch (error) {
        cleanupError = cleanupError
          ? new AggregateError([cleanupError, error], 'Backup validation lock cleanup failed.')
          : error;
      }
    }
  }
  if (primaryError && cleanupError) {
    throw new AggregateError([primaryError, cleanupError], 'Backup validation failed and cleanup did not complete.');
  }
  if (cleanupError) throw cleanupError;
  if (primaryError) throw primaryError;
  return validationSucceeded;
}

async function discardSession(session, engine, lock, manager) {
  try {
    if (session) {
      await session.release();
      await session.deleteTemporaryFile();
    }
    engine.close();
    await lock.release();
  } catch (error) {
    await manager.wipeFailedKeys();
    throw error;
  }
}

// Own the active SQL session, persistent head, key lifecycle, and serialized operation queue.
function persistentSession(adapter, initialSession, engine, lock, initialHead, databaseIdentity) {
  let session = initialSession;
  let head = initialHead;
  let pending = null;
  let closed = false;
  let failed = false;
  let queue = Promise.resolve();
  let shutdownPromise = null;

  function enqueue(operation) {
    if (closed) return Promise.reject(sessionError('ERR_SESSION_CLOSED', 'The persistent session is closed.'));
    const result = queue.then(async () => {
      try {
        return await operation();
      } catch (error) {
        if (adapter.poisoned) {
          failed = true;
          await adapter.keyManager.wipeFailedKeys();
        }
        throw error;
      }
    });
    queue = result.then(() => undefined, () => undefined);
    return result;
  }

  function assertUsable() {
    if (failed) throw sessionError('ERR_SESSION_STATE', 'The persistent session is unavailable.');
    if (pending) throw sessionError('ERR_COMMIT_PENDING', 'Resolve or explicitly retry the pending commit first.');
  }

  function clearPending() {
    pending?.bytes.fill(0);
    pending?.authenticationTag?.fill(0);
    pending = null;
  }

  // Release SQLite, zero manager-held keys, close IndexedDB, and relinquish the cooperative lock.
  function shutdown() {
    if (!shutdownPromise) {
      shutdownPromise = (async () => {
        await discardSession(session, engine, lock, adapter.keyManager);
        clearPending();
        return true;
      })();
    }
    return shutdownPromise;
  }

  // Poisoned or inconsistent state cannot be retried; close the session and surface cleanup failures.
  async function failClosed(error, message) {
    failed = true;
    closed = true;
    try {
      await shutdown();
    } catch (cleanupError) {
      throw new AggregateError([error, cleanupError], message);
    }
    throw error;
  }

  const facade = Object.freeze({
    getDatabaseIdentity() {
      return databaseIdentity.slice();
    },
    getState() {
      return enqueue(async () => {
        const state = adapter.getSessionState(session, head.dataRevision);
        return {
          ...state,
          pendingCommit: pending !== null,
          failed,
          canLock: !failed && pending === null && !state.transactionOpen &&
            state.openStatements === 0 && !state.hasUncommittedChanges
        };
      });
    },
    exec(sql, parameters = []) {
      return enqueue(() => {
        assertUsable();
        return session.exec(sql, parameters);
      });
    },
    query(sql, parameters = []) {
      return enqueue(() => {
        assertUsable();
        return session.query(sql, parameters);
      });
    },
    exportBackup(credentials) {
      return enqueue(async () => {
        assertUsable();
        adapter.assertSessionCanLock(session, head.dataRevision);
        const password = credentials?.password;
        let state;
        let envelope;
        let challenge;
        let keyReference;
        let packageData;
        let packageTag;
        let exported = false;
        try {
          state = await engine.readBootstrapState(DATASET_KEY);
          if (JSON.stringify(state.head) !== JSON.stringify(head) ||
              !equalBytes(state.snapshot.bytes.subarray(16, 32), databaseIdentity)) {
            throw sessionError('ERR_SESSION_STATE', 'Persistent state changed before backup export.');
          }
          const commit = {
            ...state.commit,
            previousSnapshotGeneration: state.commit.previousSnapshotGeneration ?? 0,
            previousDataRevision: state.commit.previousDataRevision ?? 0
          };
          await adapter.verifyPersistentBackupState(session, state.snapshot.bytes, commit);
          envelope = copyValidatedKeyEnvelope(state.keyPackage.envelope);
          keyReference = await unlockKeyEnvelope({
            password,
            envelope,
            databaseIdentity,
            keyIdentity: envelope.subarray(32, 48),
            keyManager: adapter.keyManager,
            owner: Object.freeze({})
          });
          challenge = crypto.getRandomValues(new Uint8Array(32));
          if (!await adapter.matchesSessionKey(session, keyReference, challenge)) {
            throw sessionError('ERR_BACKUP_KEY_MISMATCH', 'Backup password envelope does not match the active session key.');
          }
          packageData = buildBackupPackage({
            head: state.head,
            snapshot: state.snapshot,
            commit: state.commit,
            keyPackage: state.keyPackage
          });
          packageTag = await adapter.authenticateBackupPackage(session, packageData.authenticatedBytes);
          packageData.bytes.set(packageTag, packageData.bytes.byteLength - packageTag.byteLength);
          exported = true;
          return packageData.bytes;
        } finally {
          wipeBootstrapCopy(state);
          envelope?.fill(0);
          challenge?.fill(0);
          packageTag?.fill(0);
          if (packageData && !exported) packageData.bytes.fill(0);
          if (keyReference &&
              adapter.keyManager.status(keyReference).state !== 'released') {
            await adapter.keyManager.release(keyReference, async () => {});
          }
        }
      });
    },
    changePassword(credentials) {
      return enqueue(async () => {
        assertUsable();
        adapter.assertSessionCanLock(session, head.dataRevision);
        const currentPassword = credentials?.currentPassword;
        const newPassword = credentials?.newPassword;
        let initial;
        let current;
        let oldEnvelope;
        let newEnvelope;
        let challenge;
        let reauthenticatedReference;
        try {
          initial = await engine.readBootstrapState(DATASET_KEY);
          if (JSON.stringify(initial.head) !== JSON.stringify(head) ||
              !equalBytes(initial.snapshot.bytes.subarray(16, 32), databaseIdentity)) {
            return await failClosed(
              sessionError('ERR_SESSION_STATE', 'Persistent bootstrap state changed during the active session.'),
              'Password change detected inconsistent storage and could not safely close the session.'
            );
          }
          oldEnvelope = copyValidatedKeyEnvelope(initial.keyPackage.envelope);
          reauthenticatedReference = await unlockKeyEnvelope({
            password: currentPassword,
            envelope: oldEnvelope,
            databaseIdentity,
            keyIdentity: oldEnvelope.subarray(32, 48),
            keyManager: adapter.keyManager,
            owner: Object.freeze({})
          });
          challenge = crypto.getRandomValues(new Uint8Array(32));
          if (!await adapter.matchesSessionKey(session, reauthenticatedReference, challenge)) {
            return await failClosed(
              sessionError('ERR_PASSWORD_CHANGE_KEY_MISMATCH', 'The re-authenticated key does not match the active session key.'),
              'Password change found a key mismatch and could not safely close the session.'
            );
          }
          newEnvelope = await adapter.rewrapSessionKeyEnvelope(session, {
            password: newPassword,
            databaseIdentity,
            keyIdentity: oldEnvelope.subarray(32, 48)
          });

          let replacementError = null;
          try {
            await engine.replaceKeyEnvelope({
              databaseIdentity: DATASET_KEY,
              expectedPackageRevision: initial.keyPackage.packageRevision,
              expectedEnvelope: oldEnvelope,
              newEnvelope
            });
          } catch (error) {
            replacementError = error;
          }

          try {
            current = await engine.readBootstrapState(DATASET_KEY);
          } catch (resolutionError) {
            return await failClosed(
              replacementError
                ? new AggregateError([replacementError, resolutionError], 'Password-change storage outcome could not be resolved.')
                : resolutionError,
              'Password-change storage state could not be resolved; session cleanup failed.'
            );
          }
          const unchanged = sameBootstrapCore(initial, current);
          const replaced = equalBytes(current.keyPackage.envelope, newEnvelope);
          const original = equalBytes(current.keyPackage.envelope, oldEnvelope);
          if (!unchanged || (!replaced && !original)) {
            const error = replacementError ||
              sessionError('ERR_PASSWORD_CHANGE_STATE', 'Password-change storage state is inconsistent.');
            return await failClosed(
              error,
              'Password-change storage state was inconsistent and the session could not be safely closed.'
            );
          }
          if (replaced) return true;
          if (replacementError) throw replacementError;
          return await failClosed(
            sessionError('ERR_PASSWORD_CHANGE_STATE', 'Envelope replacement returned without changing the persistent envelope.'),
            'Password-change storage state contradicted a successful replacement result.'
          );
        } finally {
          wipeBootstrapCopy(initial);
          wipeBootstrapCopy(current);
          oldEnvelope?.fill(0);
          newEnvelope?.fill(0);
          challenge?.fill(0);
          if (reauthenticatedReference &&
              adapter.keyManager.status(reauthenticatedReference).state !== 'released') {
            await adapter.keyManager.release(reauthenticatedReference, async () => {});
          }
        }
      });
    },
    // Persist one authenticated snapshot and retain uncertain outcomes for explicit resolution.
    commit(operationId) {
      return enqueue(async () => {
        if (failed) throw sessionError('ERR_SESSION_STATE', 'The persistent session is unavailable.');
        if (typeof operationId !== 'string' || !/^[A-Za-z0-9._:-]{1,256}$/.test(operationId)) {
          throw sessionError('ERR_COMMIT_INPUT', 'A bounded ASCII commit operation identity is required.');
        }
        if (pending && (pending.operationId !== operationId || pending.uncertain)) {
          throw sessionError('ERR_COMMIT_PENDING', 'The pending commit cannot be retried automatically.');
        }
        if (!pending) {
          const bytes = await session.snapshot();
          const header = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
          pending = {
            operationId,
            bytes,
            snapshotGeneration: Number(header.getBigUint64(32, false)),
            dataRevision: Number(header.getBigUint64(40, false)),
            uncertain: false
          };
          try {
            const encoded = await encodeCommitAuthentication({
              operationId,
              snapshotGeneration: pending.snapshotGeneration,
              dataRevision: pending.dataRevision,
              managementRevision: head.managementRevision + 1,
              previousSnapshotGeneration: head.snapshotGeneration,
              previousDataRevision: head.dataRevision,
              previousManagementRevision: head.managementRevision
            }, bytes);
            try {
              pending.authenticationTag = await adapter.authenticateStorageCommit(session, encoded);
            } finally {
              encoded.fill(0);
            }
          } catch (error) {
            failed = true;
            try {
              await shutdown();
              closed = true;
            } catch (cleanupError) {
              throw new AggregateError([error, cleanupError], 'Commit authentication failed and cleanup did not complete.');
            }
            pending.bytes.fill(0);
            pending = null;
            throw error;
          }
        }
        try {
          const result = await engine.commitSnapshot({
            databaseIdentity: DATASET_KEY,
            expectedSnapshotGeneration: head.snapshotGeneration,
            expectedManagementRevision: head.managementRevision,
            expectedDataRevision: head.dataRevision,
            snapshotBytes: pending.bytes,
            newSnapshotGeneration: pending.snapshotGeneration,
            newDataRevision: pending.dataRevision,
            operationId,
            authenticationTag: pending.authenticationTag,
            authenticated: true
          });
          pending.uncertain = true;
          const current = await engine.readBootstrapState(DATASET_KEY);
          if (current.head.operationId !== operationId ||
              !equalBytes(current.snapshot.bytes, pending.bytes) ||
              !equalBytes(current.commit.authenticationTag, pending.authenticationTag)) {
            throw sessionError('ERR_COMMIT_STATE', 'Committed storage state is inconsistent.');
          }
          head = current.head;
          pending.bytes.fill(0);
          pending.authenticationTag.fill(0);
          pending = null;
          return result;
        } catch (error) {
          if (error.code !== 'STORAGE_TRANSACTION_ABORTED' && error.code !== 'STORAGE_QUOTA_EXCEEDED') {
            pending.uncertain = true;
          }
          throw error;
        }
      });
    },
    // Compare the stored head and authentication tag with the exact pending operation before clearing it.
    resolveCommit() {
      return enqueue(async () => {
        if (!pending) throw sessionError('ERR_COMMIT_INPUT', 'There is no pending commit.');
        const result = await engine.resolveCommit(pending.operationId);
        if (result.status !== 'Commit_Confirmed') {
          pending.uncertain = true;
          return result.status;
        }
        const current = await engine.readBootstrapState(DATASET_KEY);
        if (current.head.operationId !== pending.operationId ||
            !equalBytes(current.snapshot.bytes, pending.bytes) ||
            !equalBytes(current.commit.authenticationTag, pending.authenticationTag)) {
          pending.uncertain = true;
          throw sessionError('ERR_COMMIT_STATE', 'Commit resolution does not match the persistent head.');
        }
        head = current.head;
        pending.bytes.fill(0);
        pending.authenticationTag.fill(0);
        pending = null;
        return result.status;
      });
    },
    // Replace the open in-memory SQLite session only with the authenticated snapshot and wipe its input copy.
    normalRestore(snapshotBytes) {
      let copy;
      let inputError;
      try {
        copy = copySnapshotBytes(snapshotBytes);
      } catch (error) {
        inputError = error;
      }
      return enqueue(async () => {
        assertUsable();
        const source = session;
        try {
          if (inputError) throw inputError;
          await source.close();
          session = await adapter.restoreSnapshot(source, copy);
          await source.deleteTemporaryFile();
        } catch (error) {
          failed = true;
          try {
            await shutdown();
            closed = true;
          } catch (cleanupError) {
            throw new AggregateError([error, cleanupError], 'NormalRestore failed and cleanup did not complete.');
          }
          throw error;
        } finally {
          if (copy instanceof Uint8Array) copy.fill(0);
        }
      });
    },
    // Refuse unresolved/dirty state, then tear down keys and storage ownership before reporting success.
    async lock() {
      if (closed) return false;
      closed = true;
      await queue;
      try {
        if (failed) throw sessionError('ERR_SESSION_STATE', 'The persistent session is unavailable.');
        if (pending) throw sessionError('ERR_COMMIT_PENDING', 'Resolve or explicitly retry the pending commit before locking.');
        adapter.assertSessionCanLock(session, head.dataRevision);
      } catch (error) {
        if (adapter.poisoned) {
          failed = true;
          await adapter.keyManager.wipeFailedKeys();
        } else if (!failed) {
          closed = false;
        }
        throw error;
      }
      try {
        await shutdown();
        return true;
      } catch (error) {
        failed = true;
        throw error;
      }
    },
    async release() {
      if (closed) return false;
      closed = true;
      await queue;
      return shutdown();
    }
  });
  registerPersistentSessionTestEngine(facade, engine);
  return facade;
}

// Create the encrypted initial database and authenticated head while holding the namespace lock.
export async function createPersistentDataset({ module, databaseName, password }) {
  const lock = await acquireStorageLock(databaseName);
  const engine = new IndexedDBStorageEngine({ databaseName, storageLock: lock });
  const manager = new KeyManager();
  let adapter;
  let session;
  try {
    adapter = new Phase0442a5Adapter(module, manager);
    const created = await adapter.createPasswordSession({ password, namespace: databaseName, storageLock: lock });
    session = created.session;
    const snapshot = await session.snapshot();
    const header = new DataView(snapshot.buffer, snapshot.byteOffset, snapshot.byteLength);
    const operationId = crypto.randomUUID();
    const encoded = await encodeCommitAuthentication({
      operationId,
      snapshotGeneration: Number(header.getBigUint64(32, false)),
      dataRevision: Number(header.getBigUint64(40, false)),
      managementRevision: 1,
      previousSnapshotGeneration: 0,
      previousDataRevision: 0,
      previousManagementRevision: 0
    }, snapshot);
    let authenticationTag;
    try {
      authenticationTag = await adapter.authenticateStorageCommit(session, encoded);
    } finally {
      encoded.fill(0);
    }
    await engine.initializeDataset({
      databaseIdentity: DATASET_KEY,
      snapshotBytes: snapshot,
      snapshotGeneration: Number(header.getBigUint64(32, false)),
      dataRevision: Number(header.getBigUint64(40, false)),
      operationId,
      keyEnvelope: created.envelope,
      authenticationTag,
      authenticated: true
    });
    const state = await engine.readBootstrapState(DATASET_KEY);
    if (!equalBytes(state.snapshot.bytes, snapshot) || !equalBytes(state.keyPackage.envelope, created.envelope)) {
      throw sessionError('ERR_SESSION_STATE', 'Initialized persistent state is inconsistent.');
    }
    return persistentSession(adapter, session, engine, lock, state.head, state.snapshot.bytes.slice(16, 32));
  } catch (error) {
    if (adapter?.poisoned) {
      await manager.wipeFailedKeys();
      engine.close();
      throw error;
    }
    try {
      await discardSession(session, engine, lock, manager);
    } catch (cleanupError) {
      throw new AggregateError([error, cleanupError], 'Dataset creation failed and cleanup did not complete.');
    }
    throw error;
  }
}

export async function inspectPersistentDataset({ databaseName }) {
  const lock = await acquireStorageLock(databaseName);
  const engine = new IndexedDBStorageEngine({ databaseName, storageLock: lock });
  let state;
  let primaryError;
  let cleanupError;
  try {
    const inspection = await engine.inspectStorage();
    state = inspection === 'Empty' ? 'EMPTY' :
      inspection === 'Complete' ? 'PRESENT' : 'INCOMPLETE';
  } catch (error) {
    primaryError = error;
  } finally {
    try {
      engine.close();
    } catch (error) {
      cleanupError = error;
    }
    try {
      await lock.release();
    } catch (error) {
      cleanupError = cleanupError
        ? new AggregateError([cleanupError, error], 'Storage inspection cleanup failed.')
        : error;
    }
  }
  if (primaryError && cleanupError) {
    throw new AggregateError([primaryError, cleanupError], 'Storage inspection failed and cleanup did not complete.');
  }
  if (cleanupError) throw cleanupError;
  if (primaryError) throw primaryError;
  return state;
}

// Validate the full bootstrap, unlock the envelope, and re-read storage before returning an active session.
export async function openPersistentDataset({ module, databaseName, password, expectedDatabaseIdentity = null }) {
  const expected = expectedDatabaseIdentity === null ? null : copySnapshotBytes(expectedDatabaseIdentity, 16, 16);
  const lock = await acquireStorageLock(databaseName);
  const engine = new IndexedDBStorageEngine({ databaseName, storageLock: lock });
  const manager = new KeyManager();
  let adapter;
  let session;
  let keyReference;
  try {
    adapter = new Phase0442a5Adapter(module, manager);
    const initial = await engine.readBootstrapState(DATASET_KEY);
    if (expected && !equalBytes(expected, initial.snapshot.bytes.subarray(16, 32))) {
      throw sessionError('ERR_SNAPSHOT_IDENTITY', 'Persistent database identity does not match the independent reference.');
    }
    const envelope = initial.keyPackage.envelope;
    keyReference = await unlockKeyEnvelope({
      password, envelope,
      databaseIdentity: initial.snapshot.bytes.subarray(16, 32),
      keyIdentity: envelope.subarray(32, 48),
      keyManager: manager, owner: Object.freeze({})
    });
    session = await adapter.openBootstrapSession({
      namespace: databaseName, storageLock: lock, keyReference, snapshotBytes: initial.snapshot.bytes,
      commit: initial.commit
    });
    const testHook = getBootstrapTestHook(databaseName);
    if (testHook) await testHook();
    const current = await engine.readBootstrapState(DATASET_KEY);
    if (!sameBootstrapState(initial, current)) {
      throw sessionError('ERR_SESSION_STATE', 'Persistent state changed during bootstrap.');
    }
    return persistentSession(adapter, session, engine, lock, current.head, current.snapshot.bytes.slice(16, 32));
  } catch (error) {
    if (adapter?.poisoned) {
      await manager.wipeFailedKeys();
      engine.close();
      throw error;
    }
    try {
      if (!session && keyReference && manager.status(keyReference).state !== 'released') {
        await manager.release(keyReference, async () => {});
      }
      await discardSession(session, engine, lock, manager);
    } catch (cleanupError) {
      throw new AggregateError([error, cleanupError], 'Bootstrap failed and cleanup did not complete.');
    }
    throw error;
  }
}

// Validate a backup without importing it into a caller-selected namespace.
export async function validatePersistentBackup({ module, backupBytes, password }) {
  const parsed = parseBackupPackage(backupBytes);
  try {
    await validateBackupContents(module, parsed, password);
    return Object.freeze({
      valid: true,
      databaseIdentity: parsed.databaseIdentity.slice(),
      keyIdentity: parsed.keyIdentity.slice(),
      snapshotGeneration: parsed.head.snapshotGeneration,
      dataRevision: parsed.head.dataRevision,
      managementRevision: parsed.head.managementRevision
    });
  } finally {
    parsed.destroy();
  }
}

// Import authenticated records atomically into an empty namespace and verify the persisted result.
export async function importPersistentBackup({ module, databaseName, backupBytes, password }) {
  const parsed = parseBackupPackage(backupBytes);
  let lock;
  let engine;
  let primaryError;
  let cleanupError;
  let result;
  try {
    await validateBackupContents(module, parsed, password);
    lock = await acquireStorageLock(databaseName);
    engine = new IndexedDBStorageEngine({ databaseName, storageLock: lock });
    applyBackupImportTestHook(databaseName, engine);

    if (await engine.inspectStorage() !== 'Empty') {
      throw sessionError('STORAGE_CONFLICT', 'Backup import requires an empty storage namespace.');
    }
    await engine.initialize();

    let importError = null;
    try {
      await engine.importBackupState({
        head: parsed.head,
        snapshot: parsed.snapshot,
        commit: parsed.commit,
        keyPackage: parsed.keyPackage,
        authenticated: true
      });
    } catch (error) {
      importError = error;
    }

    let persisted;
    try {
      persisted = await engine.readBootstrapState(DATASET_KEY);
    } catch (resolutionError) {
      if (importError) {
        let inspection;
        try {
          inspection = await engine.inspectStorage();
        } catch (inspectionError) {
          throw new AggregateError(
            [importError, resolutionError, inspectionError],
            'Backup import outcome could not be resolved.'
          );
        }
        if (inspection === 'Empty') throw importError;
        throw new AggregateError(
          [importError, resolutionError],
          'Backup import outcome was not empty or fully readable.'
        );
      }
      throw resolutionError;
    }
    try {
      if (!bootstrapRecordsMatch(parsed, persisted)) {
        if (importError) throw importError;
        throw sessionError('ERR_BACKUP_IMPORT_STATE', 'Imported backup does not match the authenticated package.');
      }
      result = Object.freeze({
        imported: true,
        databaseIdentity: parsed.databaseIdentity.slice(),
        keyIdentity: parsed.keyIdentity.slice(),
        snapshotGeneration: parsed.head.snapshotGeneration,
        dataRevision: parsed.head.dataRevision,
        managementRevision: parsed.head.managementRevision
      });
    } finally {
      wipeBootstrapCopy(persisted);
    }
  } catch (error) {
    primaryError = error;
  } finally {
    if (engine) {
      try {
        engine.close();
      } catch (error) {
        cleanupError = error;
      }
    }
    if (lock) {
      try {
        await lock.release();
      } catch (error) {
        cleanupError = cleanupError
          ? new AggregateError([cleanupError, error], 'Backup import cleanup failed.')
          : error;
      }
    }
    parsed.destroy();
  }
  if (primaryError && cleanupError) {
    throw new AggregateError([primaryError, cleanupError], 'Backup import failed and cleanup did not complete.');
  }
  if (cleanupError) throw cleanupError;
  if (primaryError) throw primaryError;
  return result;
}
