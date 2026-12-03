import { Phase0442a5Database } from './phase0442a5-database.mjs';
import { KeyManager } from './key-manager.mjs';
import { SnapshotAuthenticator } from '../phase0442a4/snapshot-authenticator.mjs';
import { createKeyEnvelope, rewrapKeyEnvelope } from '../phase0452e/key-envelope.mjs';
import { withStorageMutationLock } from '../phase0452e/storage-lock.mjs';
import { commitAuthenticationFields, encodeCommitAuthentication } from '../phase0452e/commit-auth.mjs';
import {
  createSnapshotDatabaseIdentity,
  copySnapshotBytes,
  SNAPSHOT_FORMAT,
  SNAPSHOT_EXPORT_LIFECYCLE
} from '../phase0442a4/snapshot-format.mjs';

const SQLITE_OK = 0;
const SQLITE_MISUSE = 21;
const RESTORE_MODE = Object.freeze({
  NORMAL: 'NormalRestore',
  TECHNICAL_RECOVERY: 'TechnicalRecovery',
  HISTORICAL: 'HistoricalRestore'
});
const SQLITE_OPEN_FUNCTIONS = Object.freeze({
  create: '_phase0442a5_open_new',
  existing: '_phase0442a5_open_existing'
});
const sessionRecords = new WeakMap();
const moduleStates = new WeakMap();
const databaseHeader = new TextEncoder().encode('SQLite format 3\0');

function getModuleState(module) {
  let state = moduleStates.get(module);
  if (!state) {
    state = {
      poisoned: false,
      poisonCause: null,
      nextPath: 1,
      records: new Set(),
      files: new Map()
    };
    moduleStates.set(module, state);
  }
  return state;
}

function adapterError(code, message, cause) {
  const error = new Error(message, cause === undefined ? undefined : { cause });
  error.code = code;
  return error;
}

function isWasmTrap(error) {
  return typeof WebAssembly !== 'undefined' && error instanceof WebAssembly.RuntimeError;
}

function equalBytes(left, right) {
  if (!(left instanceof Uint8Array) || !(right instanceof Uint8Array) ||
      left.byteLength !== right.byteLength) return false;
  let difference = 0;
  for (let index = 0; index < left.byteLength; index++) {
    difference |= left[index] ^ right[index];
  }
  return difference === 0;
}

async function fingerprintDatabaseBytes(bytes) {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle || typeof subtle.digest !== 'function') {
    throw adapterError(
      'ERR_RESTORE_COMPARISON',
      'Web Crypto SHA-256 is required to retain the trusted snapshot comparison.'
    );
  }
  try {
    return new Uint8Array(await subtle.digest('SHA-256', bytes));
  } catch (cause) {
    throw adapterError(
      'ERR_RESTORE_COMPARISON',
      'The trusted snapshot comparison could not be calculated.',
      cause
    );
  }
}

function clearLastSnapshot(record) {
  record.lastSnapshot?.databaseFingerprint.fill(0);
  record.lastSnapshot = null;
}

function nextSnapshotGeneration(record) {
  const next = record.snapshotGeneration + 1;
  if (!Number.isSafeInteger(next) || next < 1) {
    throw adapterError('ERR_SNAPSHOT_METADATA', 'Snapshot generation is exhausted.');
  }

  return next;
}

function assertRuntime(module) {
  const functions = [
    '_malloc', '_free', '_sqlite3_errmsg', '_sqlite3_column_count',
    '_sqlite3_column_name', '_sqlite3_column_type', '_sqlite3_column_blob',
    '_sqlite3_column_bytes', '_sqlite3_column_text', '_sqlite3_bind_blob',
    '_sqlite3_bind_text', '_sqlite3_bind_int64', '_sqlite3_bind_double',
    '_sqlite3_bind_null', '_sqlite3_bind_parameter_count', '_sqlite3_get_autocommit',
    '_phase0442a5_open_new', '_phase0442a5_open_existing',
    '_phase0442a5_apply_raw_key', '_phase0442a5_initialize',
    '_phase0442a5_install_authorizer', '_phase0442a5_read_metadata',
    '_phase0442a5_prepare', '_phase0442a5_step', '_phase0442a5_finalize',
    '_phase0442a5_transaction_state', '_phase0442a5_open_statement_count',
    '_phase0442a5_snapshot_begin', '_phase0442a5_snapshot_end',
    '_phase0442a5_close'
  ];
  for (const name of functions) {
    if (typeof module?.[name] !== 'function') {
      throw adapterError('ERR_WASM_EXPORT', `Required internal WASM export is missing: ${name}.`);
    }
  }
  for (const name of ['allocateUTF8', 'getValue', 'UTF8ToString', 'lengthBytesUTF8']) {
    if (typeof module?.[name] !== 'function') {
      throw adapterError('ERR_WASM_RUNTIME', `Required Emscripten runtime method is missing: ${name}.`);
    }
  }
  if (!(module.HEAPU8 instanceof Uint8Array) || !module.FS ||
      typeof module.FS.analyzePath !== 'function' ||
      typeof module.FS.readFile !== 'function' ||
      typeof module.FS.writeFile !== 'function' ||
      typeof module.FS.unlink !== 'function') {
    throw adapterError('ERR_WASM_RUNTIME', 'WASM memory or filesystem is unavailable.');
  }
}

export class Phase0442a5Adapter {
  #runtime;
  #snapshotAuthenticator;

  constructor(module, keyManager = new KeyManager()) {
    assertRuntime(module);
    this.module = module;
    this.keyManager = keyManager;
    this.#snapshotAuthenticator = new SnapshotAuthenticator(keyManager);
    this.#runtime = getModuleState(module);
    this.orphanedRecords = new Map();
  }

  get poisoned() {
    return this.#runtime.poisoned;
  }

