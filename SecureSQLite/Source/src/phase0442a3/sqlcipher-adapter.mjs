import { Phase0442Database } from '../phase0442-snapshot.mjs';
import { KeyManager } from './key-manager.mjs';
import { SnapshotAuthenticator } from '../phase0442a4/snapshot-authenticator.mjs';
import {
  commitEvaluationSnapshotMetadata,
  nextEvaluationSnapshotMetadata,
  restoreEvaluationSnapshotMetadata
} from '../phase0442a4/snapshot-metadata.mjs';

const SQLITE_OK = 0;
const SQLITE_OPEN_FUNCTIONS = Object.freeze({
  create: '_phase0442a3_open_new',
  existing: '_phase0442a3_open_existing'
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

function assertRuntime(module) {
  const functions = [
    '_malloc', '_free', '_phase0442a3_open_new', '_phase0442a3_open_existing',
    '_phase0442a3_apply_raw_key', '_phase0442a3_install_authorizer',
    '_phase0442a3_transaction_state', '_phase0442a3_open_statement_count',
    '_phase0442a3_close', '_sqlite3_get_autocommit'
  ];
  for (const name of functions) {
    if (typeof module?.[name] !== 'function') {
      throw adapterError('ERR_WASM_EXPORT', `Required internal WASM export is missing: ${name}.`);
    }
  }
  for (const name of ['allocateUTF8', 'getValue', 'UTF8ToString']) {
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

export class Phase0442a3Adapter {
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
      record.adapter.keyManager.failClosed(record.keyReference, cause);
    }
  }

  #nextDatabasePath() {
    this.#assertUsable();
    while (true) {
      const path = `/phase0442a3-${this.#runtime.nextPath++}.db`;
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
      result = this.module._phase0442a3_install_authorizer(record.handle);
    } catch (error) {
      this.#poison(error);
      throw adapterError('ERR_WASM_POISONED', 'The WASM authorizer call threw; the instance is unusable.', error);
    }
    if (result !== SQLITE_OK) {
      throw adapterError('ERR_AUTHORIZER', `SQL authorizer installation failed with result ${result}.`);
    }
  }

  async #openRecord(
    identity,
    keyReference,
    path,
    mode,
    ownsFile,
    releaseKeyOnFailure = false,
    fileAlreadyCreated = false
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
      snapshotIdentity: null,
      snapshotGeneration: 0,
      dataRevision: 0,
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
      record.database = new Phase0442Database(this.module, opened.databasePointer);
      if (mode === 'create') record.fileCreated = true;
      const generation = record.operationGeneration;
      await this.#applyKeyReference(record);
      if (record.state !== 'opening' || record.operationGeneration !== generation || this.poisoned) {
        throw adapterError('ERR_STALE_OPERATION', 'Database opening became stale during key initialization.');
      }
      this.#installAuthorizer(record);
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
        record.database = new Phase0442Database(this.module, error.database.databasePointer);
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

  #snapshotState(record, db) {
    let autocommit;
    let transactionState;
    let statementCount;
    try {
      autocommit = this.module._sqlite3_get_autocommit(db.dbPtr);
      transactionState = this.module._phase0442a3_transaction_state(record.handle);
      statementCount = this.module._phase0442a3_open_statement_count(record.handle);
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
      result = this.module._phase0442a3_close(record.handle);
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
        if (isWasmTrap(error)) this.#poison(error);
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
      exec(sql, parameters = []) {
        return adapter.#enqueue(record, db => db.exec(sql, parameters));
      },
      query(sql, parameters = []) {
        return adapter.#enqueue(record, db => db.query(sql, parameters));
      },
      snapshot() {
        return adapter.#enqueue(record, async db => {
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
          adapter.#checkIntegrity(db);
          const finalState = adapter.#snapshotState(record, db);
          if (finalState.autocommit !== 1 ||
              finalState.transactionState !== 0 ||
              finalState.statementCount !== 0) {
            throw adapterError('ERR_SNAPSHOT_BUSY', 'Snapshot readiness changed while checking the database.');
          }
          for (const suffix of ['-journal', '-wal', '-shm']) {
            if (adapter.module.FS.analyzePath(record.path + suffix).exists) {
              throw adapterError('ERR_SNAPSHOT_AUXILIARY', `Snapshot refused while an auxiliary database file exists: ${suffix}`);
            }
          }
          const bytes = adapter.module.FS.readFile(record.path);
          if (bytes.byteLength < 16 || databaseHeader.every((byte, index) => bytes[index] === byte)) {
            bytes.fill(0);
            throw adapterError('ERR_SNAPSHOT_FORMAT', 'Snapshot is empty or has a plaintext SQLite header.');
          }
          let metadata;
          try {
            metadata = nextEvaluationSnapshotMetadata(record);
            const operationGeneration = record.operationGeneration;
            const pendingSnapshot = adapter.#snapshotAuthenticator.create(
              record.keyReference,
              metadata,
              bytes
            );
            bytes.fill(0);
            const authenticated = await pendingSnapshot;
            if (record.state !== 'open' ||
                record.operationGeneration !== operationGeneration ||
                adapter.poisoned) {
              authenticated.bytes.fill(0);
              throw adapterError('ERR_STALE_OPERATION', 'Snapshot creation became stale during authentication.');
            }
            commitEvaluationSnapshotMetadata(record, metadata);
            return authenticated.bytes;
          } finally {
            bytes.fill(0);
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
          record.database = new Phase0442Database(adapter.module, opened.databasePointer);
          await adapter.#applyKeyReference(record);
          if (record.state !== 'opening' || record.operationGeneration !== generation || adapter.poisoned) {
            throw adapterError('ERR_STALE_OPERATION', 'Database reopen became stale during key initialization.');
          }
          adapter.#installAuthorizer(record);
          adapter.#verifyDatabase(record, true);
          if (record.state !== 'opening' || record.operationGeneration !== generation || adapter.poisoned) {
            throw adapterError('ERR_STALE_OPERATION', 'Database reopen became stale during verification.');
          }
          record.state = 'open';
          return true;
        } catch (error) {
          if (error.database) {
            record.handle = error.database.handle;
            record.database = new Phase0442Database(adapter.module, error.database.databasePointer);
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

  async #restoreSnapshot(sourceSession, snapshotBytes) {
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

    const transferGeneration = ++source.record.operationGeneration;
    source.record.state = 'transferring';
    const identity = Object.freeze({});
    let path;
    let fileWritten = false;
    let openAttempted = false;
    let restoredSession;
    let verifiedSnapshot;
    try {
      verifiedSnapshot = await this.#snapshotAuthenticator.verify(
        source.record.keyReference,
        snapshotBytes
      );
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
        true
      );

      if (source.record.state !== 'transferring' ||
          source.record.operationGeneration !== transferGeneration ||
          source.adapter.poisoned || this.poisoned) {
        throw adapterError('ERR_STALE_OPERATION', 'Snapshot restore became stale before key ownership transfer.');
      }

      const restored = sessionRecords.get(restoredSession);
      restoreEvaluationSnapshotMetadata(restored.record, verifiedSnapshot.metadata);
      const transferredReference = this.keyManager.transfer(source.record.keyReference, identity);
      restored.record.keyReference = transferredReference;
      source.record.state = 'transferred';
      source.record.operationGeneration++;
      source.adapter.#runtime.records.delete(source.record);
      return restoredSession;
    } catch (error) {
      if (restoredSession) {
        const restored = sessionRecords.get(restoredSession);
        try {
          if (restored.record.state === 'open') await restoredSession.close();
          if (restored.record.state === 'closed') await restoredSession.deleteTemporaryFile();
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
      verifiedSnapshot?.destroy();
    }
  }

  restoreSnapshot(sourceSession, snapshotBytes) {
    this.#assertUsable();
    return this.#restoreSnapshot(sourceSession, snapshotBytes);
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

  async createDatabase() {
    this.#assertUsable();
    const path = this.#nextDatabasePath();
    const identity = Object.freeze({});
    const keyReference = this.keyManager.create(identity);
    return this.#openRecord(identity, keyReference, path, 'create', true, true);
  }
}

export { KeyManager };
