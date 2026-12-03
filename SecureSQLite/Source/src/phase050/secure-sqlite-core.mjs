const JOB_RUNNING = 1;
const JOB_SUCCEEDED = 2;
const JOB_FAILED = 3;
const MAX_JOBS = 1024;
const MAX_SESSIONS = 64;
const MAX_PARAMETERS = 999;
const MAX_TEXT_LENGTH = 1048576;
const MAX_BUFFER_LENGTH = 75498124;
const KIND_TEXT = 3;
const KIND_BLOB = 4;
const KIND_NULL = 5;

class BridgeError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

function describeError(error) {
  const nested = Array.isArray(error?.errors) ? error.errors.find(candidate => typeof candidate?.code === 'string') : null;
  const code = typeof error?.code === 'string' ? error.code : nested?.code || 'ERR_BRIDGE_INTERNAL';
  const message = String(error?.message ?? error).slice(0, 512);
  return { code, message };
}

function requireString(value, name, maximum = MAX_TEXT_LENGTH) {
  if (typeof value !== 'string' || value.length > maximum) {
    throw new BridgeError('ERR_BRIDGE_PARAMETER', `${name} must be a string of at most ${maximum} UTF-16 code units.`);
  }
  return value;
}

// SpiderBasic memory objects are ArrayBuffers carrying typed views; the bridge always copies them.
export function copyFromSpiderBasicMemory(memory, name = 'Memory buffer') {
  if (!(memory instanceof ArrayBuffer) || memory.byteLength > MAX_BUFFER_LENGTH) {
    throw new BridgeError('ERR_BRIDGE_BUFFER', `${name} must be a SpiderBasic memory buffer of at most ${MAX_BUFFER_LENGTH} bytes.`);
  }
  return new Uint8Array(memory.slice(0));
}

export function createSpiderBasicMemory(bytes) {
  if (!(bytes instanceof Uint8Array)) {
    throw new BridgeError('ERR_BRIDGE_BUFFER', 'A byte array is required.');
  }
  const memory = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(memory).set(bytes);
  memory.view8 = new Int8Array(memory);
  memory.viewu8 = new Uint8Array(memory);
  memory.view = new DataView(memory);
  return memory;
}

function toHex(bytes) {
  return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
}

function backupInfo(result) {
  return {
    databaseIdentity: toHex(result.databaseIdentity),
    snapshotGeneration: result.snapshotGeneration,
    dataRevision: result.dataRevision,
    managementRevision: result.managementRevision
  };
}

