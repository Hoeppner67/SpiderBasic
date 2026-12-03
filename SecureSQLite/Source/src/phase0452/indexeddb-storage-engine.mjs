import { getIndexedDBStorageTestFault } from './internal-test-hooks.mjs';
import { copyValidatedKeyEnvelope } from '../phase0452e/key-envelope.mjs';
import { withStorageMutationLock } from '../phase0452e/storage-lock.mjs';

export const STORAGE_ERROR_CODES = Object.freeze({
  UNAVAILABLE: 'STORAGE_UNAVAILABLE',
  BLOCKED: 'STORAGE_BLOCKED',
  VERSION_UNSUPPORTED: 'STORAGE_VERSION_UNSUPPORTED',
  SCHEMA_INVALID: 'STORAGE_SCHEMA_INVALID',
  QUOTA_EXCEEDED: 'STORAGE_QUOTA_EXCEEDED',
  TRANSACTION_ABORTED: 'STORAGE_TRANSACTION_ABORTED',
  COMMIT_UNKNOWN: 'STORAGE_COMMIT_UNKNOWN',
  CONFLICT: 'STORAGE_CONFLICT',
  DATASET_INCOMPLETE: 'STORAGE_DATASET_INCOMPLETE',
  SNAPSHOT_MISSING: 'STORAGE_SNAPSHOT_MISSING',
  SNAPSHOT_INVALID: 'STORAGE_SNAPSHOT_INVALID',
  AUTHENTICATION_REQUIRED: 'STORAGE_AUTHENTICATION_REQUIRED',
  MEMORY_BUDGET_EXCEEDED: 'STORAGE_MEMORY_BUDGET_EXCEEDED',
  BUSY: 'STORAGE_BUSY',
  STALE: 'STORAGE_STALE_OPERATION'
});

const STORE_NAMES = Object.freeze([
  'datasets',
  'snapshots',
  'commits',
  'keyPackages',
  'recoveryKeyPackages'
]);

const SCHEMA_VERSION = 1;
const PERSISTENCE_FORMAT_VERSION = 1;
const MAX_SNAPSHOT_BYTES = 75497560;
const MIN_SNAPSHOT_BYTES = 88;

function storageError(code, message, cause) {
  const error = new Error(message, cause === undefined ? undefined : { cause });
  error.code = code;
  return error;
}

function safeInteger(value, name) {
  if (!Number.isSafeInteger(value) || value < 1) {
    throw storageError('STORAGE_SCHEMA_INVALID', `${name} must be a positive safe integer.`);
  }
  return value;
}

function validOperationId(operationId) {
  return typeof operationId === 'string' && operationId.length > 0;
}

function snapshotBytesValid(bytes) {
  if (!(bytes instanceof Uint8Array)) return false;
  if (typeof SharedArrayBuffer !== 'undefined' && bytes.buffer instanceof SharedArrayBuffer) {
    return false;
  }
  if (bytes.length < MIN_SNAPSHOT_BYTES || bytes.length > MAX_SNAPSHOT_BYTES) return false;
  let view;
  try {
    view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  } catch {
    return false;
  }
  const magic = String.fromCharCode(...bytes.subarray(0, 8));
  if (magic !== 'SBSNAUTH') return false;
  if (view.getUint16(8, false) !== 1 || view.getUint32(12, false) !== 1) return false;
  if (view.getUint16(10, false) !== 1) return false;
  const databaseLength = view.getBigUint64(48, false);
  const generation = view.getBigUint64(32, false);
  const revision = view.getBigUint64(40, false);
  if (
    databaseLength < 16n ||
    databaseLength > 72n * 1024n * 1024n ||
    generation < 1n ||
    revision < 1n ||
    56n + databaseLength + 32n !== BigInt(bytes.length)
  ) {
    return false;
  }
  return true;
}

function cloneSnapshotBytes(bytes) {
  return Uint8Array.from(bytes);
}

function cloneAuthenticationTag(tag) {
  if (tag == null) return null;
  if (!(tag instanceof Uint8Array) || tag.byteLength !== 32 ||
      (typeof SharedArrayBuffer !== 'undefined' && tag.buffer instanceof SharedArrayBuffer)) {
    throw storageError('STORAGE_SCHEMA_INVALID', 'Commit authentication tag must contain 32 bytes.');
  }
  return Uint8Array.from(tag);
}

function sameSnapshotBytes(left, right) {
  if (!(left instanceof Uint8Array) || !(right instanceof Uint8Array)) return false;
  if (left.byteLength !== right.byteLength) return false;
  for (let index = 0; index < left.byteLength; index++) {
    if (left[index] !== right[index]) return false;
  }
  return true;
}

function transactionDone(transaction) {
  return new Promise(resolve => {
    let settled = false;
    transaction.oncomplete = () => {
      if (settled) return;
      settled = true;
      resolve({ completed: true, aborted: false, error: null });
    };
    transaction.onabort = () => {
      if (settled) return;
      settled = true;
      resolve({ completed: false, aborted: true, error: transaction.error || null });
    };
    transaction.onerror = () => {
      // Handled through onabort. Keeping empty avoids duplicate handling.
    };
  });
}

export class IndexedDBStorageEngine {
  constructor({
    databaseName = 'SecurityLibrary_SnapshotStorage',
    schemaVersion = SCHEMA_VERSION,
    storageLock = null
  } = {}) {
    if (typeof databaseName !== 'string' || databaseName.length === 0) {
      throw storageError('STORAGE_SCHEMA_INVALID', 'A database name is required.');
    }
    this.databaseName = databaseName;
    this.schemaVersion = schemaVersion;
    this.storageLock = storageLock;
    this.db = null;
    this.busy = false;
    this.initPromise = null;
  }

  abortForTest(stage, transaction, details, setFailure) {
    const fault = getIndexedDBStorageTestFault(this, stage, { transaction, details });
    if (fault !== 'abort' && fault !== 'quota') return false;
    const error = fault === 'quota'
      ? Object.assign(new Error('Injected IndexedDB quota error.'), { name: 'QuotaExceededError' })
      : null;
    setFailure(fault, error);
    transaction.abort();
    return true;
  }

  validateStoreSchema(database) {
    for (const name of STORE_NAMES) {
      if (!database.objectStoreNames.contains(name)) {
        throw storageError('STORAGE_SCHEMA_INVALID', `IndexedDB object store is missing: ${name}.`);
      }
    }
    const tx = database.transaction(STORE_NAMES, 'readonly');
    for (const name of STORE_NAMES) {
      const store = tx.objectStore(name);
      if (store.keyPath !== 'key' || store.autoIncrement !== false) {
        throw storageError('STORAGE_SCHEMA_INVALID', `IndexedDB store schema mismatch: ${name}.`);
      }
      if (store.indexNames.length !== 0) {
        throw storageError('STORAGE_SCHEMA_INVALID', `IndexedDB index schema mismatch: ${name}.`);
      }
    }
  }

  async initialize({ existingOnly = false } = {}) {
    if (this.db) return this;
    if (existingOnly) return this.#initializeDatabase(true);
    return withStorageMutationLock(this.databaseName, this.storageLock, () => this.#initializeDatabase(false));
  }

  async #initializeDatabase(existingOnly) {
    if (!globalThis.indexedDB) {
      throw storageError('STORAGE_UNAVAILABLE', 'IndexedDB is unavailable.');
    }
    if (this.db) return this;
    if (this.initPromise) {
      if (existingOnly) {
        throw storageError('STORAGE_BUSY', 'An IndexedDB initialization is already in progress.');
      }
      await this.initPromise;
      return this;
    }

    this.initPromise = (async () => {
      const opened = await new Promise((resolve, reject) => {
        let settled = false;
        const request = indexedDB.open(this.databaseName, this.schemaVersion);

        let upgradeRejected = false;
        request.onupgradeneeded = () => {
          if (existingOnly) {
            upgradeRejected = true;
            request.transaction.abort();
            return;
          }
          const database = request.result;
          for (const name of STORE_NAMES) {
            if (!database.objectStoreNames.contains(name)) {
              database.createObjectStore(name, { keyPath: 'key' });
            }
          }
        };

        request.onsuccess = () => {
          if (settled) {
            request.result.close();
            return;
          }
          settled = true;
          resolve(request.result);
        };

        request.onerror = () => {
          if (settled) return;
          settled = true;
          const error = request.error;
          if (upgradeRejected) {
            reject(storageError(
              'STORAGE_DATASET_INCOMPLETE',
              'Existing storage is missing or requires a schema upgrade.',
              error
            ));
            return;
          }
          if (error?.name === 'VersionError') {
            reject(storageError(
              'STORAGE_VERSION_UNSUPPORTED',
              'IndexedDB version is newer than the supported schema version.',
              error
            ));
            return;
          }
          reject(storageError(
            'STORAGE_UNAVAILABLE',
            'IndexedDB could not be opened.',
            error
          ));
        };

        request.onblocked = () => {
          if (settled) return;
          settled = true;
          reject(storageError(
            'STORAGE_BLOCKED',
            'IndexedDB initialization is blocked by an open connection.'
          ));
        };
      });

      try {
        this.validateStoreSchema(opened);
      } catch (error) {
        opened.close();
        throw error;
      }

      opened.onversionchange = () => {
        this.close();
      };

      this.db = opened;
      return this;
    })();

    try {
      await this.initPromise;
      return this;
    } finally {
      this.initPromise = null;
    }
  }