  #assertUsable() {
    if (this.#runtime.poisoned) {
      throw adapterError('ERR_WASM_POISONED', 'The WASM instance is unusable after an abnormal call.');
    }
  }

  #poison(cause) {
    if (this.#runtime.poisoned) return;
    this.#runtime.poisoned = true;
    this.#runtime.poisonCause = cause;
    for (const record of this.#runtime.records) {
      if (record.state === 'released' || record.state === 'transferred') continue;
      record.state = 'error';
      record.operationGeneration++;
      record.comparisonAvailable = false;
      clearLastSnapshot(record);
      record.adapter.keyManager.failClosed(record.keyReference, cause);
    }
  }

  #nextDatabasePath() {
    this.#assertUsable();
    while (true) {
      const path = `/phase0442a5-${this.#runtime.nextPath++}.db`;
      if (!Number.isSafeInteger(this.#runtime.nextPath)) {
        throw adapterError('ERR_PATH_EXHAUSTED', 'Temporary database paths are exhausted.');
      }
      if (!this.module.FS.analyzePath(path).exists) return path;
    }
  }

  #trackOpenRecord(record) {
    let entry = this.#runtime.files.get(record.path);
    if (!entry) {
      entry = { owner: null, activeRecords: new Set() };
      this.#runtime.files.set(record.path, entry);
    }
    if (record.ownsFile) {
      if (entry.owner && entry.owner !== record) {
        throw adapterError('ERR_FILE_OWNERSHIP', 'Another session owns this database file.');
      }
      entry.owner = record;
    }
    entry.activeRecords.add(record);
    record.fileEntry = entry;
  }

  #untrackOpenRecord(record) {
    const entry = record.fileEntry;
    if (!entry) return;
    entry.activeRecords.delete(record);
    if (entry.owner === record && !record.fileCreated) entry.owner = null;
    record.fileEntry = null;
    if (entry.activeRecords.size === 0 && !entry.owner) {
      this.#runtime.files.delete(record.path);
    }
  }

  #deleteOwnedFile(record) {
    if (!record.ownsFile || !record.fileCreated) {
      throw adapterError('ERR_FILE_OWNERSHIP', 'This session does not own a created database file.');
    }
    const entry = this.#runtime.files.get(record.path);
    if (!entry || entry.owner !== record) {
      throw adapterError('ERR_FILE_OWNERSHIP', 'Database file ownership is no longer registered to this session.');
    }
    if (entry.activeRecords.size > 0) {
      throw adapterError('ERR_DATABASE_IN_USE', 'The database file cannot be deleted while any connection is open.');
    }
    this.#removeFile(record.path);
    entry.owner = null;
    record.ownsFile = false;
    record.fileCreated = false;
    if (entry.activeRecords.size === 0) this.#runtime.files.delete(record.path);
  }

  #allocateDatabase(path, mode) {
    this.#assertUsable();
    const module = this.module;
    let filenamePointer = 0;
    let outputPointer = 0;
    let opened;
    try {
      try {
        filenamePointer = module.allocateUTF8(path);
        outputPointer = module._malloc(8);
      } catch (error) {
        this.#poison(error);
        throw adapterError('ERR_WASM_POISONED', 'WASM allocation threw while opening the database.', error);
      }
      if (!filenamePointer || !outputPointer) {
        throw adapterError('ERR_WASM_ALLOC', 'Unable to reserve WASM memory for database opening.');
      }

      let heap = module.HEAPU8;
      const validPointer = (pointer, length, view) =>
        Number.isInteger(pointer) && pointer > 0 && pointer <= 0xffffffff &&
        pointer + length <= 0x100000000 && pointer + length <= view.byteLength;
      if (!(heap instanceof Uint8Array) || !validPointer(filenamePointer, 1, heap) ||
          !validPointer(outputPointer, 8, heap) || outputPointer % 4 !== 0 ||
          heap.indexOf(0, filenamePointer) === -1) {
        this.#poison(adapterError('ERR_WASM_BOUNDS', 'Database-open pointers are outside WASM bounds.'));
        throw adapterError('ERR_WASM_POISONED', 'Database-open pointers are invalid.');
      }
      heap.fill(0, outputPointer, outputPointer + 8);

      let result;
      try {
        result = module[SQLITE_OPEN_FUNCTIONS[mode]](filenamePointer, outputPointer, outputPointer + 4);
      } catch (error) {
        this.#poison(error);
        throw adapterError('ERR_WASM_POISONED', 'WASM database opening threw; its state is no longer trusted.', error);
      }

      heap = module.HEAPU8;
      if (!(heap instanceof Uint8Array) || !validPointer(outputPointer, 8, heap)) {
        this.#poison(adapterError('ERR_WASM_BOUNDS', 'WASM memory became invalid while opening the database.'));
        throw adapterError('ERR_WASM_POISONED', 'WASM memory became invalid while opening the database.');
      }
      let databasePointer;
      let handle;
      try {
        databasePointer = module.getValue(outputPointer, 'i32');
        handle = module.getValue(outputPointer + 4, 'i32');
      } catch (error) {
        this.#poison(error);
        throw adapterError('ERR_WASM_POISONED', 'Reading database-open results threw.', error);
      }
      if (result !== SQLITE_OK) {
        const error = adapterError('ERR_DATABASE_OPEN', `SQLCipher database open failed with result ${result}.`);
        if (databasePointer && handle > 0) error.database = { databasePointer, handle };
        throw error;
      }
      if (!databasePointer || !Number.isInteger(handle) || handle <= 0) {
        this.#poison(adapterError('ERR_WASM_HANDLE', 'WASM returned an invalid managed database handle.'));
        throw adapterError('ERR_WASM_POISONED', 'WASM returned an invalid managed database handle.');
      }
      opened = { databasePointer, handle };
      return opened;
    } finally {
      if (!this.poisoned) {
        try {
          if (outputPointer) module._free(outputPointer);
          if (filenamePointer) module._free(filenamePointer);
        } catch (error) {
          this.#poison(error);
          const failure = adapterError('ERR_WASM_POISONED', 'WASM memory cleanup failed after database opening.', error);
          if (opened) failure.database = opened;
          throw failure;
        }
      }
    }
  }

  #installAuthorizer(record) {
    this.#assertUsable();
    let result;
    try {
      result = this.module._phase0442a5_install_authorizer(record.handle);
    } catch (error) {
      this.#poison(error);
      throw adapterError('ERR_WASM_POISONED', 'The WASM authorizer call threw; the instance is unusable.', error);
    }
    if (result !== SQLITE_OK) {
      throw adapterError(
        'ERR_DATABASE_METADATA',
        `Internal database metadata validation or authorizer installation failed with result ${result}.`
      );
    }
  }

  #metadataBuffer(record, operation, description) {
    const module = this.module;
    let pointer = 0;
    let result;
    let primaryError;
    try {
      pointer = module._malloc(24);
      if (!pointer) throw adapterError('ERR_WASM_ALLOC', `Unable to allocate memory for ${description}.`);
      let heap = module.HEAPU8;
      if (!(heap instanceof Uint8Array) || pointer <= 0 ||
          pointer + 24 > heap.byteLength || pointer % 8 !== 0) {
        this.#poison(adapterError('ERR_WASM_BOUNDS', `WASM memory bounds are invalid for ${description}.`));
        throw adapterError('ERR_WASM_POISONED', `WASM memory bounds are invalid for ${description}.`);
      }
      heap.fill(0, pointer, pointer + 24);
      try {
        result = operation(record.handle, pointer, pointer + 16);
      } catch (error) {
        this.#poison(error);
        throw adapterError('ERR_WASM_POISONED', `The WASM ${description} call threw.`, error);
      }
      if (result !== SQLITE_OK) {
        throw adapterError('ERR_DATABASE_METADATA', `${description} failed with SQLite result ${result}.`);
      }
      heap = module.HEAPU8;
      if (!(heap instanceof Uint8Array) || pointer + 24 > heap.byteLength) {
        this.#poison(adapterError('ERR_WASM_BOUNDS', `WASM memory bounds changed during ${description}.`));
        throw adapterError('ERR_WASM_POISONED', `WASM memory bounds changed during ${description}.`);
      }
      const revision = new DataView(heap.buffer, heap.byteOffset, heap.byteLength)
        .getBigInt64(pointer + 16, true);
      if (revision < 1n || revision > BigInt(Number.MAX_SAFE_INTEGER)) {
        throw adapterError('ERR_DATABASE_METADATA', 'The database revision is outside the supported range.');
      }
      return {
        databaseIdentity: heap.slice(pointer, pointer + 16),
        dataRevision: Number(revision)
      };
    } catch (error) {
      primaryError = error;
      if (isWasmTrap(error)) this.#poison(error);
      throw error;
    } finally {
      if (pointer) {
        try {
          const heap = module.HEAPU8;
          if (!(heap instanceof Uint8Array) || pointer + 24 > heap.byteLength) {
            throw adapterError('ERR_WASM_BOUNDS', `WASM memory bounds changed before ${description} cleanup.`);
          }
          heap.fill(0, pointer, pointer + 24);
          module._free(pointer);
        } catch (cleanupError) {
          this.#poison(cleanupError);
          const failure = adapterError('ERR_WASM_POISONED', `WASM cleanup failed after ${description}.`, cleanupError);
          if (primaryError) {
            throw new AggregateError([primaryError, failure], `${description} and cleanup both failed.`);
          }
          throw failure;
        }
      }
    }
  }

  #initializeMetadata(record, identity) {
    const module = this.module;
    let pointer = 0;
    let primaryError;
    try {
      pointer = module._malloc(16);
      if (!pointer) throw adapterError('ERR_WASM_ALLOC', 'Unable to allocate database identity memory.');
      const heap = module.HEAPU8;
      if (!(heap instanceof Uint8Array) || pointer <= 0 || pointer + 16 > heap.byteLength) {
        this.#poison(adapterError('ERR_WASM_BOUNDS', 'Database identity memory is outside WASM bounds.'));
        throw adapterError('ERR_WASM_POISONED', 'Database identity memory is outside WASM bounds.');
      }
      heap.set(identity, pointer);
      let result;
      try {
        result = module._phase0442a5_initialize(record.handle, pointer, 16);
      } catch (error) {
        this.#poison(error);
        throw adapterError('ERR_WASM_POISONED', 'Database metadata initialization threw.', error);
      }
      if (result !== SQLITE_OK) {
        throw adapterError('ERR_DATABASE_METADATA', `Database metadata initialization failed with SQLite result ${result}.`);
      }
    } catch (error) {
      primaryError = error;
      if (isWasmTrap(error)) this.#poison(error);
      throw error;
    } finally {
      if (pointer) {
        try {
          const heap = module.HEAPU8;
          if (!(heap instanceof Uint8Array) || pointer + 16 > heap.byteLength) {
            throw adapterError('ERR_WASM_BOUNDS', 'Database identity memory became invalid before cleanup.');
          }
          heap.fill(0, pointer, pointer + 16);
          module._free(pointer);
        } catch (cleanupError) {
          this.#poison(cleanupError);
          const failure = adapterError('ERR_WASM_POISONED', 'WASM cleanup failed after database metadata initialization.', cleanupError);
          if (primaryError) {
            throw new AggregateError(
              [primaryError, failure],
              'Database metadata initialization and cleanup both failed.'
            );
          }
          throw failure;
        }
      }
    }
  }

  #readInternalMetadata(record, description) {
    const metadata = this.#metadataBuffer(
      record,
      (handle, identityPointer, revisionPointer) =>
        this.module._phase0442a5_read_metadata(handle, identityPointer, revisionPointer),
      description
    );
    if (!equalBytes(metadata.databaseIdentity, record.databaseIdentity)) {
      record.comparisonAvailable = false;
      metadata.databaseIdentity.fill(0);
      throw adapterError('ERR_DATABASE_IDENTITY', 'The internal database identity changed.');
    }
    let autocommit;
    try {
      autocommit = this.module._sqlite3_get_autocommit(record.database.dbPtr);
    } catch (cause) {
      metadata.databaseIdentity.fill(0);
      this.#poison(cause);
      throw adapterError('ERR_WASM_POISONED', 'The transaction boundary could not be verified.', cause);
    }
    if (autocommit !== 0 && autocommit !== 1) {
      metadata.databaseIdentity.fill(0);
      this.#poison(adapterError('ERR_WASM_STATE', 'WASM returned an invalid autocommit state.'));
      throw adapterError('ERR_WASM_POISONED', 'The transaction boundary is invalid.');
    }
    if (autocommit === 0) return metadata;
    if (record.confirmedRevision !== null &&
        metadata.dataRevision < record.confirmedRevision) {
      record.comparisonAvailable = false;
      metadata.databaseIdentity.fill(0);
      throw adapterError(
        'ERR_RESTORE_STALE_REVISION',
        'The encrypted database revision is older than the revision already confirmed in this session.'
      );
    }
    record.confirmedRevision = metadata.dataRevision;
    record.comparisonAvailable = true;
    return metadata;
  }

  async #openRecord(
    identity,
    keyReference,
    path,
    mode,
    ownsFile,
    releaseKeyOnFailure = false,
    fileAlreadyCreated = false,
    expectedMetadata = null,
    creationDatabaseIdentity = null
  ) {
    const record = {
      adapter: this,
      identity,
      keyReference,
      path,
      handle: 0,
      database: null,
      state: 'opening',
      operationGeneration: 1,
      activeOperations: 0,
      idleWaiters: [],
      queue: Promise.resolve(),
      snapshotGeneration: 0,
      historicalScoped: this.keyManager.status(keyReference).historicalScoped === true,
      databaseIdentity: null,
      confirmedRevision: null,
      comparisonAvailable: false,
      lastSnapshot: null,
      ownsFile,
      fileCreated: fileAlreadyCreated
    };
    this.#runtime.records.add(record);
    let openAttempted = false;

    try {
      if (mode === 'existing') {
        if (!this.module.FS.analyzePath(path).exists) {
          throw adapterError('ERR_DATABASE_MISSING', 'The existing encrypted database does not exist.');
        }
        const bytes = this.module.FS.readFile(path);
        if (bytes.byteLength < 16 || databaseHeader.every((byte, index) => bytes[index] === byte)) {
          throw adapterError('ERR_DATABASE_FORMAT', 'The existing database is empty, truncated, or has a plaintext SQLite header.');
        }
      } else if (this.module.FS.analyzePath(path).exists) {
        throw adapterError('ERR_DATABASE_EXISTS', 'A new database path must not already exist.');
      }

      this.#trackOpenRecord(record);
      openAttempted = true;
      const opened = this.#allocateDatabase(path, mode);
      record.handle = opened.handle;
      record.database = new Phase0442a5Database(this.module, opened.databasePointer, record.handle);
      if (mode === 'create') record.fileCreated = true;
      const generation = record.operationGeneration;
      await this.#applyKeyReference(record);
      if (record.state !== 'opening' || record.operationGeneration !== generation || this.poisoned) {
        throw adapterError('ERR_STALE_OPERATION', 'Database opening became stale during key initialization.');
      }
      if (mode === 'create') {
        const identityBytes = creationDatabaseIdentity
          ? creationDatabaseIdentity.slice()
          : createSnapshotDatabaseIdentity();
        try {
          this.#initializeMetadata(record, identityBytes);
        } finally {
          identityBytes.fill(0);
        }
      }
      this.#installAuthorizer(record);
      const internalMetadata = this.#metadataBuffer(
        record,
        (handle, identityPointer, revisionPointer) =>
          this.module._phase0442a5_read_metadata(handle, identityPointer, revisionPointer),
        'Internal database metadata read'
      );
      record.databaseIdentity = internalMetadata.databaseIdentity.slice();
      if (expectedMetadata &&
          (!equalBytes(internalMetadata.databaseIdentity, expectedMetadata.databaseIdentity) ||
           internalMetadata.dataRevision !== expectedMetadata.dataRevision)) {
        internalMetadata.databaseIdentity.fill(0);
        throw adapterError(
          'ERR_SNAPSHOT_DATABASE_BINDING',
          'Snapshot header identity or revision does not match the encrypted database metadata.'
        );
      }
      record.confirmedRevision = internalMetadata.dataRevision;
      record.comparisonAvailable = true;
      internalMetadata.databaseIdentity.fill(0);
      this.#verifyDatabase(record, mode === 'existing');
      if (record.state !== 'opening' || record.operationGeneration !== generation || this.poisoned) {
        throw adapterError('ERR_STALE_OPERATION', 'Database opening became stale during verification.');
      }
      record.state = 'open';
      return this.#session(record);
    } catch (error) {
      if (openAttempted && mode === 'create' && record.ownsFile &&
          this.module.FS.analyzePath(path).exists) {
        record.fileCreated = true;
      }
      if (error.database) {
        record.handle = error.database.handle;
        record.database = new Phase0442a5Database(this.module, error.database.databasePointer, record.handle);
      }
      if (!this.poisoned && record.handle) {
        try {
          this.#closeRecord(record);
        } catch (closeError) {
          record.state = 'error';
          this.orphanedRecords.set(keyReference, record);
          if (releaseKeyOnFailure) {
            try {
              await this.keyManager.release(keyReference, async () => this.#closeRecord(record));
            } catch (releaseError) {
              throw new AggregateError(
                [error, closeError, releaseError],
                'Database initialization failed and its key or handle could not be released.'
              );
            }
            if (!this.poisoned && record.database?.closed) {
              record.state = 'released';
              this.#runtime.records.delete(record);
              this.orphanedRecords.delete(keyReference);
              if (record.ownsFile && record.fileCreated) {
                try {
                  this.#deleteOwnedFile(record);
                } catch (cleanupError) {
                  throw new AggregateError(
                    [error, closeError, cleanupError],
                    'Database initialization failed; retry closed the handle but file cleanup failed.'
                  );
                }
              }
              throw new AggregateError(
                [error, closeError],
                'Database initialization failed; cleanup succeeded after retrying the close.'
              );
            }
          }
          throw new AggregateError([error, closeError], 'Database initialization failed and the handle could not be closed.');
        }
      } else if (this.poisoned) {
        this.keyManager.failClosed(keyReference, error);
        record.state = 'error';
        this.orphanedRecords.set(keyReference, record);
      }
      if (!this.poisoned && (!record.database || record.database.closed)) {
        this.#untrackOpenRecord(record);
        this.#runtime.records.delete(record);
      }
      if (record.ownsFile && record.fileCreated && !this.poisoned) {
        try {
          this.#deleteOwnedFile(record);
        } catch (cleanupError) {
          throw new AggregateError([error, cleanupError], 'Database initialization failed and its created file could not be removed.');
        }
      }
      if (releaseKeyOnFailure && !this.poisoned) {
        const status = this.keyManager.status(keyReference);
        if (status.state !== 'released' && status.state !== 'error') {
          await this.keyManager.release(keyReference, async () => {});
        }
      }
      throw error;
    }
  }

  #applyKeyReference(record) {
    return this.keyManager.applyRawKey(
      record.keyReference,
      this.module,
      record.handle,
      cause => this.#poison(cause)
    );
  }

  #verifyDatabase(record, existing) {
    const db = record.database;
    const cipherVersion = db.query('PRAGMA cipher_version')[0]?.cipher_version;
    if (typeof cipherVersion !== 'string' || cipherVersion.length === 0) {
      throw adapterError('ERR_SQLCIPHER_VERSION', 'SQLCipher runtime version is unavailable.');
    }
    const schema = db.query('SELECT count(*) AS object_count FROM sqlite_master')[0]?.object_count;
    if (typeof schema !== 'string' || !/^\d+$/.test(schema)) {
      throw adapterError('ERR_SCHEMA_READ', 'The database schema could not be read with the supplied key.');
    }
    if (existing) {
      const journalMode = db.query('PRAGMA journal_mode')[0]?.journal_mode;
      if (journalMode !== 'delete') {
        throw adapterError('ERR_DATABASE_JOURNAL', `Existing database requires DELETE journal mode, got ${journalMode}.`);
      }
      this.#assertDatabaseLayout(db);
      for (const suffix of ['-journal', '-wal', '-shm']) {
        if (this.module.FS.analyzePath(record.path + suffix).exists) {
          throw adapterError('ERR_DATABASE_AUXILIARY', `Existing database has an auxiliary file: ${suffix}`);
        }
      }
      this.#checkIntegrity(db);
    }
    return { cipherVersion, schemaObjects: Number(schema) };
  }

  #assertDatabaseLayout(db) {
    const databases = db.query('PRAGMA database_list');
    const attached = databases.map(entry => entry.name);
    if (attached.filter(name => name === 'main').length !== 1 ||
        attached.some(name => name !== 'main' && name !== 'temp')) {
      throw adapterError('ERR_DATABASE_ATTACHMENTS', 'The database has an unexpected attached database.');
    }
    if (attached.includes('temp') &&
        db.query("SELECT name FROM temp.sqlite_master WHERE type IN ('table','index','view','trigger')").length !== 0) {
      throw adapterError('ERR_DATABASE_TEMP', 'The database contains temporary SQLite objects.');
    }
  }

  #checkIntegrity(db) {
    const cipher = db.query('PRAGMA cipher_integrity_check');
    const integrity = db.query('PRAGMA integrity_check');
    const foreignKeys = db.query('PRAGMA foreign_key_check');
    if (cipher.length !== 0 || integrity.length !== 1 || integrity[0]?.integrity_check !== 'ok' ||
        foreignKeys.length !== 0) {
      throw adapterError('ERR_DATABASE_INTEGRITY', 'The database failed SQLCipher, SQLite, or foreign-key integrity checks.');
    }
  }

  #beginSnapshot(record) {
    try {
      return this.#metadataBuffer(
        record,
        (handle, identityPointer, revisionPointer) =>
          this.module._phase0442a5_snapshot_begin(handle, identityPointer, revisionPointer),
        'Consistent database snapshot lock'
      );
    } catch (error) {
      let cleanupResult;
      try {
        cleanupResult = this.module._phase0442a5_snapshot_end(record.handle);
      } catch (cleanupError) {
        this.#poison(cleanupError);
        throw new AggregateError(
          [error, cleanupError],
          'Snapshot lock setup failed and its rollback call threw.'
        );
      }
      if (cleanupResult !== SQLITE_OK && cleanupResult !== SQLITE_MISUSE) {
        const cleanupError = adapterError(
          'ERR_SNAPSHOT_LOCK',
          `Snapshot lock rollback failed with SQLite result ${cleanupResult}.`
        );
        this.#poison(cleanupError);
        throw new AggregateError([error, cleanupError], 'Snapshot lock setup and rollback both failed.');
      }
      throw error;
    }
  }

  #endSnapshot(record) {
    let result;
    try {
      result = this.module._phase0442a5_snapshot_end(record.handle);
    } catch (error) {
      this.#poison(error);
      throw adapterError('ERR_WASM_POISONED', 'Snapshot lock rollback threw.', error);
    }
    if (result !== SQLITE_OK) {
      const error = adapterError('ERR_SNAPSHOT_LOCK', `Snapshot lock rollback failed with SQLite result ${result}.`);
      this.#poison(error);
      throw error;
    }
  }

  #snapshotState(record, db) {
    let autocommit;
    let transactionState;
    let statementCount;
    try {
      autocommit = this.module._sqlite3_get_autocommit(db.dbPtr);
      transactionState = this.module._phase0442a5_transaction_state(record.handle);
      statementCount = this.module._phase0442a5_open_statement_count(record.handle);
    } catch (cause) {
      this.#poison(cause);
      throw adapterError('ERR_WASM_POISONED', 'Reading database snapshot state threw.', cause);
    }
    if ((autocommit !== 0 && autocommit !== 1) ||
        !Number.isInteger(transactionState) || transactionState < 0 ||
        !Number.isInteger(statementCount) || statementCount < 0) {
      const cause = adapterError('ERR_WASM_STATE', 'WASM returned invalid database snapshot state.');
      this.#poison(cause);
      throw adapterError('ERR_WASM_POISONED', 'Database snapshot state is invalid.', cause);
    }
    return { autocommit, transactionState, statementCount };
  }

  #closeRecord(record) {
    if (!record.database || record.database.closed) return;
    this.#assertUsable();
    let result;
    try {
      result = this.module._phase0442a5_close(record.handle);
    } catch (error) {
      this.#poison(error);
      throw adapterError('ERR_WASM_POISONED', 'The database close call threw; its state is no longer trusted.', error);
    }
    if (result !== SQLITE_OK) {
      throw adapterError('ERR_DATABASE_CLOSE', `SQLCipher database close failed with result ${result}.`);
    }
    record.database.closed = true;
    this.#untrackOpenRecord(record);
  }

  #removeFile(path) {
    this.#assertUsable();
    for (const suffix of ['', '-journal', '-wal', '-shm']) {
      const candidate = path + suffix;
      if (this.module.FS.analyzePath(candidate).exists) this.module.FS.unlink(candidate);
    }
  }

  #enqueue(record, operation) {
    if (record.state !== 'open' || this.poisoned) {
      return Promise.reject(adapterError('ERR_DATABASE_UNAVAILABLE', 'The database is not available for operations.'));
    }
    const generation = record.operationGeneration;
    record.activeOperations++;
    const task = record.queue.then(async () => {
      if (record.state !== 'open' || record.operationGeneration !== generation || this.poisoned) {
        throw adapterError('ERR_STALE_OPERATION', 'The database operation became stale before execution.');
      }
      let result;
      try {
        result = await operation(record.database);
      } catch (error) {
        if (isWasmTrap(error)) {
          this.#poison(error);
          throw error;
        }
        try {
          this.#readInternalMetadata(record, 'Post-error internal database metadata read')
            .databaseIdentity.fill(0);
        } catch (metadataError) {
          record.comparisonAvailable = false;
          throw new AggregateError(
            [error, metadataError],
            'Database operation failed and its trusted revision could not be confirmed.'
          );
        }
        throw error;
      }
      try {
        this.#readInternalMetadata(record, 'Post-operation internal database metadata read')
          .databaseIdentity.fill(0);
      } catch (error) {
        record.comparisonAvailable = false;
        throw error;
      }
      if (record.state !== 'open' || record.operationGeneration !== generation) {
        throw adapterError('ERR_STALE_OPERATION', 'The database operation completed after its generation became stale.');
      }
      return result;
    });
    record.queue = task.then(() => undefined, () => undefined);
    return task.finally(() => {
      record.activeOperations--;
      if (record.activeOperations === 0) {
        for (const resolve of record.idleWaiters.splice(0)) resolve();
      }
    });
  }

  async #waitForOperations(record) {
    if (record.activeOperations > 0) {
      await new Promise(resolve => record.idleWaiters.push(resolve));
    }
  }

  #session(record) {
    const adapter = this;
    const session = Object.freeze({
      [SNAPSHOT_EXPORT_LIFECYCLE]() {
        const keyStatus = adapter.keyManager.status(record.keyReference);
        return Object.freeze({
          state: record.state,
          operationGeneration: record.operationGeneration,
          keyState: keyStatus.state,
          activeOperations: keyStatus.activeOperations
        });
      },
      exec(sql, parameters = []) {
        if (record.historicalScoped) {
          throw adapterError(
            'ERR_HISTORICAL_SOURCE_MUTATION',
            'A temporary HistoricalRestore source cannot execute application SQL.'
          );
        }
        return adapter.#enqueue(record, db => db.exec(sql, parameters));
      },
      query(sql, parameters = []) {
        if (record.historicalScoped) {
          throw adapterError(
            'ERR_HISTORICAL_SOURCE_MUTATION',
            'A temporary HistoricalRestore source cannot execute application queries.'
          );
        }
        return adapter.#enqueue(record, db => db.query(sql, parameters));
      },
      snapshot() {
        return adapter.#enqueue(record, async db => {
          if (record.historicalScoped) {
            throw adapterError(
              'ERR_HISTORICAL_SOURCE_MUTATION',
              'A temporary HistoricalRestore source cannot create snapshots.'
            );
          }
          const fileEntry = adapter.#runtime.files.get(record.path);
          if (!fileEntry || !fileEntry.activeRecords.has(record) || fileEntry.activeRecords.size !== 1) {
            throw adapterError('ERR_SNAPSHOT_SHARED', 'Snapshot refused while another connection uses the database file.');
          }
          const keyStatus = adapter.keyManager.status(record.keyReference);
          if (keyStatus.state !== 'available' || keyStatus.activeOperations !== 0) {
            throw adapterError('ERR_SNAPSHOT_BUSY', 'Snapshot refused while the database key is in use.');
          }
          const initialState = adapter.#snapshotState(record, db);
          if (initialState.autocommit !== 1 ||
              initialState.transactionState !== 0 ||
              initialState.statementCount !== 0) {
            throw adapterError('ERR_SNAPSHOT_BUSY', 'Snapshot refused while SQLite reports an active operation.');
          }
          const journalMode = db.query('PRAGMA journal_mode')[0]?.journal_mode;
          if (journalMode !== 'delete') {
            throw adapterError('ERR_SNAPSHOT_JOURNAL', `Snapshot requires DELETE journal mode, got ${journalMode}.`);
          }
          adapter.#assertDatabaseLayout(db);
          for (const suffix of ['-journal', '-wal', '-shm']) {
            if (adapter.module.FS.analyzePath(record.path + suffix).exists) {
              throw adapterError('ERR_SNAPSHOT_AUXILIARY', `Snapshot refused while an auxiliary database file exists: ${suffix}`);
            }
          }
          let bytes;
          let databaseMetadata;
          let authenticatedBytes;
          let databaseFingerprint;
          let snapshotLock = false;
          let metadata;
          try {
            databaseMetadata = adapter.#beginSnapshot(record);
            snapshotLock = true;
            const lockedState = adapter.#snapshotState(record, db);
            if (lockedState.autocommit !== 0 ||
                lockedState.transactionState !== 1 ||
                lockedState.statementCount !== 0) {
              throw adapterError('ERR_SNAPSHOT_BUSY', 'SQLite did not hold the expected read snapshot.');
            }
            adapter.#checkIntegrity(db);
            bytes = adapter.module.FS.readFile(record.path);
            if (bytes.byteLength < 16 ||
                databaseHeader.every((byte, index) => bytes[index] === byte)) {
              throw adapterError('ERR_SNAPSHOT_FORMAT', 'Snapshot is empty or has a plaintext SQLite header.');
            }
            for (const suffix of ['-journal', '-wal', '-shm']) {
              if (adapter.module.FS.analyzePath(record.path + suffix).exists) {
                throw adapterError(
                  'ERR_SNAPSHOT_AUXILIARY',
                  `Snapshot refused while an auxiliary database file exists: ${suffix}`
                );
              }
            }
            metadata = {
              databaseIdentity: databaseMetadata.databaseIdentity.slice(),
              snapshotGeneration: nextSnapshotGeneration(record),
              dataRevision: databaseMetadata.dataRevision,
              snapshotProfile: 'phase5'
            };
            if (!record.comparisonAvailable ||
                !equalBytes(databaseMetadata.databaseIdentity, record.databaseIdentity) ||
                databaseMetadata.dataRevision < record.confirmedRevision) {
              record.comparisonAvailable = false;
              throw adapterError(
                'ERR_RESTORE_COMPARISON_MISSING',
                'The current committed revision is not available for snapshot comparison.'
              );
            }
            record.confirmedRevision = databaseMetadata.dataRevision;
            adapter.#endSnapshot(record);
            snapshotLock = false;
            const operationGeneration = record.operationGeneration;
            const pendingSnapshot = adapter.#snapshotAuthenticator.create(
              record.keyReference,
              metadata,
              bytes
            );
            const pendingFingerprint = fingerprintDatabaseBytes(bytes);
            bytes.fill(0);
            const [authenticated, fingerprint] = await Promise.all([
              pendingSnapshot,
              pendingFingerprint
            ]);
            authenticatedBytes = authenticated.bytes;
            databaseFingerprint = fingerprint;
            if (record.state !== 'open' ||
                record.operationGeneration !== operationGeneration ||
                adapter.poisoned) {
              authenticated.bytes.fill(0);
              databaseFingerprint.fill(0);
              authenticatedBytes = null;
              databaseFingerprint = null;
              throw adapterError('ERR_STALE_OPERATION', 'Snapshot creation became stale during authentication.');
            }
            if (record.confirmedRevision !== metadata.dataRevision) {
              authenticated.bytes.fill(0);
              databaseFingerprint.fill(0);
              authenticatedBytes = null;
              databaseFingerprint = null;
              record.comparisonAvailable = false;
              throw adapterError(
                'ERR_RESTORE_STALE_REVISION',
                'The snapshot revision no longer matches the revision confirmed for this session.'
              );
            }
            clearLastSnapshot(record);
            record.lastSnapshot = {
              snapshotGeneration: metadata.snapshotGeneration,
              dataRevision: metadata.dataRevision,
              databaseFingerprint
            };
            databaseFingerprint = null;
            record.snapshotGeneration = metadata.snapshotGeneration;
            authenticatedBytes = null;
            return authenticated.bytes;
          } finally {
            if (snapshotLock) adapter.#endSnapshot(record);
            bytes?.fill(0);
            authenticatedBytes?.fill(0);
            databaseFingerprint?.fill(0);
            databaseMetadata?.databaseIdentity.fill(0);
            metadata?.databaseIdentity.fill(0);
          }
        });
      },
      async close() {
        if (record.state === 'closed') return false;
        if (record.state !== 'open') {
          throw adapterError('ERR_DATABASE_STATE', 'The database cannot be closed from its current state.');
        }
        record.state = 'closing';
        const generation = ++record.operationGeneration;
        await adapter.#waitForOperations(record);
        if (record.state !== 'closing' || record.operationGeneration !== generation || adapter.poisoned) {
          throw adapterError('ERR_STALE_OPERATION', 'Database close became stale while waiting for active operations.');
        }
        try {
          adapter.#closeRecord(record);
          record.state = 'closed';
          return true;
        } catch (error) {
          if (record.state === 'closing') record.state = 'error';
          throw error;
        }
      },
      async release() {
        if (record.state === 'released') return false;
        if (record.releasePromise) return record.releasePromise;
        if (record.state !== 'open' && record.state !== 'closed' && record.state !== 'error') {
          throw adapterError('ERR_DATABASE_STATE', 'The database cannot be released from its current state.');
        }
        adapter.#assertUsable();
        record.state = 'releasing';
        const generation = ++record.operationGeneration;
        record.releasePromise = (async () => {
          try {
            await adapter.#waitForOperations(record);
            if (record.state !== 'releasing' || record.operationGeneration !== generation || adapter.poisoned) {
              throw adapterError('ERR_STALE_OPERATION', 'Database release became stale while waiting for active operations.');
            }
            const result = await adapter.keyManager.release(record.keyReference, async () => {
              if (record.state !== 'releasing' || record.operationGeneration !== generation || adapter.poisoned) {
                throw adapterError('ERR_STALE_OPERATION', 'Database release became stale before close.');
              }
              adapter.#closeRecord(record);
            });
            if (record.state !== 'releasing' || record.operationGeneration !== generation || adapter.poisoned) {
              throw adapterError('ERR_STALE_OPERATION', 'Database release became stale after close.');
            }
            record.state = 'released';
            record.comparisonAvailable = false;
            record.confirmedRevision = null;
            clearLastSnapshot(record);
            adapter.#runtime.records.delete(record);
            return result;
          } catch (error) {
            if (record.state === 'releasing') record.state = 'error';
            throw error;
          } finally {
            record.releasePromise = null;
          }
        })();
        return record.releasePromise;
      },
      async reopen() {
        if (record.state !== 'closed' || adapter.poisoned) {
          throw adapterError('ERR_DATABASE_STATE', 'Only a closed database in a healthy WASM instance can be reopened.');
        }
        record.state = 'opening';
        const generation = ++record.operationGeneration;
        try {
          adapter.#trackOpenRecord(record);
          const opened = adapter.#allocateDatabase(record.path, 'existing');
          record.handle = opened.handle;
          record.database = new Phase0442a5Database(adapter.module, opened.databasePointer, record.handle);
          await adapter.#applyKeyReference(record);
          if (record.state !== 'opening' || record.operationGeneration !== generation || adapter.poisoned) {
            throw adapterError('ERR_STALE_OPERATION', 'Database reopen became stale during key initialization.');
          }
          adapter.#installAuthorizer(record);
          const internalMetadata = adapter.#readInternalMetadata(
            record,
            'Reopen internal database metadata read'
          );
          internalMetadata.databaseIdentity.fill(0);
          adapter.#verifyDatabase(record, true);
          if (record.state !== 'opening' || record.operationGeneration !== generation || adapter.poisoned) {
            throw adapterError('ERR_STALE_OPERATION', 'Database reopen became stale during verification.');
          }
          record.state = 'open';
          return true;
        } catch (error) {
          if (error.database) {
            record.handle = error.database.handle;
            record.database = new Phase0442a5Database(
              adapter.module, error.database.databasePointer, record.handle
            );
          }
          if (!adapter.poisoned && record.handle && record.database && !record.database.closed) {
            try {
              adapter.#closeRecord(record);
            } catch (closeError) {
              record.state = 'error';
              throw new AggregateError([error, closeError], 'Database reopen failed and its handle could not be closed.');
            }
          }
          if (!adapter.poisoned && (!record.database || record.database.closed)) {
            adapter.#untrackOpenRecord(record);
          }
          record.state = 'error';
          throw error;
        }
      },
      async deleteTemporaryFile() {
        if (record.state !== 'released' && record.state !== 'closed' &&
            record.state !== 'transferred') {
          throw adapterError('ERR_DATABASE_STATE', 'Temporary database files can only be removed after close.');
        }
        if (!record.ownsFile) {
          throw adapterError('ERR_FILE_OWNERSHIP', 'This session does not own the database file.');
        }
        adapter.#deleteOwnedFile(record);
      }
    });
    sessionRecords.set(session, { adapter, record });
    return session;
  }

  async #restoreSnapshot(sourceSession, snapshotBytes, mode = RESTORE_MODE.NORMAL) {
    if (mode !== RESTORE_MODE.NORMAL) {
      throw adapterError('ERR_RESTORE_MODE', 'Only NormalRestore is available in this evaluation phase.');
    }
    const source = sessionRecords.get(sourceSession);
    if (!source || source.adapter.keyManager !== this.keyManager || source.record.state !== 'closed') {
      throw adapterError('ERR_SNAPSHOT_SOURCE', 'Restore requires a closed source session owned by the same KeyManager.');
    }
    source.adapter.#assertUsable();
    const keyStatus = this.keyManager.status(source.record.keyReference);
    if (keyStatus.state !== 'available' || keyStatus.activeOperations !== 0 ||
        source.record.activeOperations !== 0 || !source.record.database?.closed) {
      throw adapterError('ERR_SNAPSHOT_SOURCE', 'Snapshot restore requires an idle source with exclusive key ownership.');
    }
    if (!source.record.comparisonAvailable ||
        !Number.isSafeInteger(source.record.confirmedRevision) ||
        source.record.confirmedRevision < 1 ||
        !source.record.lastSnapshot ||
        source.record.lastSnapshot.dataRevision !== source.record.confirmedRevision ||
        !Number.isSafeInteger(source.record.snapshotGeneration)) {
      throw adapterError(
        'ERR_RESTORE_COMPARISON_MISSING',
        'NormalRestore requires current session metadata and a previously confirmed snapshot.'
      );
    }

    const transferGeneration = ++source.record.operationGeneration;
    source.record.state = 'transferring';
    const identity = Object.freeze({});
    let path;
    let fileWritten = false;
    let openAttempted = false;
    let restoredSession;
    let verifiedSnapshot;
    let databaseFingerprint;
    try {
      verifiedSnapshot = await this.#snapshotAuthenticator.verify(
        source.record.keyReference,
        snapshotBytes,
        { allowPhase5: true }
      );
      if (verifiedSnapshot.metadata.snapshotProfile !== 'phase5') {
        throw adapterError(
          'ERR_SNAPSHOT_PROFILE',
          'Authenticated Phase .4 snapshots are not Phase .5 database-bound snapshots.'
        );
      }
      if (!equalBytes(verifiedSnapshot.metadata.databaseIdentity, source.record.databaseIdentity)) {
        throw adapterError(
          'ERR_SNAPSHOT_IDENTITY',
          'Snapshot identity does not match the expected logical database identity.'
        );
      }
      if (verifiedSnapshot.metadata.dataRevision < source.record.confirmedRevision) {
        throw adapterError(
          'ERR_RESTORE_STALE_REVISION',
          'NormalRestore rejected a snapshot with an older data revision.'
        );
      }
      if (verifiedSnapshot.metadata.snapshotGeneration < source.record.snapshotGeneration) {
        throw adapterError(
          'ERR_RESTORE_STALE_GENERATION',
          'NormalRestore rejected a snapshot with an older confirmed generation.'
        );
      }
      if (verifiedSnapshot.metadata.snapshotGeneration > source.record.snapshotGeneration) {
        throw adapterError(
          'ERR_RESTORE_HISTORY',
          'The snapshot generation is not confirmed by the active session.'
        );
      }
      if (verifiedSnapshot.metadata.dataRevision > source.record.confirmedRevision) {
        throw adapterError(
          'ERR_RESTORE_HISTORY',
          'The snapshot revision is not linked to the current session history.'
        );
      }
      databaseFingerprint = await fingerprintDatabaseBytes(
        verifiedSnapshot.encryptedDatabaseBytes
      );
      if (verifiedSnapshot.metadata.dataRevision !== source.record.lastSnapshot.dataRevision ||
          !equalBytes(databaseFingerprint, source.record.lastSnapshot.databaseFingerprint)) {
        throw adapterError(
          'ERR_RESTORE_HISTORY',
          'The snapshot has the current revision but its data history cannot be verified against this session.'
        );
      }
      if (source.record.state !== 'transferring' ||
          source.record.operationGeneration !== transferGeneration ||
          source.adapter.poisoned || this.poisoned) {
        throw adapterError('ERR_STALE_OPERATION', 'Snapshot verification became stale before database import.');
      }
      path = this.#nextDatabasePath();
      fileWritten = true;
      this.module.FS.writeFile(path, verifiedSnapshot.encryptedDatabaseBytes);
      openAttempted = true;
      restoredSession = await this.#openRecord(
        identity,
        source.record.keyReference,
        path,
        'existing',
        true,
        false,
        true,
        verifiedSnapshot.metadata
      );

      if (source.record.state !== 'transferring' ||
          source.record.operationGeneration !== transferGeneration ||
          source.adapter.poisoned || this.poisoned) {
        throw adapterError('ERR_STALE_OPERATION', 'Snapshot restore became stale before key ownership transfer.');
      }

      const restored = sessionRecords.get(restoredSession);
      restored.record.snapshotGeneration = verifiedSnapshot.metadata.snapshotGeneration;
      restored.record.confirmedRevision = verifiedSnapshot.metadata.dataRevision;
      restored.record.comparisonAvailable = true;
      restored.record.lastSnapshot = {
        snapshotGeneration: verifiedSnapshot.metadata.snapshotGeneration,
        dataRevision: verifiedSnapshot.metadata.dataRevision,
        databaseFingerprint
      };
      databaseFingerprint = null;
      const transferredReference = this.keyManager.transfer(source.record.keyReference, identity);
      restored.record.keyReference = transferredReference;
      source.record.state = 'transferred';
      source.record.operationGeneration++;
      source.record.comparisonAvailable = false;
      source.record.confirmedRevision = null;
      clearLastSnapshot(source.record);
      source.adapter.#runtime.records.delete(source.record);
      return restoredSession;
    } catch (error) {
      if (restoredSession) {
        const restored = sessionRecords.get(restoredSession);
        try {
          if (restored.record.state === 'open') await restoredSession.close();
          if (restored.record.state === 'closed') await restoredSession.deleteTemporaryFile();
          clearLastSnapshot(restored.record);
          restored.record.comparisonAvailable = false;
          restored.record.confirmedRevision = null;
        } catch (closeError) {
          source.record.state = 'error';
          source.record.operationGeneration++;
          source.adapter.keyManager.failClosed(source.record.keyReference, closeError);
          throw new AggregateError(
            [error, closeError],
            'Snapshot restore failed and its target database could not be safely discarded.'
          );
        }
      } else if (fileWritten && !openAttempted && !this.poisoned) {
        this.#removeFile(path);
      }
      if (source.record.state === 'transferring' &&
          source.record.operationGeneration === transferGeneration) {
        const status = this.keyManager.status(source.record.keyReference);
        if (!source.adapter.poisoned && status.state === 'available' &&
            status.activeOperations === 0) {
          source.record.state = 'closed';
        } else {
          source.record.state = 'error';
          source.record.operationGeneration++;
          if (status.state !== 'error') {
            source.adapter.keyManager.failClosed(source.record.keyReference, error);
          }
        }
      }
      throw error;
    } finally {
      databaseFingerprint?.fill(0);
      verifiedSnapshot?.destroy();
    }
  }

  restoreSnapshot(sourceSession, snapshotBytes) {
    this.#assertUsable();
    if (arguments.length !== 2) {
      throw adapterError('ERR_RESTORE_MODE', 'Restore modes are not exposed through the public adapter API.');
    }
    return this.#restoreSnapshot(sourceSession, snapshotBytes, RESTORE_MODE.NORMAL);
  }

  async restoreHistoricalSnapshot(sourceSession, snapshotBytes, confirmed) {
    this.#assertUsable();
    if (arguments.length !== 3 || confirmed !== true) {
      throw adapterError(
        'ERR_HISTORICAL_CONFIRMATION',
        'HistoricalRestore requires explicit confirmation.'
      );
    }
    if (typeof this.module._phase0443_4_copy_database !== 'function') {
      throw adapterError(
        'ERR_HISTORICAL_UNSUPPORTED',
        'The active WASM candidate does not provide the historical copy operation.'
      );
    }
    const current = sessionRecords.get(sourceSession);
    if (!current ||
        current.adapter.keyManager !== this.keyManager ||
        current.record.state !== 'open') {
      throw adapterError(
        'ERR_HISTORICAL_SOURCE',
        'HistoricalRestore requires an open current session owned by this adapter.'
      );
    }
    this.#assertUsable();
    const keyStatus = this.keyManager.status(current.record.keyReference);
    if (keyStatus.state !== 'available' || keyStatus.activeOperations !== 0 ||
        current.record.activeOperations !== 0) {
      throw adapterError(
        'ERR_HISTORICAL_BUSY',
        'HistoricalRestore requires an idle source database and key.'
      );
    }

    const sourceIdentity = Object.freeze({});
    let sourceKeyReference;
    let sourcePath;
    let sourceSessionTemporary;
    let targetSession;
    let verifiedSnapshot;
    let targetIdentityPointer = 0;
    const historicalJobIdentity = Object.freeze({});
    try {
      verifiedSnapshot = await this.#snapshotAuthenticator.verify(
        current.record.keyReference,
        snapshotBytes,
        { allowPhase5: true }
      );
      if (verifiedSnapshot.metadata.snapshotProfile !== 'phase5') {
        throw adapterError(
          'ERR_SNAPSHOT_PROFILE',
          'HistoricalRestore requires an authenticated Phase .5 snapshot.'
        );
      }
      if (!equalBytes(
        verifiedSnapshot.metadata.databaseIdentity,
        current.record.databaseIdentity
      )) {
        throw adapterError(
          'ERR_SNAPSHOT_IDENTITY',
          'Historical snapshot identity does not match the controlled source identity.'
        );
      }

      const sourceOperation = ++current.record.operationGeneration;
      sourceKeyReference = this.keyManager.duplicateForHistoricalRestore(
        current.record.keyReference,
        sourceIdentity,
        historicalJobIdentity,
        keyStatus.operationGeneration
      );
      sourcePath = this.#nextDatabasePath();
      this.module.FS.writeFile(
        sourcePath,
        verifiedSnapshot.encryptedDatabaseBytes
      );
      sourceSessionTemporary = await this.#openRecord(
        sourceIdentity,
        sourceKeyReference,
        sourcePath,
        'existing',
        true,
        false,
        true,
        verifiedSnapshot.metadata
      );
      const sourceTemporary = sessionRecords.get(sourceSessionTemporary);
      if (current.record.operationGeneration !== sourceOperation ||
          current.record.state !== 'open' ||
          this.poisoned) {
        throw adapterError(
          'ERR_STALE_OPERATION',
          'HistoricalRestore became stale before target creation.'
        );
      }

      const sourceIdentityPointer = this.module._malloc(16);
      if (!sourceIdentityPointer) {
        throw adapterError(
          'ERR_HISTORICAL_ALLOC',
          'The historical source identity buffer could not be allocated.'
        );
      }
      this.module.HEAPU8.set(
        verifiedSnapshot.metadata.databaseIdentity,
        sourceIdentityPointer
      );
      const markResult = this.module._phase0443_4_mark_historical_source(
        sourceTemporary.record.handle,
        sourceIdentityPointer,
        16,
        BigInt(verifiedSnapshot.metadata.dataRevision)
      );
      this.module.HEAPU8.fill(
        0,
        sourceIdentityPointer,
        sourceIdentityPointer + 16
      );
      this.module._free(sourceIdentityPointer);
      if (markResult !== 0) {
        throw adapterError(
          'ERR_HISTORICAL_SOURCE',
          `Historical source could not be bound to the C job with SQLite result ${markResult}.`
        );
      }

      targetSession = await this.createDatabase();
      const targetTemporary = sessionRecords.get(targetSession);
      targetIdentityPointer = this.module._malloc(16);
      if (!targetIdentityPointer) {
        throw adapterError(
          'ERR_HISTORICAL_ALLOC',
          'The target identity buffer could not be allocated.'
        );
      }
      this.module.HEAPU8.set(
        targetTemporary.record.databaseIdentity,
        targetIdentityPointer
      );
      const prepareResult =
        this.module._phase0443_4_prepare_historical_target(
          targetTemporary.record.handle
        );
      if (prepareResult !== 0) {
        throw adapterError(
          'ERR_HISTORICAL_TARGET',
          `Historical target could not be prepared with SQLite result ${prepareResult}.`
        );
      }
      const copyResult = this.module._phase0443_4_copy_database(
        sourceTemporary.record.handle,
        targetTemporary.record.handle,
        targetIdentityPointer,
        16
      );
      if (copyResult !== 0) {
        throw adapterError(
          'ERR_HISTORICAL_COPY',
          `Historical database copy failed with SQLite result ${copyResult}.`
        );
      }
      targetTemporary.record.confirmedRevision = 1;
      targetTemporary.record.comparisonAvailable = true;
      targetTemporary.record.snapshotGeneration = 0;
      clearLastSnapshot(targetTemporary.record);

      await sourceSessionTemporary.close();
      await sourceSessionTemporary.deleteTemporaryFile();
      sourceSessionTemporary = null;
      verifiedSnapshot.destroy();
      verifiedSnapshot = null;
      this.module.HEAPU8.fill(
        0,
        targetIdentityPointer,
        targetIdentityPointer + 16
      );
      this.module._free(targetIdentityPointer);
      targetIdentityPointer = 0;
      return targetSession;
    } catch (error) {
      if (sourceSessionTemporary) {
        try {
          await sourceSessionTemporary.release();
        } catch (cleanupError) {
          if (!this.poisoned) this.keyManager.failClosed(
            sourceKeyReference,
            cleanupError
          );
        }
      }
      if (targetSession) {
        try {
          await targetSession.release();
        } catch (cleanupError) {
          this.poisoned || this.keyManager.failClosed(
            sessionRecords.get(targetSession)?.record.keyReference,
            cleanupError
          );
        }
      }
      throw error;
    } finally {
      if (targetIdentityPointer) {
        this.module.HEAPU8.fill(
          0,
          targetIdentityPointer,
          targetIdentityPointer + 16
        );
        this.module._free(targetIdentityPointer);
      }
      verifiedSnapshot?.destroy();
    }
  }

  openExisting(path, sourceKey) {
    this.#assertUsable();
    if (typeof path !== 'string' || path.length === 0) {
      throw adapterError('ERR_DATABASE_PATH', 'An existing database path is required.');
    }
    if (!this.module.FS.analyzePath(path).exists) {
      throw adapterError('ERR_DATABASE_MISSING', 'The existing encrypted database does not exist.');
    }
    const identity = Object.freeze({});
    const keyReference = this.keyManager.adopt(identity, sourceKey);
    return this.#openRecord(identity, keyReference, path, 'existing', false, true);
  }

  async createPasswordSession({ password, namespace, storageLock }) {
    if (!storageLock) throw adapterError('ERR_STORAGE_LOCK_REQUIRED', 'A storage session lock is required.');
    return withStorageMutationLock(namespace, storageLock, async () => {
      this.#assertUsable();
      const path = this.#nextDatabasePath();
      const owner = Object.freeze({});
      const databaseIdentity = createSnapshotDatabaseIdentity();
      const keyIdentity = createSnapshotDatabaseIdentity();
      const { envelope, keyReference } = await createKeyEnvelope({
        password, databaseIdentity, keyIdentity, keyManager: this.keyManager, owner
      });
      const session = await this.#openRecord(
        owner, keyReference, path, 'create', true, true, false, null, databaseIdentity
      );
      return { session, envelope, databaseIdentity, keyIdentity };
    });
  }

  authenticateStorageCommit(session, bytes) {
    const source = sessionRecords.get(session);
    if (!source || source.adapter !== this || source.record.state !== 'open') {
      throw adapterError('ERR_DATABASE_STATE', 'An open session is required for commit authentication.');
    }
    return this.keyManager.authenticateStorageCommit(source.record.keyReference, bytes);
  }

  authenticateBackupPackage(session, bytes) {
    const source = sessionRecords.get(session);
    if (!source || source.adapter !== this || source.record.state !== 'open') {
      throw adapterError('ERR_DATABASE_STATE', 'An open session is required for backup authentication.');
    }
    return this.keyManager.authenticateBackupPackage(source.record.keyReference, bytes);
  }

  async verifyPersistentBackupState(session, snapshotBytes, commit) {
    const source = sessionRecords.get(session);
    if (!source || source.adapter !== this || source.record.state !== 'open') {
      throw adapterError('ERR_DATABASE_STATE', 'An open session is required to verify backup state.');
    }
    let verified;
    let encoded;
    let tag;
    try {
      verified = await this.#snapshotAuthenticator.verify(
        source.record.keyReference,
        snapshotBytes,
        { allowPhase5: true }
      );
      if (verified.metadata.snapshotProfile !== 'phase5' ||
          !equalBytes(verified.metadata.databaseIdentity, source.record.databaseIdentity) ||
          verified.metadata.snapshotGeneration !== source.record.snapshotGeneration ||
          verified.metadata.dataRevision !== source.record.confirmedRevision) {
        throw adapterError('ERR_BACKUP_STATE', 'Persistent snapshot does not match the active database session.');
      }
      encoded = await encodeCommitAuthentication(commitAuthenticationFields(commit), snapshotBytes);
      tag = copySnapshotBytes(commit?.authenticationTag, 32, 32);
      if (!await this.keyManager.verifyStorageCommit(source.record.keyReference, encoded, tag)) {
        throw adapterError('ERR_COMMIT_AUTH', 'Persistent commit authentication failed during backup.');
      }
      return true;
    } finally {
      verified?.destroy();
      encoded?.fill(0);
      tag?.fill(0);
    }
  }

  async matchesSessionKey(session, candidateReference, challenge) {
    const source = sessionRecords.get(session);
    if (!source || source.adapter !== this || source.record.state !== 'open') {
      throw adapterError('ERR_DATABASE_STATE', 'An open session is required for key comparison.');
    }
    let activeTag;
    let candidateTag;
    try {
      activeTag = await this.keyManager.authenticateStorageCommit(source.record.keyReference, challenge);
      candidateTag = await this.keyManager.authenticateStorageCommit(candidateReference, challenge);
      let difference = activeTag.length ^ candidateTag.length;
      const length = Math.max(activeTag.length, candidateTag.length);
      for (let index = 0; index < length; index++) {
        difference |= (activeTag[index] || 0) ^ (candidateTag[index] || 0);
      }
      return difference === 0;
    } finally {
      activeTag?.fill(0);
      candidateTag?.fill(0);
    }
  }

  rewrapSessionKeyEnvelope(session, options) {
    const source = sessionRecords.get(session);
    if (!source || source.adapter !== this || source.record.state !== 'open') {
      throw adapterError('ERR_DATABASE_STATE', 'An open session is required to change its password.');
    }
    return rewrapKeyEnvelope({
      ...options,
      keyManager: this.keyManager,
      keyReference: source.record.keyReference
    });
  }

  assertSessionCanLock(session, expectedDataRevision) {
    const source = sessionRecords.get(session);
    if (!source || source.adapter !== this || source.record.state !== 'open') {
      throw adapterError('ERR_DATABASE_STATE', 'An open session is required to lock the database.');
    }
    const state = this.#snapshotState(source.record, source.record.database);
    if (state.autocommit !== 1 || state.transactionState !== 0 || state.statementCount !== 0) {
      throw adapterError('ERR_UNCOMMITTED_CHANGES', 'The database has an open transaction or statement.');
    }
    const metadata = this.#readInternalMetadata(source.record, 'Session lock revision read');
    try {
      if (!equalBytes(metadata.databaseIdentity, source.record.databaseIdentity) ||
          metadata.dataRevision !== expectedDataRevision) {
        throw adapterError('ERR_UNCOMMITTED_CHANGES', 'The database has changes that are not persistently committed.');
      }
    } finally {
      metadata.databaseIdentity.fill(0);
    }
    return true;
  }

  getSessionState(session, expectedDataRevision) {
    const source = sessionRecords.get(session);
    if (!source || source.adapter !== this || source.record.state !== 'open') {
      throw adapterError('ERR_DATABASE_STATE', 'An open session is required to read its state.');
    }
    const state = this.#snapshotState(source.record, source.record.database);
    const metadata = this.#readInternalMetadata(source.record, 'Session state read');
    try {
      const transactionOpen = state.autocommit !== 1 || state.transactionState !== 0;
      const hasUncommittedChanges = transactionOpen || state.statementCount !== 0 ||
        !equalBytes(metadata.databaseIdentity, source.record.databaseIdentity) ||
        metadata.dataRevision !== expectedDataRevision;
      return {
        open: true,
        transactionOpen,
        openStatements: state.statementCount,
        hasUncommittedChanges,
        dataRevision: metadata.dataRevision
      };
    } finally {
      metadata.databaseIdentity.fill(0);
    }
  }

  async openBootstrapSession({ namespace, storageLock, keyReference, snapshotBytes, commit }) {
    if (!storageLock) throw adapterError('ERR_STORAGE_LOCK_REQUIRED', 'A storage session lock is required.');
    const snapshotCopy = copySnapshotBytes(snapshotBytes);
    let tagCopy;
    try {
      tagCopy = copySnapshotBytes(commit?.authenticationTag, 32, 32);
    } catch (error) {
      snapshotCopy.fill(0);
      throw error;
    }
    const commitCopy = { ...commit, authenticationTag: tagCopy };
    try {
      return await withStorageMutationLock(namespace, storageLock, async () => {
        this.#assertUsable();
        let verified;
        let fingerprint;
        let path;
        let fileWritten = false;
        let openAttempted = false;
        try {
          if (commitCopy.state !== 'Commit_Confirmed') {
            throw adapterError('ERR_COMMIT_AUTH', 'A confirmed authenticated commit is required for bootstrap.');
          }
          const encoded = await encodeCommitAuthentication(commitAuthenticationFields(commitCopy), snapshotCopy);
          try {
            if (!await this.keyManager.verifyStorageCommit(keyReference, encoded, commitCopy.authenticationTag)) {
              throw adapterError('ERR_COMMIT_AUTH', 'Persistent commit authentication failed.');
            }
          } finally {
            encoded.fill(0);
          }
          verified = await this.#snapshotAuthenticator.verify(keyReference, snapshotCopy, { allowPhase5: true });
          if (verified.metadata.snapshotProfile !== 'phase5') {
            throw adapterError('ERR_SNAPSHOT_PROFILE', 'Bootstrap requires a database-bound snapshot.');
          }
          if (commitCopy.snapshotGeneration !== verified.metadata.snapshotGeneration ||
              commitCopy.dataRevision !== verified.metadata.dataRevision) {
            throw adapterError('ERR_COMMIT_AUTH', 'Commit metadata does not match the authenticated snapshot.');
          }
          fingerprint = await fingerprintDatabaseBytes(verified.encryptedDatabaseBytes);
          path = this.#nextDatabasePath();
          fileWritten = true;
          this.module.FS.writeFile(path, verified.encryptedDatabaseBytes);
          openAttempted = true;
          const session = await this.#openRecord(
            keyReference.identity, keyReference, path, 'existing', true, true, true, verified.metadata
          );
          const record = sessionRecords.get(session).record;
          record.snapshotGeneration = verified.metadata.snapshotGeneration;
          record.confirmedRevision = verified.metadata.dataRevision;
          record.comparisonAvailable = true;
          record.lastSnapshot = {
            snapshotGeneration: verified.metadata.snapshotGeneration,
            dataRevision: verified.metadata.dataRevision,
            databaseFingerprint: fingerprint
          };
          fingerprint = null;
          return session;
        } catch (error) {
          if (fileWritten && !openAttempted && !this.poisoned) this.#removeFile(path);
          throw error;
        } finally {
          fingerprint?.fill(0);
          verified?.destroy();
        }
      });
    } finally {
      snapshotCopy.fill(0);
      tagCopy.fill(0);
    }
  }

  async createDatabase() {
    this.#assertUsable();
    const path = this.#nextDatabasePath();
    const identity = Object.freeze({});
    const keyReference = this.keyManager.create(identity);
    return this.#openRecord(identity, keyReference, path, 'create', true, true);
  }
}

export { KeyManager };