export function createSecureSQLiteCore({
  initializeModule,
  persistence,
  crypto: cryptoProvider = globalThis.crypto,
  testMode = false
}) {
  let status = 0;
  let sqlModule;
  let lastError = '';
  let lastErrorCode = 0;
  let lastErrorName = '';
  let nextJob = 1;
  let nextSession = 1;
  const jobs = new Map();
  const sessions = new Map();
  let completionObserver = null;
  let initializationObserver = null;

  function notifyCompletion(id, record) {
    if (typeof completionObserver !== 'function') return;
    try {
      completionObserver(id, record.operation, record.status, record.code, record.message);
    } catch (error) {
      // Event dispatch must not change the job's terminal state.
    }
  }

  function fail(error) {
    const description = describeError(error);
    lastError = description.message;
    lastErrorName = description.code;
    lastErrorCode = 1;
  }

  function guarded(operation, failure) {
    lastError = '';
    lastErrorName = '';
    lastErrorCode = 0;
    try {
      return operation();
    } catch (error) {
      fail(error);
      return failure;
    }
  }

  function requireReady() {
    if (status !== 2 || !sqlModule) {
      throw new BridgeError('ERR_NOT_INITIALIZED', 'SecureSQLite is not initialized.');
    }
  }

  function requireIdle() {
    for (const job of jobs.values()) {
      if (job.status === JOB_RUNNING) {
        throw new BridgeError('ERR_OPERATION_IN_PROGRESS', 'A SQLite operation is already running.');
      }
    }
  }

  // Store every operation as a job so acceptance is never confused with completion.
  function startJob(work, operation = 'unknown') {
    if (jobs.size >= MAX_JOBS) {
      throw new BridgeError('ERR_BRIDGE_LIMIT', 'Too many unfinished jobs; call FinishJob() for completed jobs.');
    }
    if (!Number.isSafeInteger(nextJob)) {
      throw new BridgeError('ERR_BRIDGE_LIMIT', 'The job identity space is exhausted.');
    }
    const id = nextJob++;
    const record = { status: JOB_RUNNING, value: null, rows: null, columns: [], code: '', message: '', operation };
    jobs.set(id, record);
    Promise.resolve().then(() => work(record)).then(value => {
      record.value = value ?? null;
      record.status = JOB_SUCCEEDED;
      notifyCompletion(id, record);
    }, error => {
      const description = describeError(error);
      record.code = description.code;
      record.message = description.message;
      record.status = JOB_FAILED;
      notifyCompletion(id, record);
    });
    return id;
  }

  // Expose result data only after the job has reached its successful terminal state.
  function succeededJob(id) {
    const found = jobs.get(id);
    if (!found) throw new BridgeError('ERR_BRIDGE_HANDLE', 'The job does not exist.');
    if (found.status !== JOB_SUCCEEDED) {
      throw new BridgeError('ERR_BRIDGE_JOB_STATE', 'The job has not succeeded.');
    }
    return found;
  }

  function sessionRecord(handle) {
    const record = sessions.get(handle);
    if (!record) throw new BridgeError('ERR_BRIDGE_HANDLE', 'The session does not exist.');
    return record;
  }

  // Assign a bounded public handle while keeping the session object private to the bridge.
  function registerSession(session) {
    if (sessions.size >= MAX_SESSIONS) {
      throw new BridgeError('ERR_BRIDGE_LIMIT', 'Too many open sessions.');
    }
    if (!Number.isSafeInteger(nextSession)) {
      throw new BridgeError('ERR_BRIDGE_LIMIT', 'The session identity space is exhausted.');
    }
    const handle = nextSession++;
    sessions.set(handle, { session, parameters: new Map(), operationCount: 0 });
    return handle;
  }

  // Consume the next statement's bindings and reject gaps before passing values to SQLite.
  function takeParameters(record) {
    const entries = record.parameters;
    record.parameters = new Map();
    const values = [];
    for (let index = 1; index <= entries.size; index++) {
      if (!entries.has(index)) {
        wipeParameters(entries.values());
        throw new BridgeError('ERR_BRIDGE_PARAMETER', `SQL parameter ${index} was not bound.`);
      }
      values.push(entries.get(index));
    }
    return values;
  }

  // Clear copied BLOB bytes once the statement no longer needs them.
  function wipeParameters(values) {
    for (const value of values) if (value instanceof Uint8Array) value.fill(0);
  }

  // Serialize session work through the session facade and account for in-flight operations.
  function sessionJob(handle, operation, operationName = 'unknown') {
    requireReady();
    requireIdle();
    const record = sessionRecord(handle);
    record.operationCount++;
    try {
      return startJob(async job => {
        try {
          return await operation(record, job);
        } finally {
          record.operationCount--;
        }
      }, operationName);
    } catch (error) {
      record.operationCount--;
      throw error;
    }
  }

  function takeSessionParameters(record) {
    return takeParameters(record);
  }

  // Resolve only bounded row/column coordinates from a successful query job.
  function cell(id, row, column) {
    const found = succeededJob(id);
    if (!found.rows || !Number.isSafeInteger(row) || !Number.isSafeInteger(column) ||
        row < 0 || row >= found.rows.length || column < 0 || column >= found.columns.length) {
      throw new BridgeError('ERR_BRIDGE_RESULT', 'The row or column is outside the query result.');
    }
    return found.rows[row][found.columns[column]];
  }

  function password(value, name = 'Password') {
    return requireString(value, name, 1024);
  }

  const core = {
    isBusy() {
      for (const job of jobs.values()) {
        if (job.status === JOB_RUNNING) return 1;
      }
      return 0;
    },
    setCompletionObserver(observer) {
      completionObserver = typeof observer === 'function' ? observer : null;
      return 1;
    },
    setInitializationObserver(observer) {
      initializationObserver = typeof observer === 'function' ? observer : null;
      return 1;
    },
    // Start module loading once; the returned value indicates acceptance, not readiness.
    startInitialize() {
      lastError = '';
      lastErrorName = '';
      lastErrorCode = 0;
      if (status !== 0) {
        lastError = 'Initialization was already started.';
        lastErrorName = 'ERR_INITIALIZATION';
        lastErrorCode = 2;
        return 0;
      }
      status = 1;
      Promise.resolve().then(initializeModule).then(module => {
        sqlModule = module;
        status = 2;
        if (typeof initializationObserver === 'function') initializationObserver(2, '', '');
      }, error => {
        fail(error);
        lastErrorCode = 2;
        status = 3;
        if (typeof initializationObserver === 'function') initializationObserver(3, lastErrorName, lastError);
      });
      return 1;
    },
    initializeStatus() { return status; },
    isReady() { return status === 2 ? 1 : 0; },
    error() { return lastError; },
    errorName() { return lastErrorName; },
    errorCode() { return lastErrorCode; },
    startCreate(databaseName, secret) {
      return guarded(() => {
        requireReady();
        requireIdle();
        requireString(databaseName, 'Database name', 256);
        password(secret);
        return startJob(async () => ({
          session: registerSession(await persistence.createPersistentDataset({
            module: sqlModule, databaseName, password: secret
          }))
        }), 'create');
      }, 0);
    },
    startOpen(databaseName, secret) {
      return guarded(() => {
        requireReady();
        requireIdle();
        requireString(databaseName, 'Database name', 256);
        password(secret);
        return startJob(async () => ({
          session: registerSession(await persistence.openPersistentDataset({
            module: sqlModule, databaseName, password: secret
          }))
        }), 'open');
      }, 0);
    },
    startInspect(databaseName) {
      return guarded(() => {
        requireReady();
        requireIdle();
        requireString(databaseName, 'Database name', 256);
        if (databaseName.length === 0) {
          throw new BridgeError('ERR_BRIDGE_PARAMETER', 'Database name must not be empty.');
        }
        return startJob(async () => ({
          info: { state: await persistence.inspectPersistentDataset({ databaseName }) }
        }), 'inspect');
      }, 0);
    },
    jobStatus(id) { return jobs.get(id)?.status ?? 0; },
    jobError(id) {
      return guarded(() => {
        const found = jobs.get(id);
        if (!found) throw new BridgeError('ERR_BRIDGE_HANDLE', 'The job does not exist.');
        return found.message;
      }, '');
    },
    jobErrorName(id) {
      return guarded(() => {
        const found = jobs.get(id);
        if (!found) throw new BridgeError('ERR_BRIDGE_HANDLE', 'The job does not exist.');
        return found.code;
      }, '');
    },
    jobSession(id) { return guarded(() => succeededJob(id).value?.session ?? 0, 0); },
    jobInfo(id) { return guarded(() => JSON.stringify(succeededJob(id).value?.info ?? {}), ''); },
    // Release only settled jobs and zero their job-owned byte results before removal.
    finishJob(id) {
      const found = jobs.get(id);
      if (!found) {
        fail(new BridgeError('ERR_BRIDGE_HANDLE', 'The job does not exist.'));
        return 0;
      }
      if (found.status === JOB_RUNNING) {
        fail(new BridgeError('ERR_BRIDGE_JOB_STATE', 'A running job cannot be released.'));
        return 0;
      }
      if (found.value?.bytes instanceof Uint8Array) found.value.bytes.fill(0);
      for (const row of found.rows ?? []) {
        for (const value of Object.values(row)) if (value instanceof Uint8Array) value.fill(0);
      }
      jobs.delete(id);
      return 1;
    },
    // Copy or validate a typed parameter and replace any prior binding at that index.
    bind(handle, index, kind, value) {
      return guarded(() => {
        const record = sessionRecord(handle);
        if (!Number.isSafeInteger(index) || index < 1 || index > MAX_PARAMETERS) {
          throw new BridgeError('ERR_BRIDGE_PARAMETER', 'The parameter index is outside the supported range.');
        }
        let stored;
        if (kind === 'null') {
          stored = null;
        } else if (kind === 'text') {
          stored = requireString(value, 'Text parameter');
        } else if (kind === 'integer') {
          if (!Number.isSafeInteger(value)) {
            throw new BridgeError('ERR_BRIDGE_PARAMETER', 'Integer parameters must be exact JavaScript safe integers.');
          }
          stored = value;
        } else if (kind === 'double') {
          if (typeof value !== 'number' || !Number.isFinite(value)) {
            throw new BridgeError('ERR_BRIDGE_PARAMETER', 'Floating-point parameters must be finite.');
          }
          stored = value;
        } else if (kind === 'blob') {
          stored = copyFromSpiderBasicMemory(value, 'BLOB parameter');
        } else {
          throw new BridgeError('ERR_BRIDGE_PARAMETER', 'The parameter type is unsupported.');
        }
        const previous = record.parameters.get(index);
        if (previous instanceof Uint8Array) previous.fill(0);
        record.parameters.set(index, stored);
        return 1;
      }, 0);
    },
    startUpdate(handle, sql) {
      return guarded(() => {
        requireString(sql, 'SQL');
        const record = sessionRecord(handle);
        let parameters;
        try {
          parameters = takeSessionParameters(record);
        } catch (error) {
          return sessionJob(handle, async () => { throw error; }, 'update');
        }
        try {
          return sessionJob(handle, async record => {
            try {
              await record.session.exec(sql, parameters);
            } finally {
              wipeParameters(parameters);
            }
          }, 'update');
        } catch (error) {
          wipeParameters(parameters);
          throw error;
        }
      }, 0);
    },
    startQuery(handle, sql) {
      return guarded(() => {
        requireString(sql, 'SQL');
        const record = sessionRecord(handle);
        let parameters;
        try {
          parameters = takeSessionParameters(record);
        } catch (error) {
          return sessionJob(handle, async () => { throw error; }, 'query');
        }
        try {
          return sessionJob(handle, async (record, job) => {
            try {
              const rows = await record.session.query(sql, parameters);
              job.rows = rows;
              job.columns = rows.length > 0 ? Object.keys(rows[0]) : [];
            } finally {
              wipeParameters(parameters);
            }
          }, 'query');
        } catch (error) {
          wipeParameters(parameters);
          throw error;
        }
      }, 0);
    },
    startGetState(handle) {
      return guarded(() => sessionJob(handle, async (record, job) => {
        const state = await record.session.getState();
        return {
          info: {
            ...state,
            pendingOperations: Math.max(0, record.operationCount - 1)
          }
        };
      }, 'state'), 0);
    },
    rowCount(id) { return guarded(() => succeededJob(id).rows?.length ?? 0, 0); },
    columnCount(id) { return guarded(() => succeededJob(id).columns.length, 0); },
    columnName(id, column) {
      return guarded(() => {
        const found = succeededJob(id);
        if (!Number.isSafeInteger(column) || column < 0 || column >= found.columns.length) {
          throw new BridgeError('ERR_BRIDGE_RESULT', 'The column is outside the query result.');
        }
        return found.columns[column];
      }, '');
    },
    cellKind(id, row, column) {
      return guarded(() => {
        const value = cell(id, row, column);
        if (value === null) return KIND_NULL;
        return value instanceof Uint8Array ? KIND_BLOB : KIND_TEXT;
      }, 0);
    },
    getString(id, row, column) {
      return guarded(() => {
        const value = cell(id, row, column);
        if (value === null) return '';
        if (value instanceof Uint8Array) {
          throw new BridgeError('ERR_BRIDGE_RESULT', 'A BLOB value cannot be read as text.');
        }
        return String(value);
      }, '');
    },
    getNumber(id, row, column, integer) {
      return guarded(() => {
        const value = cell(id, row, column);
        if (value === null) return 0;
        if (value instanceof Uint8Array) {
          throw new BridgeError('ERR_BRIDGE_RESULT', 'A BLOB value cannot be read as a number.');
        }
        const number = Number(value);
        if (!Number.isFinite(number) || (integer && !Number.isSafeInteger(number))) {
          throw new BridgeError('ERR_BRIDGE_RESULT', 'The value is not representable as the requested number type.');
        }
        return number;
      }, 0);
    },
    getBlob(id, row, column) {
      return guarded(() => {
        const value = cell(id, row, column);
        if (!(value instanceof Uint8Array)) {
          throw new BridgeError('ERR_BRIDGE_RESULT', 'The value is not a BLOB.');
        }
        return createSpiderBasicMemory(value);
      }, 0);
    },
    // Persist through the session's authenticated commit protocol using a stable operation ID.
    startCommit(handle, operationId) {
      return guarded(() => {
        requireString(operationId, 'Operation identity', 256);
        return sessionJob(handle, async record => {
          await record.session.commit(operationId);
        }, 'commit');
      }, 0);
    },
    // Resolve an uncertain commit without silently submitting it again.
    startResolveCommit(handle) {
      return guarded(() => sessionJob(handle, async record => ({
        info: { status: await record.session.resolveCommit() }
      }), 'resolve'), 0);
    },
    // Remove a session handle only after the persistent session confirms cryptographic closure.
    startLock(handle) {
      return guarded(() => sessionJob(handle, async record => {
        await record.session.lock();
        sessions.delete(handle);
      }, 'lock'), 0);
    },
    // Release only an unchanged session and preserve explicit errors for dirty or pending state.
    startRelease(handle) {
      return guarded(() => sessionJob(handle, async record => {
        const state = await record.session.getState();
        if (state.pendingCommit) {
          throw new BridgeError('ERR_COMMIT_PENDING', 'Resolve or explicitly retry the pending commit before releasing the session.');
        }
        if (state.transactionOpen || state.openStatements !== 0 || state.hasUncommittedChanges) {
          throw new BridgeError('ERR_UNCOMMITTED_CHANGES', 'The session has uncommitted changes and cannot be released.');
        }
        await record.session.release();
        sessions.delete(handle);
      }, 'release'), 0);
    },
    // Re-authenticate and update envelope protection without rotating the database key.
    startChangePassword(handle, currentPassword, newPassword) {
      return guarded(() => {
        password(currentPassword, 'Current password');
        password(newPassword, 'New password');
        return sessionJob(handle, async record => {
          await record.session.changePassword({ currentPassword, newPassword });
        }, 'password');
      }, 0);
    },
    // Export authenticated bytes for the last confirmed state; the job owns them until transfer.
    startExportBackup(handle, secret) {
      return guarded(() => {
        password(secret);
        return sessionJob(handle, async record => ({
          bytes: await record.session.exportBackup({ password: secret })
        }), 'backup-export');
      }, 0);
    },
    // Transfer a backup copy to caller-owned SpiderBasic memory and wipe the job's source bytes.
    takeBuffer(id) {
      return guarded(() => {
        const found = succeededJob(id);
        const bytes = found.value?.bytes;
        if (!(bytes instanceof Uint8Array)) {
          throw new BridgeError('ERR_BRIDGE_JOB_STATE', 'The job has no transferable buffer.');
        }
        const memory = createSpiderBasicMemory(bytes);
        bytes.fill(0);
        found.value = null;
        return memory;
      }, 0);
    },
    startValidateBackup(memory, secret) {
      return guarded(() => {
        requireReady();
        requireIdle();
        password(secret);
        const backupBytes = copyFromSpiderBasicMemory(memory, 'Backup buffer');
        return startJob(async () => {
          try {
            const result = await persistence.validatePersistentBackup({
              module: sqlModule, backupBytes, password: secret
            });
            return { info: { valid: result.valid === true, ...backupInfo(result) } };
          } finally {
            backupBytes.fill(0);
          }
        }, 'backup-validate');
      }, 0);
    },
    startImportBackup(databaseName, memory, secret) {
      return guarded(() => {
        requireReady();
        requireIdle();
        requireString(databaseName, 'Database name', 256);
        password(secret);
        const backupBytes = copyFromSpiderBasicMemory(memory, 'Backup buffer');
        return startJob(async () => {
          try {
            const result = await persistence.importPersistentBackup({
              module: sqlModule, databaseName, backupBytes, password: secret
            });
            return { info: { imported: result.imported === true, ...backupInfo(result) } };
          } finally {
            backupBytes.fill(0);
          }
        }, 'backup-import');
      }, 0);
    },
  };
  if (testMode) {
    core.diagnostics = Object.freeze({
      startDigest(memory) {
        return guarded(() => {
          const bytes = copyFromSpiderBasicMemory(memory);
          return startJob(async () => {
            try {
              const digest = await cryptoProvider.subtle.digest('SHA-256', bytes);
              return { info: { sha256: toHex(new Uint8Array(digest)), byteLength: bytes.byteLength } };
            } finally {
              bytes.fill(0);
            }
          });
        }, 0);
      },
      copyMemory(memory) {
        return guarded(() => createSpiderBasicMemory(copyFromSpiderBasicMemory(memory)), 0);
      },
      openSessionCount() { return sessions.size; },
      openJobCount() { return jobs.size; },
      sessionForTest(handle) { return sessionRecord(handle).session; }
    });
  }
  return core;
}