  close() {
    if (this.db) {
      this.db.close();
      this.db = null;
    }
  }

  release() {
    this.close();
  }

  async inspectStorage() {
    if (!this.db) {
      if (!globalThis.indexedDB || typeof indexedDB.databases !== 'function') {
        throw storageError(
          'STORAGE_UNAVAILABLE',
          'IndexedDB namespace enumeration is unavailable; storage existence cannot be determined safely.'
        );
      }
      let databases;
      try {
        databases = await indexedDB.databases();
      } catch (cause) {
        throw storageError('STORAGE_UNAVAILABLE', 'IndexedDB namespaces could not be enumerated.', cause);
      }
      if (!Array.isArray(databases) || databases.some(database => typeof database?.name !== 'string')) {
        throw storageError('STORAGE_UNAVAILABLE', 'IndexedDB returned an invalid namespace listing.');
      }
      if (!databases.some(database => database.name === this.databaseName)) return 'Empty';
      try {
        await this.initialize({ existingOnly: true });
      } catch (error) {
        if (error?.code === 'STORAGE_SCHEMA_INVALID' || error?.code === 'STORAGE_DATASET_INCOMPLETE') {
          return 'Incomplete';
        }
        throw error;
      }
    }
    if (this.busy) throw storageError('STORAGE_BUSY', 'Storage Engine is busy.');

    const tx = this.db.transaction(STORE_NAMES, 'readonly');
    const done = transactionDone(tx);
    const datasetsRequest = tx.objectStore('datasets').getAll();
    const snapshotKeysRequest = tx.objectStore('snapshots').getAllKeys();
    const commitsRequest = tx.objectStore('commits').getAllKeys();
    const keyPackagesRequest = tx.objectStore('keyPackages').getAll();
    const recoveryPackagesRequest = tx.objectStore('recoveryKeyPackages').count();
    let snapshotRequest;
    let commitRequest;
    const head = datasetsRequest;
    head.onsuccess = () => {
      const dataset = head.result?.find(item => item?.key === 'dataset');
      if (!dataset) return;
      if (Number.isSafeInteger(dataset.snapshotGeneration) && dataset.snapshotGeneration > 0) {
        snapshotRequest = tx.objectStore('snapshots').get(`dataset:${dataset.snapshotGeneration}`);
      }
      if (validOperationId(dataset.operationId)) {
        commitRequest = tx.objectStore('commits').get(dataset.operationId);
      }
    };
    const state = await done;
    if (!state.completed) {
      throw storageError('STORAGE_TRANSACTION_ABORTED', 'Storage inspection transaction aborted.', state.error);
    }

    const datasets = datasetsRequest.result || [];
    const snapshotKeys = snapshotKeysRequest.result || [];
    const commitKeys = commitsRequest.result || [];
    const keyPackages = keyPackagesRequest.result || [];

    if (
      datasets.length === 0 &&
      snapshotKeys.length === 0 &&
      commitKeys.length === 0 &&
      keyPackages.length === 0 &&
      recoveryPackagesRequest.result === 0
    ) {
      return 'Empty';
    }

    if (datasets.length !== 1 || recoveryPackagesRequest.result !== 0) {
      return 'Incomplete';
    }

    const dataset = datasets[0];
    const snapshot = snapshotRequest?.result;
    const commit = commitRequest?.result;
    const keyPackage = keyPackages[0];
    if (dataset.key !== 'dataset' || dataset.databaseIdentity !== 'dataset' ||
        dataset.persistenceVersion !== PERSISTENCE_FORMAT_VERSION ||
        !Number.isSafeInteger(dataset.snapshotGeneration) || dataset.snapshotGeneration < 1 ||
        !Number.isSafeInteger(dataset.managementRevision) || dataset.managementRevision < 1 ||
        !Number.isSafeInteger(dataset.dataRevision) || dataset.dataRevision < 1 ||
        dataset.headGeneration !== dataset.snapshotGeneration || !validOperationId(dataset.operationId) ||
        snapshotKeys.length === 0 || snapshotKeys.some(key =>
          typeof key !== 'string' || !/^dataset:[1-9][0-9]*$/.test(key) ||
          !Number.isSafeInteger(Number(key.slice('dataset:'.length))) ||
          Number(key.slice('dataset:'.length)) > dataset.snapshotGeneration
        ) ||
        commitKeys.length === 0 || keyPackages.length !== 1 ||
        !snapshot || snapshot.key !== `dataset:${dataset.snapshotGeneration}` ||
        snapshot.databaseIdentity !== 'dataset' ||
        snapshot.snapshotGeneration !== dataset.snapshotGeneration ||
        snapshot.dataRevision !== dataset.dataRevision ||
        snapshot.operationId !== dataset.operationId ||
        snapshot.formatVersion !== PERSISTENCE_FORMAT_VERSION || snapshot.snapshotProfile !== 1 ||
        !snapshotBytesValid(snapshot.bytes) || snapshot.actualLength !== snapshot.bytes.byteLength ||
        !commit || commit.key !== dataset.operationId || commit.operationId !== dataset.operationId ||
        commit.databaseIdentity !== 'dataset' || commit.state !== 'Commit_Confirmed' ||
        commit.snapshotGeneration !== dataset.snapshotGeneration || commit.dataRevision !== dataset.dataRevision ||
        commit.managementRevision !== dataset.managementRevision ||
        !(commit.authenticationTag instanceof Uint8Array) || commit.authenticationTag.byteLength !== 32 ||
        (dataset.managementRevision === 1
          ? commit.previousManagementRevision !== 0 || dataset.previousSnapshotGeneration !== null ||
            (commit.previousSnapshotGeneration ?? 0) !== 0 || (commit.previousDataRevision ?? 0) !== 0
          : commit.previousManagementRevision !== dataset.managementRevision - 1 ||
            commit.previousSnapshotGeneration !== dataset.previousSnapshotGeneration ||
            commit.previousSnapshotGeneration !== dataset.snapshotGeneration - 1 ||
            !Number.isSafeInteger(commit.previousDataRevision) || commit.previousDataRevision < 1 ||
            commit.previousDataRevision > dataset.dataRevision) ||
        !keyPackage || keyPackage.key !== 'dataset:1' ||
        keyPackage.databaseIdentity !== 'dataset' || keyPackage.packageRevision !== 1 ||
        !(keyPackage.envelope instanceof Uint8Array)) {
      return 'Incomplete';
    }

    const snapshotHeader = new DataView(snapshot.bytes.buffer, snapshot.bytes.byteOffset, snapshot.bytes.byteLength);
    if (snapshotHeader.getBigUint64(32, false) !== BigInt(dataset.snapshotGeneration) ||
        snapshotHeader.getBigUint64(40, false) !== BigInt(dataset.dataRevision)) {
      return 'Incomplete';
    }

    let envelopeCopy;
    try {
      envelopeCopy = copyValidatedKeyEnvelope(keyPackage.envelope);
    } catch {
      return 'Incomplete';
    }
    try {
      if (!sameSnapshotBytes(envelopeCopy.subarray(16, 32), snapshot.bytes.subarray(16, 32))) {
        return 'Incomplete';
      }
    } finally {
      envelopeCopy.fill(0);
    }

    return 'Complete';
  }

  async inspectDataset(databaseIdentity) {
    await this.initialize();
    const tx = this.db.transaction(['datasets', 'snapshots'], 'readonly');
    const done = transactionDone(tx);
    const datasetRequest = tx.objectStore('datasets').get(databaseIdentity);
    const snapshotsRequest = tx.objectStore('snapshots').getAll();
    await done;
    const dataset = datasetRequest.result || null;
    const snapshots = (snapshotsRequest.result || [])
      .filter(snapshot => snapshot.databaseIdentity === databaseIdentity)
      .sort((left, right) => left.snapshotGeneration - right.snapshotGeneration);
    return { dataset, snapshots };
  }

  async readHead(databaseIdentity) {
    await this.initialize();
    const tx = this.db.transaction(['datasets'], 'readonly');
    const done = transactionDone(tx);
    const request = tx.objectStore('datasets').get(databaseIdentity);
    await done;
    return request.result || null;
  }

  async readHeadAndSnapshot(databaseIdentity) {
    if (typeof databaseIdentity !== 'string' || databaseIdentity.length === 0) {
      throw storageError('STORAGE_SCHEMA_INVALID', 'A database identity is required.');
    }
    await this.initialize();
    const tx = this.db.transaction(['datasets', 'snapshots'], 'readonly');
    const done = transactionDone(tx);
    const headRequest = tx.objectStore('datasets').get(databaseIdentity);
    let snapshotRequest;
    headRequest.onsuccess = () => {
      const head = headRequest.result;
      if (head && Number.isSafeInteger(head.snapshotGeneration) && head.snapshotGeneration > 0) {
        snapshotRequest = tx.objectStore('snapshots').get(`${databaseIdentity}:${head.snapshotGeneration}`);
      }
    };
    const state = await done;
    if (!state.completed) {
      throw storageError('STORAGE_TRANSACTION_ABORTED', 'Head and snapshot read transaction aborted.', state.error);
    }
    const head = headRequest.result;
    if (!head || head.key !== databaseIdentity || head.databaseIdentity !== databaseIdentity ||
        !Number.isSafeInteger(head.snapshotGeneration) || head.snapshotGeneration < 1 ||
        head.headGeneration !== head.snapshotGeneration) {
      throw storageError('STORAGE_DATASET_INCOMPLETE', 'The persistent dataset head is missing or invalid.');
    }
    const snapshot = snapshotRequest.result;
    if (!snapshot) {
      throw storageError('STORAGE_SNAPSHOT_MISSING', 'The persistent head snapshot is missing.');
    }
    return { head, snapshot };
  }

  // Read all bootstrap records from one IndexedDB snapshot, then validate their cross-record revisions.
  async readBootstrapState(databaseIdentity) {
    if (typeof databaseIdentity !== 'string' || databaseIdentity.length === 0) {
      throw storageError('STORAGE_SCHEMA_INVALID', 'A database identity is required.');
    }
    await this.initialize({ existingOnly: true });
    const tx = this.db.transaction(['datasets', 'snapshots', 'commits', 'keyPackages'], 'readonly');
    const done = transactionDone(tx);
    const headRequest = tx.objectStore('datasets').get(databaseIdentity);
    const packageRequest = tx.objectStore('keyPackages').get(`${databaseIdentity}:1`);
    const snapshotKeysRequest = tx.objectStore('snapshots').getAllKeys();
    const commitsRequest = tx.objectStore('commits').getAll();
    let snapshotRequest;
    let commitRequest;
    headRequest.onsuccess = () => {
      const head = headRequest.result;
      if (head && Number.isSafeInteger(head.snapshotGeneration) && head.snapshotGeneration > 0) {
        snapshotRequest = tx.objectStore('snapshots').get(`${databaseIdentity}:${head.snapshotGeneration}`);
      }
      if (head && validOperationId(head.operationId)) {
        commitRequest = tx.objectStore('commits').get(head.operationId);
      }
    };
    const state = await done;
    if (!state.completed) {
      throw storageError('STORAGE_TRANSACTION_ABORTED', 'Bootstrap state read transaction aborted.', state.error);
    }
    const head = headRequest.result;
    const snapshot = snapshotRequest?.result;
    const commit = commitRequest?.result;
    const keyPackage = packageRequest.result;
    if (!head || head.key !== databaseIdentity || head.databaseIdentity !== databaseIdentity ||
        head.persistenceVersion !== PERSISTENCE_FORMAT_VERSION ||
        !Number.isSafeInteger(head.snapshotGeneration) || head.snapshotGeneration < 1 ||
        !Number.isSafeInteger(head.managementRevision) || head.managementRevision < 1 ||
        !Number.isSafeInteger(head.dataRevision) || head.dataRevision < 1 ||
        head.headGeneration !== head.snapshotGeneration || !validOperationId(head.operationId)) {
      throw storageError('STORAGE_DATASET_INCOMPLETE', 'The bootstrap head is missing or invalid.');
    }
    const snapshotPrefix = `${databaseIdentity}:`;
    if (snapshotKeysRequest.result.some(key => {
      if (typeof key !== 'string' || !key.startsWith(snapshotPrefix)) return false;
      const suffix = key.slice(snapshotPrefix.length);
      return /^[1-9][0-9]*$/.test(suffix) &&
        Number.isSafeInteger(Number(suffix)) && Number(suffix) > head.snapshotGeneration;
    }) || commitsRequest.result.some(item =>
      item.databaseIdentity === databaseIdentity &&
      Number.isSafeInteger(item.managementRevision) && item.managementRevision > head.managementRevision
    )) {
      throw storageError('STORAGE_DATASET_INCOMPLETE', 'Newer persistent records contradict the bootstrap head.');
    }
    if (!snapshot || snapshot.key !== `${databaseIdentity}:${head.snapshotGeneration}` ||
        snapshot.databaseIdentity !== databaseIdentity ||
        snapshot.snapshotGeneration !== head.snapshotGeneration || snapshot.dataRevision !== head.dataRevision ||
        snapshot.operationId !== head.operationId || snapshot.formatVersion !== PERSISTENCE_FORMAT_VERSION ||
        snapshot.snapshotProfile !== 1 || !snapshotBytesValid(snapshot.bytes) ||
        snapshot.actualLength !== snapshot.bytes.byteLength) {
      throw storageError('STORAGE_SNAPSHOT_INVALID', 'The bootstrap snapshot is missing or inconsistent.');
    }
    const snapshotHeader = new DataView(snapshot.bytes.buffer, snapshot.bytes.byteOffset, snapshot.bytes.byteLength);
    if (snapshotHeader.getBigUint64(32, false) !== BigInt(head.snapshotGeneration) ||
        snapshotHeader.getBigUint64(40, false) !== BigInt(head.dataRevision)) {
      throw storageError('STORAGE_SNAPSHOT_INVALID', 'The snapshot header contradicts the persistent head.');
    }
    if (!commit || commit.key !== head.operationId || commit.operationId !== head.operationId ||
        commit.databaseIdentity !== databaseIdentity || commit.state !== 'Commit_Confirmed' ||
        commit.snapshotGeneration !== head.snapshotGeneration || commit.dataRevision !== head.dataRevision ||
        commit.managementRevision !== head.managementRevision ||
        !(commit.authenticationTag instanceof Uint8Array) || commit.authenticationTag.byteLength !== 32 ||
        (head.managementRevision === 1
          ? commit.previousManagementRevision !== 0 || head.previousSnapshotGeneration !== null
          : commit.previousManagementRevision !== head.managementRevision - 1 ||
            commit.previousSnapshotGeneration !== head.previousSnapshotGeneration ||
            commit.previousSnapshotGeneration !== head.snapshotGeneration - 1 ||
            !Number.isSafeInteger(commit.previousDataRevision) || commit.previousDataRevision < 1 ||
            commit.previousDataRevision > head.dataRevision)) {
      throw storageError('STORAGE_DATASET_INCOMPLETE', 'The bootstrap commit is missing or inconsistent.');
    }
    if (!keyPackage || keyPackage.key !== `${databaseIdentity}:1` ||
        keyPackage.databaseIdentity !== databaseIdentity || keyPackage.packageRevision !== 1 ||
        !(keyPackage.envelope instanceof Uint8Array)) {
      throw storageError('STORAGE_DATASET_INCOMPLETE', 'The bootstrap key package is missing or inconsistent.');
    }
    let envelopeCopy;
    try {
      envelopeCopy = copyValidatedKeyEnvelope(keyPackage.envelope);
    } catch (cause) {
      throw storageError('STORAGE_DATASET_INCOMPLETE', 'The bootstrap key package format is invalid.', cause);
    }
    if (!sameSnapshotBytes(envelopeCopy.subarray(16, 32), snapshot.bytes.subarray(16, 32))) {
      throw storageError('STORAGE_DATASET_INCOMPLETE', 'The bootstrap key package identity is inconsistent.');
    }
    return { head, snapshot, commit, keyPackage };
  }

  async readSnapshot(databaseIdentity, snapshotGeneration) {
    safeInteger(snapshotGeneration, 'Snapshot generation');
    await this.initialize();
    const tx = this.db.transaction(['snapshots'], 'readonly');
    const done = transactionDone(tx);
    const request = tx.objectStore('snapshots').get(`${databaseIdentity}:${snapshotGeneration}`);
    await done;
    return request.result || null;
  }

  async readCommit(operationId) {
    await this.initialize();
    const tx = this.db.transaction(['commits'], 'readonly');
    const done = transactionDone(tx);
    const request = tx.objectStore('commits').get(operationId);
    await done;
    return request.result || null;
  }

  async readKeyPackage(databaseIdentity) {
    if (typeof databaseIdentity !== 'string' || databaseIdentity.length === 0) {
      throw storageError('STORAGE_SCHEMA_INVALID', 'A database identity is required.');
    }
    await this.initialize();
    const tx = this.db.transaction(['keyPackages'], 'readonly');
    const done = transactionDone(tx);
    const request = tx.objectStore('keyPackages').get(`${databaseIdentity}:1`);
    const state = await done;
    if (!state.completed) {
      throw storageError('STORAGE_TRANSACTION_ABORTED', 'Key package read transaction aborted.', state.error);
    }
    return request.result || null;
  }

  async replaceKeyEnvelope({
    databaseIdentity,
    expectedPackageRevision = 1,
    expectedEnvelope: expectedInput,
    newEnvelope: newInput
  }) {
    if (typeof databaseIdentity !== 'string' || databaseIdentity.length === 0 ||
        expectedPackageRevision !== 1) {
      throw storageError('STORAGE_SCHEMA_INVALID', 'A valid key-package identity and revision are required.');
    }
    let expectedEnvelope;
    let newEnvelope;
    try {
      expectedEnvelope = copyValidatedKeyEnvelope(expectedInput);
      newEnvelope = copyValidatedKeyEnvelope(newInput);
    } catch (cause) {
      expectedEnvelope?.fill(0);
      newEnvelope?.fill(0);
      throw storageError('STORAGE_SCHEMA_INVALID', 'Key envelope format is invalid.', cause);
    }
    if (!sameSnapshotBytes(expectedEnvelope.subarray(16, 48), newEnvelope.subarray(16, 48))) {
      expectedEnvelope.fill(0);
      newEnvelope.fill(0);
      throw storageError('STORAGE_CONFLICT', 'A password change cannot replace the key identity.');
    }
    try {
      return await withStorageMutationLock(this.databaseName, this.storageLock, async () => {
        await this.initialize({ existingOnly: true });
        if (this.busy) throw storageError('STORAGE_BUSY', 'Storage Engine is busy.');
        this.busy = true;
        try {
          const tx = this.db.transaction(['keyPackages'], 'readwrite', { durability: 'strict' });
          const done = transactionDone(tx);
          const store = tx.objectStore('keyPackages');
          const key = `${databaseIdentity}:${expectedPackageRevision}`;
          let abortCode = null;
          let abortCause = null;
          const request = store.get(key);
          request.onerror = () => {
            abortCode = 'STORAGE_TRANSACTION_ABORTED';
            abortCause = request.error;
          };
          request.onsuccess = () => {
            const current = request.result;
            if (!current || current.key !== key || current.databaseIdentity !== databaseIdentity ||
                current.packageRevision !== expectedPackageRevision ||
                !sameSnapshotBytes(current.envelope, expectedEnvelope)) {
              abortCode = 'STORAGE_CONFLICT';
              tx.abort();
              return;
            }
            if (this.abortForTest('key_envelope_after_read', tx, { databaseIdentity }, (fault, error) => {
              abortCode = fault === 'quota' ? 'STORAGE_QUOTA_EXCEEDED' : 'STORAGE_TRANSACTION_ABORTED';
              abortCause = error;
            })) return;
            const put = store.put({ ...current, envelope: newEnvelope });
            put.onerror = () => {
              abortCause = put.error;
              if (put.error?.name === 'QuotaExceededError') {
                abortCode = 'STORAGE_QUOTA_EXCEEDED';
                return;
              }
              abortCode = 'STORAGE_TRANSACTION_ABORTED';
            };
            put.onsuccess = () => {
              if (this.abortForTest('key_envelope_after_put', tx, { databaseIdentity }, (fault, error) => {
                abortCode = fault === 'quota' ? 'STORAGE_QUOTA_EXCEEDED' : 'STORAGE_TRANSACTION_ABORTED';
                abortCause = error;
              })) return;
              this.abortForTest('key_envelope_before_complete', tx, { databaseIdentity }, (fault, error) => {
                abortCode = fault === 'quota' ? 'STORAGE_QUOTA_EXCEEDED' : 'STORAGE_TRANSACTION_ABORTED';
                abortCause = error;
              });
            };
          };
          const state = await done;
          if (!state.completed) {
            throw storageError(
              abortCode || 'STORAGE_TRANSACTION_ABORTED',
              'The key-envelope replacement transaction did not complete.',
              abortCause || state.error
            );
          }
          return { confirmed: true, databaseIdentity, packageRevision: expectedPackageRevision };
        } finally {
          this.busy = false;
        }
      });
    } finally {
      expectedEnvelope.fill(0);
      newEnvelope.fill(0);
    }
  }

  // Insert the complete authenticated backup in one strict read-write transaction, only into empty stores.
  async importBackupState({ head: inputHead, snapshot: inputSnapshot, commit: inputCommit, keyPackage: inputPackage, authenticated = false }) {
    if (!authenticated) {
      throw storageError('STORAGE_AUTHENTICATION_REQUIRED', 'A fully authenticated backup is required for import.');
    }
    if (!inputHead || inputHead.key !== 'dataset' || inputHead.databaseIdentity !== 'dataset' ||
        inputHead.persistenceVersion !== PERSISTENCE_FORMAT_VERSION ||
        inputHead.headGeneration !== inputHead.snapshotGeneration ||
        !Number.isSafeInteger(inputHead.snapshotGeneration) || inputHead.snapshotGeneration < 1 ||
        !Number.isSafeInteger(inputHead.dataRevision) || inputHead.dataRevision < 1 ||
        !Number.isSafeInteger(inputHead.managementRevision) || inputHead.managementRevision < 1 ||
        !validOperationId(inputHead.operationId) ||
        !inputSnapshot || inputSnapshot.databaseIdentity !== 'dataset' ||
        inputSnapshot.key !== `dataset:${inputHead.snapshotGeneration}` ||
        inputSnapshot.snapshotGeneration !== inputHead.snapshotGeneration ||
        inputSnapshot.dataRevision !== inputHead.dataRevision ||
        inputSnapshot.operationId !== inputHead.operationId ||
        inputSnapshot.formatVersion !== PERSISTENCE_FORMAT_VERSION ||
        inputSnapshot.snapshotProfile !== 1 ||
        inputSnapshot.actualLength !== inputSnapshot.bytes?.byteLength ||
        !snapshotBytesValid(inputSnapshot.bytes) ||
        !inputCommit || inputCommit.key !== inputHead.operationId ||
        inputCommit.operationId !== inputHead.operationId ||
        inputCommit.databaseIdentity !== 'dataset' ||
        inputCommit.state !== 'Commit_Confirmed' ||
        inputCommit.snapshotGeneration !== inputHead.snapshotGeneration ||
        inputCommit.dataRevision !== inputHead.dataRevision ||
        inputCommit.managementRevision !== inputHead.managementRevision ||
        !Number.isSafeInteger(inputCommit.previousManagementRevision) ||
        inputCommit.previousManagementRevision !== inputHead.managementRevision - 1 ||
        !(inputCommit.authenticationTag instanceof Uint8Array) ||
        inputCommit.authenticationTag.byteLength !== 32 ||
        !inputPackage || inputPackage.key !== 'dataset:1' ||
        inputPackage.databaseIdentity !== 'dataset' || inputPackage.packageRevision !== 1) {
      throw storageError('STORAGE_SCHEMA_INVALID', 'Authenticated backup records are inconsistent.');
    }
    if (inputHead.managementRevision === 1
      ? inputHead.previousSnapshotGeneration !== null ||
        (inputCommit.previousSnapshotGeneration ?? 0) !== 0 ||
        (inputCommit.previousDataRevision ?? 0) !== 0 ||
        inputCommit.previousManagementRevision !== 0
      : inputHead.previousSnapshotGeneration !== inputHead.snapshotGeneration - 1 ||
        inputCommit.previousSnapshotGeneration !== inputHead.previousSnapshotGeneration ||
        !Number.isSafeInteger(inputCommit.previousDataRevision) ||
        inputCommit.previousDataRevision < 1 ||
        inputCommit.previousDataRevision > inputHead.dataRevision) {
      throw storageError('STORAGE_SCHEMA_INVALID', 'Backup commit history metadata is inconsistent.');
    }

    const snapshotBytes = cloneSnapshotBytes(inputSnapshot.bytes);
    const authenticationTag = cloneAuthenticationTag(inputCommit.authenticationTag);
    let envelope;
    try {
      envelope = copyValidatedKeyEnvelope(inputPackage.envelope);
    } catch (cause) {
      snapshotBytes.fill(0);
      authenticationTag?.fill(0);
      throw storageError('STORAGE_SCHEMA_INVALID', 'Backup key envelope is invalid.', cause);
    }
    if (!sameSnapshotBytes(envelope.subarray(16, 32), snapshotBytes.subarray(16, 32))) {
      snapshotBytes.fill(0);
      authenticationTag.fill(0);
      envelope.fill(0);
      throw storageError('STORAGE_CONFLICT', 'Backup envelope and snapshot identities differ.');
    }
    const head = { ...inputHead };
    const snapshot = { ...inputSnapshot, bytes: snapshotBytes };
    const commit = { ...inputCommit, authenticationTag };
    const keyPackage = { ...inputPackage, envelope };

    try {
      return await withStorageMutationLock(this.databaseName, this.storageLock, async () => {
        await this.initialize();
        if (this.busy) throw storageError('STORAGE_BUSY', 'Storage Engine is busy.');
        this.busy = true;
        try {
          const tx = this.db.transaction(STORE_NAMES, 'readwrite', { durability: 'strict' });
          const done = transactionDone(tx);
          let abortCode = null;
          let abortCause = null;
          let aborted = false;
          let remaining = STORE_NAMES.length;
          const abort = (code, cause) => {
            if (aborted) return;
            aborted = true;
            abortCode = code;
            abortCause = cause || null;
            tx.abort();
          };
          const startWrites = () => {
            if (aborted) return;
            const records = [
              ['datasets', head],
              ['snapshots', {
                ...snapshot
              }],
              ['commits', commit],
              ['keyPackages', keyPackage]
            ];
            let index = 0;
            const writeNext = () => {
              if (aborted) return;
              if (index >= records.length) {
                this.abortForTest('backup_import_before_complete', tx, {
                  databaseIdentity: inputHead.databaseIdentity
                }, (fault, error) => {
                  abort(fault === 'quota' ? 'STORAGE_QUOTA_EXCEEDED' : 'STORAGE_TRANSACTION_ABORTED', error);
                });
                return;
              }
              const [storeName, record] = records[index++];
              const stage = [
                'backup_import_after_head_put',
                'backup_import_after_snapshot_put',
                'backup_import_after_commit_put',
                'backup_import_after_key_package_put'
              ][index - 1];
              const request = tx.objectStore(storeName).add(record);
              request.onerror = () => {
                const error = request.error;
                abort(error?.name === 'QuotaExceededError'
                  ? 'STORAGE_QUOTA_EXCEEDED'
                  : error?.name === 'ConstraintError' ? 'STORAGE_CONFLICT' : 'STORAGE_TRANSACTION_ABORTED', error);
              };
              request.onsuccess = () => {
                this.abortForTest(stage, tx, { databaseIdentity: inputHead.databaseIdentity }, (fault, error) => {
                  abort(fault === 'quota' ? 'STORAGE_QUOTA_EXCEEDED' : 'STORAGE_TRANSACTION_ABORTED', error);
                });
                if (!aborted) writeNext();
              };
            };
            writeNext();
          };
          for (const name of STORE_NAMES) {
            const request = tx.objectStore(name).count();
            request.onerror = () => abort('STORAGE_TRANSACTION_ABORTED', request.error);
            request.onsuccess = () => {
              if (aborted) return;
              if (request.result !== 0) {
                abort('STORAGE_CONFLICT', null);
                return;
              }
              if (--remaining === 0) startWrites();
            };
          }
          const state = await done;
          if (!state.completed) {
            throw storageError(
              abortCode || 'STORAGE_TRANSACTION_ABORTED',
              abortCode === 'STORAGE_CONFLICT'
                ? 'Backup import requires a completely empty storage namespace.'
                : 'Atomic backup import transaction aborted.',
              abortCause || state.error
            );
          }
          return {
            confirmed: true,
            snapshotGeneration: head.snapshotGeneration,
            dataRevision: head.dataRevision,
            managementRevision: head.managementRevision
          };
        } finally {
          this.busy = false;
        }
      });
    } finally {
      snapshotBytes.fill(0);
      authenticationTag.fill(0);
      envelope.fill(0);
    }
  }

  validateOperationId(operationId) {
    if (!validOperationId(operationId)) {
      throw storageError('STORAGE_SCHEMA_INVALID', 'An operation identity is required.');
    }
  }

  async preflightOperationId(operationId, expectedMatch) {
    const existing = await this.readCommit(operationId);
    if (!existing) return null;
    if (expectedMatch(existing)) return existing;
    throw storageError('STORAGE_CONFLICT', 'Operation identity already exists with different metadata.');
  }

  // Atomically initialize the dataset, snapshot, confirmed commit, and key envelope.
  async initializeDataset(options) {
    if (!snapshotBytesValid(options?.snapshotBytes)) {
      throw storageError('STORAGE_SNAPSHOT_INVALID', 'Snapshot bytes are invalid.');
    }
    const snapshotBytes = cloneSnapshotBytes(options.snapshotBytes);
    let keyEnvelope = options.keyEnvelope ?? null;
    if (keyEnvelope !== null) {
      try {
        keyEnvelope = copyValidatedKeyEnvelope(keyEnvelope);
      } catch (cause) {
        throw storageError('STORAGE_SCHEMA_INVALID', 'Key envelope format is invalid.', cause);
      }
    }
    const authenticationTag = cloneAuthenticationTag(options.authenticationTag);
    const copied = { ...options, snapshotBytes, keyEnvelope, authenticationTag };
    return withStorageMutationLock(this.databaseName, this.storageLock, () => this.#initializeDatasetLocked(copied));
  }

  async #initializeDatasetLocked({
    databaseIdentity,
    snapshotBytes,
    snapshotGeneration = 1,
    dataRevision = 1,
    operationId,
    keyEnvelope = null,
    authenticationTag = null,
    authenticated = false
  }) {
    if (!databaseIdentity || typeof databaseIdentity !== 'string') {
      throw storageError('STORAGE_SCHEMA_INVALID', 'A database identity is required.');
    }
    if (!authenticated) {
      throw storageError(
        'STORAGE_AUTHENTICATION_REQUIRED',
        'A snapshot must be authenticated before persistent storage.'
      );
    }
    this.validateOperationId(operationId);
    safeInteger(snapshotGeneration, 'Snapshot generation');
    safeInteger(dataRevision, 'Data revision');
    if (!snapshotBytesValid(snapshotBytes)) {
      throw storageError('STORAGE_SNAPSHOT_INVALID', 'Snapshot bytes are invalid.');
    }
    const snapshotCopy = cloneSnapshotBytes(snapshotBytes);
    let envelopeCopy = null;
    if (keyEnvelope !== null) {
      try {
        envelopeCopy = copyValidatedKeyEnvelope(keyEnvelope);
      } catch (cause) {
        throw storageError('STORAGE_SCHEMA_INVALID', 'Key envelope format is invalid.', cause);
      }
      if (!sameSnapshotBytes(envelopeCopy.subarray(16, 32), snapshotCopy.subarray(16, 32))) {
        throw storageError('STORAGE_CONFLICT', 'Key envelope and snapshot database identities differ.');
      }
      if (!(authenticationTag instanceof Uint8Array) || authenticationTag.byteLength !== 32) {
        throw storageError('STORAGE_SCHEMA_INVALID', 'An authenticated initial commit tag is required.');
      }
    } else if (authenticationTag !== null) {
      throw storageError('STORAGE_SCHEMA_INVALID', 'A commit tag requires a key envelope.');
    }
    await this.#initializeDatabase(false);

    const reused = await this.preflightOperationId(operationId, commit =>
      commit.databaseIdentity === databaseIdentity &&
      commit.snapshotGeneration === snapshotGeneration &&
      commit.dataRevision === dataRevision &&
      commit.managementRevision === 1
    );
    if (reused) {
      const resolution = await this.resolveCommit(operationId);
      const keyPackage = await this.readKeyPackage(databaseIdentity);
      if (
        resolution.status !== 'Commit_Confirmed' ||
        !sameSnapshotBytes(resolution.snapshot?.bytes, snapshotCopy) ||
        (envelopeCopy === null ? keyPackage !== null :
          !keyPackage || keyPackage.databaseIdentity !== databaseIdentity ||
          keyPackage.packageRevision !== 1 || !sameSnapshotBytes(keyPackage.envelope, envelopeCopy) ||
          !sameSnapshotBytes(resolution.commit?.authenticationTag, authenticationTag))
      ) {
        throw storageError(
          resolution.status === 'Commit_Conflict' || resolution.status === 'Commit_Confirmed'
            ? 'STORAGE_CONFLICT'
            : 'STORAGE_COMMIT_UNKNOWN',
          'Operation identity exists but its persisted snapshot could not be confirmed.'
        );
      }
      return {
        confirmed: true,
        operationId,
        snapshotGeneration,
        dataRevision,
        managementRevision: 1,
        reused: true
      };
    }

    if (this.busy) throw storageError('STORAGE_BUSY', 'Storage Engine is busy.');
    this.busy = true;

    try {
      const tx = this.db.transaction(STORE_NAMES, 'readwrite', { durability: 'strict' });
      const done = transactionDone(tx);
      let abortCode = null;
      let abortCause = null;

      const opCheckRequest = tx.objectStore('commits').get(operationId);
      opCheckRequest.onsuccess = () => {
        if (opCheckRequest.result) {
          abortCode = 'STORAGE_CONFLICT';
          tx.abort();
          return;
        }

        const initializeEmptyDataset = () => {
          const existingRequest = tx.objectStore('datasets').get(databaseIdentity);
          existingRequest.onsuccess = () => {
            if (existingRequest.result) {
              abortCode = 'STORAGE_CONFLICT';
              tx.abort();
              return;
            }

            const datasetPut = tx.objectStore('datasets').put({
              key: databaseIdentity,
              databaseIdentity,
              persistenceVersion: PERSISTENCE_FORMAT_VERSION,
              snapshotGeneration,
              dataRevision,
              managementRevision: 1,
              headGeneration: snapshotGeneration,
              previousSnapshotGeneration: null,
              operationId
            });

            datasetPut.onerror = () => {
              abortCause = datasetPut.error;
              if (datasetPut.error?.name === 'QuotaExceededError') {
                abortCode = 'STORAGE_QUOTA_EXCEEDED';
              }
              tx.abort();
            };

            datasetPut.onsuccess = () => {
              if (this.abortForTest('init_after_dataset_put', tx, { databaseIdentity, operationId }, (fault, error) => {
                abortCode = fault === 'quota' ? 'STORAGE_QUOTA_EXCEEDED' : 'STORAGE_TRANSACTION_ABORTED';
                abortCause = error;
              })) return;

              const snapshotPut = tx.objectStore('snapshots').put({
                key: `${databaseIdentity}:${snapshotGeneration}`,
                databaseIdentity,
                snapshotGeneration,
                dataRevision,
                formatVersion: PERSISTENCE_FORMAT_VERSION,
                snapshotProfile: 1,
                actualLength: snapshotCopy.length,
                operationId,
                bytes: snapshotCopy
              });

              snapshotPut.onerror = () => {
                abortCause = snapshotPut.error;
                if (snapshotPut.error?.name === 'QuotaExceededError') {
                  abortCode = 'STORAGE_QUOTA_EXCEEDED';
                }
                tx.abort();
              };

              snapshotPut.onsuccess = () => {
                if (this.abortForTest('init_after_snapshot_put', tx, { databaseIdentity, operationId }, (fault, error) => {
                  abortCode = fault === 'quota' ? 'STORAGE_QUOTA_EXCEEDED' : 'STORAGE_TRANSACTION_ABORTED';
                  abortCause = error;
                })) return;

                const commitPut = tx.objectStore('commits').put({
                  key: operationId,
                  operationId,
                  databaseIdentity,
                  previousManagementRevision: 0,
                  managementRevision: 1,
                  snapshotGeneration,
                  dataRevision,
                  ...(authenticationTag === null ? {} : { authenticationTag }),
                  state: 'Commit_Confirmed'
                });

                commitPut.onerror = () => {
                  abortCause = commitPut.error;
                  if (commitPut.error?.name === 'QuotaExceededError') {
                    abortCode = 'STORAGE_QUOTA_EXCEEDED';
                  }
                  tx.abort();
                };

                commitPut.onsuccess = () => {
                  if (this.abortForTest('init_after_commit_put', tx, { databaseIdentity, operationId }, (fault, error) => {
                    abortCode = fault === 'quota' ? 'STORAGE_QUOTA_EXCEEDED' : 'STORAGE_TRANSACTION_ABORTED';
                    abortCause = error;
                  })) return;
                  const finish = () => this.abortForTest('init_before_complete', tx, { databaseIdentity, operationId }, (fault, error) => {
                    abortCode = fault === 'quota' ? 'STORAGE_QUOTA_EXCEEDED' : 'STORAGE_TRANSACTION_ABORTED';
                    abortCause = error;
                  });
                  if (envelopeCopy === null) {
                    finish();
                    return;
                  }
                  const keyPut = tx.objectStore('keyPackages').add({
                    key: `${databaseIdentity}:1`,
                    databaseIdentity,
                    packageRevision: 1,
                    envelope: envelopeCopy
                  });
                  keyPut.onerror = () => {
                    abortCause = keyPut.error;
                    if (keyPut.error?.name === 'QuotaExceededError') abortCode = 'STORAGE_QUOTA_EXCEEDED';
                    if (keyPut.error?.name === 'ConstraintError') abortCode = 'STORAGE_CONFLICT';
                    tx.abort();
                  };
                  keyPut.onsuccess = () => {
                    if (this.abortForTest('init_after_key_package_put', tx, { databaseIdentity, operationId }, (fault, error) => {
                      abortCode = fault === 'quota' ? 'STORAGE_QUOTA_EXCEEDED' : 'STORAGE_TRANSACTION_ABORTED';
                      abortCause = error;
                    })) return;
                    finish();
                  };
                };
              };
            };
          };
          existingRequest.onerror = () => {
            abortCause = existingRequest.error;
            tx.abort();
          };
        };
        if (envelopeCopy === null) {
          initializeEmptyDataset();
          return;
        }
        let remaining = STORE_NAMES.length;
        let countAbortStarted = false;
        for (const storeName of STORE_NAMES) {
          const count = tx.objectStore(storeName).count();
          count.onerror = () => {
            if (countAbortStarted) return;
            countAbortStarted = true;
            abortCause = count.error;
            tx.abort();
          };
          count.onsuccess = () => {
            if (count.result !== 0) {
              countAbortStarted = true;
              abortCode = 'STORAGE_CONFLICT';
              tx.abort();
              return;
            }
            if (--remaining === 0) initializeEmptyDataset();
          };
        }
      };
      opCheckRequest.onerror = () => {
        abortCause = opCheckRequest.error;
        tx.abort();
      };

      const state = await done;
      if (!state.completed) {
        if (abortCode === 'STORAGE_CONFLICT') {
          throw storageError('STORAGE_CONFLICT', 'Dataset already exists or operation identity conflicts.', abortCause || state.error);
        }
        if (abortCode === 'STORAGE_QUOTA_EXCEEDED' || state.error?.name === 'QuotaExceededError') {
          throw storageError('STORAGE_QUOTA_EXCEEDED', 'IndexedDB quota was exceeded.', abortCause || state.error);
        }
        throw storageError('STORAGE_TRANSACTION_ABORTED', 'Initial setup transaction aborted.', abortCause || state.error);
      }

      return {
        confirmed: true,
        operationId,
        snapshotGeneration,
        dataRevision,
        managementRevision: 1
      };
    } finally {
      this.busy = false;
    }
  }

  // Copy caller-owned bytes and serialize the authenticated commit under the namespace mutation lock.
  async commitSnapshot(options) {
    if (!snapshotBytesValid(options?.snapshotBytes)) {
      throw storageError('STORAGE_SNAPSHOT_INVALID', 'Snapshot bytes are invalid.');
    }
    const authenticationTag = cloneAuthenticationTag(options.authenticationTag);
    const copied = { ...options, snapshotBytes: cloneSnapshotBytes(options.snapshotBytes), authenticationTag };
    return withStorageMutationLock(this.databaseName, this.storageLock, () => this.#commitSnapshotLocked(copied));
  }

  // Compare-and-swap the expected persistent head and publish all commit records atomically.
  async #commitSnapshotLocked({
    databaseIdentity,
    expectedSnapshotGeneration,
    expectedManagementRevision,
    expectedDataRevision,
    snapshotBytes,
    newSnapshotGeneration,
    newDataRevision,
    operationId,
    authenticationTag = null,
    authenticated = false
  }) {
    if (!databaseIdentity || typeof databaseIdentity !== 'string') {
      throw storageError('STORAGE_SCHEMA_INVALID', 'A database identity is required.');
    }
    if (!authenticated) {
      throw storageError(
        'STORAGE_AUTHENTICATION_REQUIRED',
        'Snapshot authentication must be completed before IndexedDB commit.'
      );
    }
    this.validateOperationId(operationId);
    safeInteger(expectedSnapshotGeneration, 'Expected snapshot generation');
    safeInteger(expectedManagementRevision, 'Expected management revision');
    safeInteger(expectedDataRevision, 'Expected data revision');
    safeInteger(newSnapshotGeneration, 'New snapshot generation');
    safeInteger(newDataRevision, 'New data revision');
    if (!snapshotBytesValid(snapshotBytes)) {
      throw storageError('STORAGE_SNAPSHOT_INVALID', 'Snapshot bytes are invalid.');
    }
    const snapshotCopy = cloneSnapshotBytes(snapshotBytes);
    if (
      newSnapshotGeneration !== expectedSnapshotGeneration + 1 ||
      newDataRevision < expectedDataRevision
    ) {
      throw storageError('STORAGE_CONFLICT', 'Snapshot or data revision is not a valid successor.');
    }
    await this.#initializeDatabase(false);

    const targetManagementRevision = expectedManagementRevision + 1;
    const reused = await this.preflightOperationId(operationId, commit =>
      commit.databaseIdentity === databaseIdentity &&
      commit.snapshotGeneration === newSnapshotGeneration &&
      commit.dataRevision === newDataRevision &&
      commit.managementRevision === targetManagementRevision &&
      commit.previousSnapshotGeneration === expectedSnapshotGeneration &&
      commit.previousManagementRevision === expectedManagementRevision &&
      commit.previousDataRevision === expectedDataRevision
    );
    if (reused) {
      const resolution = await this.resolveCommit(operationId);
      if (
        resolution.status !== 'Commit_Confirmed' ||
        !sameSnapshotBytes(resolution.snapshot?.bytes, snapshotCopy) ||
        (authenticationTag !== null && !sameSnapshotBytes(resolution.commit?.authenticationTag, authenticationTag))
      ) {
        throw storageError(
          resolution.status === 'Commit_Confirmed' || resolution.status === 'Commit_Conflict'
            ? 'STORAGE_CONFLICT'
            : 'STORAGE_COMMIT_UNKNOWN',
          'Operation identity exists but commit could not be confirmed safely.'
        );
      }
      return {
        confirmed: true,
        reused: true,
        operationId,
        snapshotGeneration: newSnapshotGeneration,
        dataRevision: newDataRevision,
        managementRevision: targetManagementRevision
      };
    }

    if (this.busy) throw storageError('STORAGE_BUSY', 'Storage Engine is busy.');
    this.busy = true;

    try {
      const tx = this.db.transaction(STORE_NAMES, 'readwrite', { durability: 'strict' });
      const done = transactionDone(tx);
      let abortCode = null;
      let abortCause = null;

      const opCheckRequest = tx.objectStore('commits').get(operationId);
      opCheckRequest.onsuccess = () => {
        if (opCheckRequest.result) {
          abortCode = 'STORAGE_CONFLICT';
          tx.abort();
          return;
        }

        if (this.abortForTest('commit_before_head_read', tx, { databaseIdentity, operationId }, (fault, error) => {
          abortCode = fault === 'quota' ? 'STORAGE_QUOTA_EXCEEDED' : 'STORAGE_TRANSACTION_ABORTED';
          abortCause = error;
        })) return;

        const datasetRequest = tx.objectStore('datasets').get(databaseIdentity);
        datasetRequest.onerror = () => {
          abortCause = datasetRequest.error;
          tx.abort();
        };

        datasetRequest.onsuccess = () => {
          const dataset = datasetRequest.result;
          if (
            !dataset ||
            dataset.databaseIdentity !== databaseIdentity ||
            dataset.snapshotGeneration !== expectedSnapshotGeneration ||
            dataset.managementRevision !== expectedManagementRevision ||
            dataset.dataRevision !== expectedDataRevision
          ) {
            abortCode = 'STORAGE_CONFLICT';
            tx.abort();
            return;
          }

          if (this.abortForTest('commit_after_head_read', tx, { dataset, operationId }, (fault, error) => {
            abortCode = fault === 'quota' ? 'STORAGE_QUOTA_EXCEEDED' : 'STORAGE_TRANSACTION_ABORTED';
            abortCause = error;
          })) return;

          if (this.abortForTest('commit_after_cas_validated', tx, { dataset, operationId }, (fault, error) => {
            abortCode = fault === 'quota' ? 'STORAGE_QUOTA_EXCEEDED' : 'STORAGE_TRANSACTION_ABORTED';
            abortCause = error;
          })) return;

          const packageRequest = tx.objectStore('keyPackages').get(`${databaseIdentity}:1`);
          packageRequest.onerror = () => {
            abortCause = packageRequest.error;
            tx.abort();
          };
          packageRequest.onsuccess = () => {
            if (packageRequest.result && (!(authenticationTag instanceof Uint8Array) || authenticationTag.byteLength !== 32)) {
              abortCode = 'STORAGE_CONFLICT';
              tx.abort();
              return;
            }
            if (!packageRequest.result && authenticationTag !== null) {
              abortCode = 'STORAGE_CONFLICT';
              tx.abort();
              return;
            }
            const snapshotPut = tx.objectStore('snapshots').put({
              key: `${databaseIdentity}:${newSnapshotGeneration}`,
              databaseIdentity,
              snapshotGeneration: newSnapshotGeneration,
              dataRevision: newDataRevision,
              formatVersion: PERSISTENCE_FORMAT_VERSION,
              snapshotProfile: 1,
              actualLength: snapshotCopy.length,
              operationId,
              bytes: snapshotCopy
            });

            snapshotPut.onerror = () => {
              abortCause = snapshotPut.error;
              if (snapshotPut.error?.name === 'QuotaExceededError') {
                abortCode = 'STORAGE_QUOTA_EXCEEDED';
              }
              tx.abort();
            };

            snapshotPut.onsuccess = () => {
              if (this.abortForTest('commit_after_snapshot_put', tx, { operationId }, (fault, error) => {
                abortCode = fault === 'quota' ? 'STORAGE_QUOTA_EXCEEDED' : 'STORAGE_TRANSACTION_ABORTED';
                abortCause = error;
              })) return;

              const commitPut = tx.objectStore('commits').put({
                key: operationId,
                operationId,
                databaseIdentity,
                previousSnapshotGeneration: expectedSnapshotGeneration,
                previousManagementRevision: expectedManagementRevision,
                previousDataRevision: expectedDataRevision,
                snapshotGeneration: newSnapshotGeneration,
                dataRevision: newDataRevision,
                managementRevision: targetManagementRevision,
                ...(authenticationTag === null ? {} : { authenticationTag }),
                state: 'Commit_Confirmed'
              });

              commitPut.onerror = () => {
                abortCause = commitPut.error;
                if (commitPut.error?.name === 'QuotaExceededError') {
                  abortCode = 'STORAGE_QUOTA_EXCEEDED';
                }
                tx.abort();
              };

              commitPut.onsuccess = () => {
                if (this.abortForTest('commit_after_commit_put', tx, { operationId }, (fault, error) => {
                  abortCode = fault === 'quota' ? 'STORAGE_QUOTA_EXCEEDED' : 'STORAGE_TRANSACTION_ABORTED';
                  abortCause = error;
                })) return;

                const datasetPut = tx.objectStore('datasets').put({
                  key: databaseIdentity,
                  databaseIdentity,
                  persistenceVersion: PERSISTENCE_FORMAT_VERSION,
                  snapshotGeneration: newSnapshotGeneration,
                  previousSnapshotGeneration: expectedSnapshotGeneration,
                  dataRevision: newDataRevision,
                  managementRevision: targetManagementRevision,
                  headGeneration: newSnapshotGeneration,
                  operationId
                });

                datasetPut.onerror = () => {
                  abortCause = datasetPut.error;
                  if (datasetPut.error?.name === 'QuotaExceededError') {
                    abortCode = 'STORAGE_QUOTA_EXCEEDED';
                  }
                  tx.abort();
                };

                datasetPut.onsuccess = () => {
                  if (this.abortForTest('commit_after_head_update', tx, { operationId }, (fault, error) => {
                    abortCode = fault === 'quota' ? 'STORAGE_QUOTA_EXCEEDED' : 'STORAGE_TRANSACTION_ABORTED';
                    abortCause = error;
                  })) return;

                  const oldestGeneration = expectedSnapshotGeneration - 1;
                  if (oldestGeneration >= 1) {
                    const deleteOldSnapshot = tx
                      .objectStore('snapshots')
                      .delete(`${databaseIdentity}:${oldestGeneration}`);

                    deleteOldSnapshot.onerror = () => {
                      abortCause = deleteOldSnapshot.error;
                      if (deleteOldSnapshot.error?.name === 'QuotaExceededError') {
                        abortCode = 'STORAGE_QUOTA_EXCEEDED';
                      }
                      tx.abort();
                    };

                    deleteOldSnapshot.onsuccess = () => {
                      if (this.abortForTest('commit_after_oldest_delete', tx, { operationId }, (fault, error) => {
                        abortCode = fault === 'quota' ? 'STORAGE_QUOTA_EXCEEDED' : 'STORAGE_TRANSACTION_ABORTED';
                        abortCause = error;
                      })) return;
                      this.abortForTest('commit_before_complete', tx, { operationId }, (fault, error) => {
                        abortCode = fault === 'quota' ? 'STORAGE_QUOTA_EXCEEDED' : 'STORAGE_TRANSACTION_ABORTED';
                        abortCause = error;
                      });
                    };
                    return;
                  }

                  this.abortForTest('commit_before_complete', tx, { operationId }, (fault, error) => {
                    abortCode = fault === 'quota' ? 'STORAGE_QUOTA_EXCEEDED' : 'STORAGE_TRANSACTION_ABORTED';
                    abortCause = error;
                  });
                };
                };
              };
          };
        };
      };
      opCheckRequest.onerror = () => {
        abortCause = opCheckRequest.error;
        tx.abort();
      };

      const state = await done;
      if (!state.completed) {
        if (abortCode === 'STORAGE_CONFLICT') {
          throw storageError('STORAGE_CONFLICT', 'Compare-and-swap conflict.', abortCause || state.error);
        }
        if (abortCode === 'STORAGE_QUOTA_EXCEEDED' || state.error?.name === 'QuotaExceededError') {
          throw storageError('STORAGE_QUOTA_EXCEEDED', 'IndexedDB quota was exceeded.', abortCause || state.error);
        }
        throw storageError('STORAGE_TRANSACTION_ABORTED', 'Snapshot commit transaction aborted.', abortCause || state.error);
      }

      const result = {
        confirmed: true,
        operationId,
        snapshotGeneration: newSnapshotGeneration,
        dataRevision: newDataRevision,
        managementRevision: targetManagementRevision
      };
      try {
        await this.#pruneCommitsLocked(databaseIdentity, targetManagementRevision);
      } catch (error) {
        const resolution = await this.resolveCommit(operationId);
        if (resolution.status !== 'Commit_Confirmed') {
          throw storageError(
            'STORAGE_COMMIT_UNKNOWN',
            'Commit completed but could not be confirmed after retention failed.',
            error
          );
        }
        result.retentionWarning = {
          code: error.code || error.name,
          message: error.message
        };
      }
      return result;
    } finally {
      this.busy = false;
    }
  }

  async pruneCommits(databaseIdentity, managementRevision) {
    return withStorageMutationLock(this.databaseName, this.storageLock, () =>
      this.#pruneCommitsLocked(databaseIdentity, managementRevision));
  }

  async #pruneCommitsLocked(databaseIdentity, managementRevision) {
    await this.#initializeDatabase(false);
    const tx = this.db.transaction(['commits'], 'readwrite', { durability: 'strict' });
    const done = transactionDone(tx);
    const allRequest = tx.objectStore('commits').getAll();
    allRequest.onsuccess = () => {
      const all = allRequest.result || [];
      const lowerBound = managementRevision - 1;
      for (const commit of all) {
        if (commit.databaseIdentity !== databaseIdentity) continue;
        if (!Number.isSafeInteger(commit.managementRevision)) continue;
        if (commit.managementRevision < lowerBound) {
          tx.objectStore('commits').delete(commit.key || commit.operationId);
        }
      }
    };
    allRequest.onerror = () => {
      tx.abort();
    };
    const state = await done;
    if (!state.completed) {
      if (state.error?.name === 'QuotaExceededError') {
        throw storageError('STORAGE_QUOTA_EXCEEDED', 'IndexedDB quota was exceeded while pruning commit history.', state.error);
      }
      throw storageError('STORAGE_TRANSACTION_ABORTED', 'Commit history retention transaction aborted.', state.error);
    }
  }

  // Resolve only the requested operation ID against persisted records without submitting another commit.
  async resolveCommit(operationId) {
    this.validateOperationId(operationId);

    const commit = await this.readCommit(operationId);
    if (!commit) {
      await this.initialize();
      const tx = this.db.transaction(['datasets'], 'readonly');
      const done = transactionDone(tx);
      const datasetsRequest = tx.objectStore('datasets').getAll();
      await done;
      const dataset = (datasetsRequest.result || []).find(item => item.operationId === operationId) || null;
      if (dataset && Number.isSafeInteger(dataset.snapshotGeneration)) {
        const snapshot = await this.readSnapshot(dataset.databaseIdentity, dataset.snapshotGeneration);
        if (
          snapshot &&
          snapshot.operationId === operationId &&
          snapshot.databaseIdentity === dataset.databaseIdentity &&
          snapshot.snapshotGeneration === dataset.snapshotGeneration &&
          snapshot.dataRevision === dataset.dataRevision &&
          snapshot.actualLength === snapshot.bytes?.byteLength &&
          snapshotBytesValid(snapshot.bytes)
        ) {
          return {
            status: 'Commit_Confirmed',
            commit: null,
            dataset,
            snapshot,
            reason: 'CurrentHeadMatchesOperationWithoutHistory'
          };
        }
      }
      return {
        status: 'Commit_Unknown',
        commit: null,
        dataset,
        reason: 'CommitRecordMissing'
      };
    }

    if (
      !commit.databaseIdentity ||
      commit.operationId !== operationId ||
      commit.key !== operationId ||
      !Number.isSafeInteger(commit.snapshotGeneration) ||
      !Number.isSafeInteger(commit.managementRevision) ||
      !Number.isSafeInteger(commit.dataRevision) ||
      commit.state !== 'Commit_Confirmed'
    ) {
      return {
        status: 'Commit_Unknown',
        commit,
        dataset: null,
        reason: 'CommitRecordInvalid'
      };
    }

    const dataset = await this.readHead(commit.databaseIdentity);
    const snapshot = await this.readSnapshot(commit.databaseIdentity, commit.snapshotGeneration);

    const snapshotMatchesCommit =
      Boolean(snapshot) &&
      snapshot.databaseIdentity === commit.databaseIdentity &&
      snapshot.operationId === operationId &&
      snapshot.snapshotGeneration === commit.snapshotGeneration &&
      snapshot.dataRevision === commit.dataRevision &&
      snapshot.actualLength === snapshot.bytes?.byteLength &&
      snapshotBytesValid(snapshot.bytes);

    const datasetMetadataValid =
      Boolean(dataset) &&
      dataset.key === commit.databaseIdentity &&
      dataset.databaseIdentity === commit.databaseIdentity &&
      Number.isSafeInteger(dataset.snapshotGeneration) &&
      Number.isSafeInteger(dataset.dataRevision) &&
      Number.isSafeInteger(dataset.managementRevision) &&
      dataset.headGeneration === dataset.snapshotGeneration &&
      validOperationId(dataset.operationId);

    const exactHeadMatch =
      datasetMetadataValid &&
      dataset.snapshotGeneration === commit.snapshotGeneration &&
      dataset.managementRevision === commit.managementRevision &&
      dataset.dataRevision === commit.dataRevision &&
      dataset.operationId === operationId;

    if (exactHeadMatch && snapshotMatchesCommit) {
      return {
        status: 'Commit_Confirmed',
        commit,
        dataset,
        snapshot,
        reason: exactHeadMatch ? 'HeadMatchesCommit' : 'SnapshotMatchesCommit'
      };
    }

    if (!dataset) {
      return {
        status: 'Commit_Unknown',
        commit,
        dataset: null,
        snapshot,
        reason: 'DatasetMissing'
      };
    }

    if (!datasetMetadataValid || dataset.managementRevision < commit.managementRevision) {
      return {
        status: 'Commit_Unknown',
        commit,
        dataset,
        snapshot,
        reason: datasetMetadataValid ? 'CommitRecordAheadOfHead' : 'DatasetRecordInvalid'
      };
    }

    const currentHeadSnapshot = dataset.snapshotGeneration === commit.snapshotGeneration
      ? snapshot
      : await this.readSnapshot(dataset.databaseIdentity, dataset.snapshotGeneration);
    const currentHeadIsConsistent =
      Boolean(currentHeadSnapshot) &&
      currentHeadSnapshot.databaseIdentity === dataset.databaseIdentity &&
      currentHeadSnapshot.snapshotGeneration === dataset.snapshotGeneration &&
      currentHeadSnapshot.dataRevision === dataset.dataRevision &&
      currentHeadSnapshot.operationId === dataset.operationId &&
      currentHeadSnapshot.actualLength === currentHeadSnapshot.bytes?.byteLength &&
      snapshotBytesValid(currentHeadSnapshot.bytes);

    if (!currentHeadIsConsistent) {
      return {
        status: 'Commit_Unknown',
        commit,
        dataset,
        snapshot,
        reason: 'CurrentHeadSnapshotInconsistent'
      };
    }

    if (snapshotMatchesCommit && dataset.managementRevision > commit.managementRevision) {
      return {
        status: 'Commit_Confirmed',
        commit,
        dataset,
        snapshot,
        reason: 'HistoricalSnapshotMatchesCommit'
      };
    }

    if (dataset.managementRevision > commit.managementRevision && dataset.operationId !== operationId) {
      return {
        status: 'Commit_Conflict',
        commit,
        dataset,
        snapshot,
        reason: 'HeadAdvancedWithDifferentOperation'
      };
    }

    return {
      status: 'Commit_Unknown',
      commit,
      dataset,
      snapshot,
      reason: 'InsufficientEvidence'
    };
  }

  estimateStorage() {
    if (!navigator.storage?.estimate) {
      return Promise.resolve({ supported: false });
    }
    return navigator.storage.estimate().then(estimate => ({
      supported: true,
      quota: estimate.quota,
      usage: estimate.usage,
      usageDetails: estimate.usageDetails
    }));
  }
}
