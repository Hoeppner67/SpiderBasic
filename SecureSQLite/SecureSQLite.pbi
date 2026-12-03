; SecureSQLite 1.0.0
; SecureSQLite command reference
; Initialization
; SQLite::Initialize() - Starts runtime initialization.
; SQLite::IsReady() - Reports whether the runtime is ready.
; SQLite::InitializeStatus() - Returns the initialization state.
; SQLite::Error() - Returns the latest immediate error message.
; SQLite::ErrorName() - Returns the latest immediate error name.
; SQLite::ErrorCode() - Returns the latest immediate error code.
; Browser Compatibility
; SQLite::IsSupported() - Checks required browser features without initialization.
; SQLite::MissingFeatures() - Lists unavailable required browser features.
; Database Management
; SQLite::Create(DatabaseName.s, Password.s) - Creates and opens a protected database.
; SQLite::Open(DatabaseName.s, Password.s) - Opens an existing protected database.
; Database Inspection
; SQLite::Inspect(DatabaseName.s) - Checks storage structure without a password.
; Session Management
; SQLite::State(Session.i) - Reads the current session state.
; SQLite::Lock(Session.i) - Locks an eligible session after its changes have been committed.
; SQLite::Release(Session.i) - Closes an unchanged session without a commit.
; Job Management
; SQLite::JobStatus(Job.i) - Returns the state of an asynchronous job.
; SQLite::JobError(Job.i) - Returns the error message for a failed job.
; SQLite::JobErrorName(Job.i) - Returns the error name for a failed job.
; SQLite::JobSession(Job.i) - Returns the session created by a successful job.
; SQLite::JobInfo(Job.i) - Returns operation-specific JSON information.
; SQLite::FinishJob(Job.i) - Releases a completed job and its result buffers.
; SQLite::BindASync(*Callback, AsyncEvent.i = #Async_All) - Registers an async event procedure.
; SQLite::UnBindAsync(*Callback, AsyncEvent.i = #Async_All) - Removes an async event procedure.
; SQLite::IsBusy() - Reports whether an async operation is running.
; SQLite::AsyncType() - Returns the current async event type.
; SQLite::AsyncJob() - Returns the current async event job handle.
; SQLite::AsyncResult() - Returns the current async event result text.
; SQL Statements
; SQLite::Update(Session.i, SQL.s) - Executes one SQL statement without a row result.
; SQLite::Query(Session.i, SQL.s) - Executes one SQL query and captures its rows.
; Parameter Binding
; SQLite::BindString(Session.i, Index.i, Value.s) - Binds a text parameter.
; SQLite::BindLong(Session.i, Index.i, Value.i) - Binds an exact safe integer parameter.
; SQLite::BindDouble(Session.i, Index.i, Value.d) - Binds a floating-point parameter.
; SQLite::BindNull(Session.i, Index.i) - Binds a NULL parameter.
; SQLite::BindBlob(Session.i, Index.i, *Buffer) - Copies and binds a BLOB parameter.
; Query Results
; SQLite::Rows(Job.i) - Returns the number of query rows.
; SQLite::Columns(Job.i) - Returns the number of query columns.
; SQLite::ColumnName(Job.i, Column.i) - Returns a query column name.
; SQLite::ColumnType(Job.i, Row.i, Column.i) - Returns a cell type constant.
; SQLite::GetString(Job.i, Row.i, Column.i) - Returns a cell as text.
; SQLite::GetLong(Job.i, Row.i, Column.i) - Returns an exactly representable integer.
; SQLite::GetDouble(Job.i, Row.i, Column.i) - Returns a cell as a floating-point value.
; SQLite::GetBlob(Job.i, Row.i, Column.i) - Returns a copied BLOB memory buffer.
; Persistent Storage
; SQLite::Commit(Session.i, OperationId.s) - Authenticates and persists the current snapshot.
; Commit Resolution
; SQLite::ResolveCommit(Session.i) - Resolves an ambiguous persistent commit.
; Password Management
; SQLite::ChangePassword(Session.i, CurrentPassword.s, NewPassword.s) - Re-wraps the database key.
; Backup and Restore
; SQLite::ExportBackup(Session.i, Password.s) - Creates an authenticated backup package.
; SQLite::TakeBuffer(Job.i) - Transfers a completed backup buffer to the caller.
; SQLite::ValidateBackup(*Buffer, Password.s) - Authenticates a backup without importing it.
; SQLite::ImportBackup(DatabaseName.s, *Buffer, Password.s) - Imports into an empty namespace.

DeclareModule SQLite
  ; Initialization states
  ; No runtime initialization has been requested.
  #Init_NotStarted = 0
  ; The JavaScript bridge or runtime is loading or initializing.
  #Init_Initializing = 1
  ; Runtime initialization completed successfully.
  #Init_Ready = 2
  ; Runtime initialization failed.
  #Init_Failed = 3
  ; Asynchronous job states
  ; The job ID is unknown or has already been released.
  #Job_Unknown = 0
  ; The asynchronous operation is still running.
  #Job_Running = 1
  ; The asynchronous operation completed successfully.
  #Job_Succeeded = 2
  ; The asynchronous operation failed; read its job error.
  #Job_Failed = 3
  ; SQLite query cell types
  ; The query cell contains text, including numeric values exposed as text.
  #Type_Text = 3
  ; The query cell contains a BLOB.
  #Type_Blob = 4
  ; The query cell contains SQL NULL.
  #Type_Null = 5
  ; Registers or removes a procedure for all SQLite async event types.
  #Async_All = 1001
  ; Runtime initialization completed.
  #Async_Initialized = 1002
  ; Database creation and opening completed.
  #Async_Created = 1003
  ; Database authentication and opening completed.
  #Async_Opened = 1004
  ; Database structural inspection completed.
  #Async_Inspected = 1005
  ; Session and persistence state read completed.
  #Async_StateRead = 1006
  ; A SQL query completed.
  #Async_QueryCompleted = 1007
  ; A SQL update completed.
  #Async_UpdateCompleted = 1008
  ; Authenticated persistent storage was confirmed.
  #Async_Committed = 1009
  ; An uncertain commit was resolved.
  #Async_CommitResolved = 1010
  ; A commit outcome remains uncertain.
  #Async_CommitUnknown = 1011
  ; Cryptographic session closure was confirmed.
  #Async_Locked = 1012
  ; An unchanged session was released.
  #Async_Released = 1013
  ; Password re-authentication and key re-wrapping completed.
  #Async_PasswordChanged = 1014
  ; Authenticated backup export completed.
  #Async_BackupExported = 1015
  ; Backup authentication completed.
  #Async_BackupValidated = 1016
  ; Backup import completed.
  #Async_BackupImported = 1017
  ; A confirmed async operation failed.
  #Async_Error = 1018
  Declare.i Initialize()
  Declare.i IsSupported()
  Declare.s MissingFeatures()
  Declare.i IsReady()
  Declare.i InitializeStatus()
  Declare.s Error()
  Declare.s ErrorName()
  Declare.i ErrorCode()
  Declare.i Create(DatabaseName.s, Password.s)
  Declare.i Open(DatabaseName.s, Password.s)
  Declare.i Inspect(DatabaseName.s)
  Declare.i JobStatus(Job.i)
  Declare.s JobError(Job.i)
  Declare.s JobErrorName(Job.i)
  Declare.i JobSession(Job.i)
  Declare.s JobInfo(Job.i)
  Declare.i State(Session.i)
  Declare.i FinishJob(Job.i)
  Declare.i BindString(Session.i, Index.i, Value.s)
  Declare.i BindLong(Session.i, Index.i, Value.i)
  Declare.i BindDouble(Session.i, Index.i, Value.d)
  Declare.i BindNull(Session.i, Index.i)
  Declare.i BindBlob(Session.i, Index.i, *Buffer)
  Declare.i Update(Session.i, SQL.s)
  Declare.i Query(Session.i, SQL.s)
  Declare.i Rows(Job.i)
  Declare.i Columns(Job.i)
  Declare.s ColumnName(Job.i, Column.i)
  Declare.i ColumnType(Job.i, Row.i, Column.i)
  Declare.s GetString(Job.i, Row.i, Column.i)
  Declare.i GetLong(Job.i, Row.i, Column.i)
  Declare.d GetDouble(Job.i, Row.i, Column.i)
  Declare.i GetBlob(Job.i, Row.i, Column.i)
  Declare.i Commit(Session.i, OperationId.s)
  Declare.i ResolveCommit(Session.i)
  Declare.i Lock(Session.i)
  Declare.i Release(Session.i)
  Declare.i ChangePassword(Session.i, CurrentPassword.s, NewPassword.s)
  Declare.i ExportBackup(Session.i, Password.s)
  Declare.i TakeBuffer(Job.i)
  Declare.i ValidateBackup(*Buffer, Password.s)
  Declare.i ImportBackup(DatabaseName.s, *Buffer, Password.s)
  Declare.i BindASync(*Callback, AsyncEvent.i = #Async_All)
  Declare.i UnBindAsync(*Callback, AsyncEvent.i = #Async_All)
  Declare.i IsBusy()
  Declare.i AsyncType()
  Declare.i AsyncJob()
  Declare.s AsyncResult()
EndDeclareModule

Module SQLite
  Global ASyncContextType.i
  Global ASyncContextJob.i
  Global ASyncContextResult.s
  Global NewList ASyncJobModes.i()

  Procedure.i BindASync(*Callback, AsyncEvent.i = #Async_All)
    ; Registers a procedure address for all SQLite events or one event type.
    Protected EventType.i
    If *Callback = 0 : ProcedureReturn #False : EndIf
    If AsyncEvent = #Async_All
      For EventType = #Async_Initialized To #Async_Error
        BindEvent(EventType, *Callback)
      Next
    Else
      BindEvent(AsyncEvent, *Callback)
    EndIf
    ProcedureReturn #True
  EndProcedure

  Procedure.i UnBindAsync(*Callback, AsyncEvent.i = #Async_All)
    ; Removes a procedure address without changing a running job.
    Protected EventType.i
    If *Callback = 0 : ProcedureReturn #False : EndIf
    If AsyncEvent = #Async_All
      For EventType = #Async_Initialized To #Async_Error
        UnbindEvent(EventType, *Callback)
      Next
    Else
      UnbindEvent(AsyncEvent, *Callback)
    EndIf
    ProcedureReturn #True
  EndProcedure


  Procedure.i IsBusy()
    ; Reports whether an asynchronous SQLite operation is running.
    Protected Result.i
    !v_result = globalThis.SecureSQLiteBridge ? globalThis.SecureSQLiteBridge.isBusy() : 0;
    ProcedureReturn Result
  EndProcedure

  Procedure.i AsyncType()
    ; Returns the type of the currently processed async event.
    ProcedureReturn Event()
  EndProcedure

  Procedure.i AsyncJob()
    ; Returns the job handle associated with the current async event.
    Protected Result.i
    !const context = globalThis.SecureSQLiteBridge && globalThis.SecureSQLiteBridge.asyncEventContext();
    !v_result = context ? context.job : 0;
    ProcedureReturn Result
  EndProcedure

  Procedure.s AsyncResult()
    ; Returns the result or error text associated with the current async event.
    Protected Result.s
    !const context = globalThis.SecureSQLiteBridge && globalThis.SecureSQLiteBridge.asyncEventContext();
    !v_result = context ? (context.message || context.code || '') : '';
    ProcedureReturn Result
  EndProcedure
  Procedure.s CollectMissingFeatures()
    ; Returns missing browser prerequisites without accessing persistent or cryptographic state.
    Protected Result.s
    !const missing = [];
    !const root = globalThis;
    !const cryptoProvider = root.crypto;
    !if (root.isSecureContext !== true) missing.push('Secure Context');
    !if (!cryptoProvider) missing.push('Web Crypto API');
    !if (!cryptoProvider || typeof cryptoProvider.getRandomValues !== 'function') missing.push('crypto.getRandomValues()');
    !if (!cryptoProvider || !cryptoProvider.subtle) missing.push('crypto.subtle');
    !const locks = root.navigator && root.navigator.locks;
    !if (!locks || typeof locks.request !== 'function') missing.push('Web Locks API');
    !const storage = root.indexedDB;
    !if (!storage || typeof storage.open !== 'function' || typeof storage.databases !== 'function') missing.push('IndexedDB');
    !const wasm = root.WebAssembly;
    !if (!wasm || typeof wasm.instantiate !== 'function') missing.push('WebAssembly');
    !if (typeof root.URL !== 'function') missing.push('URL');
    !if (typeof root.TextEncoder !== 'function') missing.push('TextEncoder');
    !if (typeof root.TextDecoder !== 'function') missing.push('TextDecoder');
    !v_result = missing.join(', ');
    ProcedureReturn Result
  EndProcedure

  Procedure.i IsSupported()
    ; Checks required browser features before database initialization.
    If CollectMissingFeatures() = ""
      ProcedureReturn #True
    EndIf
    ProcedureReturn #False
  EndProcedure

  Procedure.s MissingFeatures()
    ; Lists unavailable browser features before database initialization.
    ProcedureReturn CollectMissingFeatures()
  EndProcedure

  Procedure.i Initialize()
    ; Loads the local bridge relative to the generated HTML and initializes the runtime once.
    Protected Result.i
    Protected AsyncAll.i = #Async_All
    Protected AsyncInitialized.i = #Async_Initialized
    Protected AsyncCreated.i = #Async_Created
    Protected AsyncOpened.i = #Async_Opened
    Protected AsyncInspected.i = #Async_Inspected
    Protected AsyncStateRead.i = #Async_StateRead
    Protected AsyncQuery.i = #Async_QueryCompleted
    Protected AsyncUpdate.i = #Async_UpdateCompleted
    Protected AsyncCommitted.i = #Async_Committed
    Protected AsyncResolve.i = #Async_CommitResolved
    Protected AsyncUnknown.i = #Async_CommitUnknown
    Protected AsyncLocked.i = #Async_Locked
    Protected AsyncReleased.i = #Async_Released
    Protected AsyncPassword.i = #Async_PasswordChanged
    Protected AsyncBackupExport.i = #Async_BackupExported
    Protected AsyncBackupValidate.i = #Async_BackupValidated
    Protected AsyncBackupImport.i = #Async_BackupImported
    Protected AsyncError.i = #Async_Error
    !if (globalThis.SecureSQLiteBridge) {
    !  globalThis.SecureSQLiteBridge.setASyncEventMap({
    !    all: v_asyncall, initialized: v_asyncinitialized, create: v_asynccreated,
    !    open: v_asyncopened, inspect: v_asyncinspected, state: v_asyncstateread,
    !    query: v_asyncquery, update: v_asyncupdate, commit: v_asynccommitted,
    !    resolve: v_asyncresolve, lock: v_asynclocked, release: v_asyncreleased,
    !    password: v_asyncpassword, 'backup-export': v_asyncbackupexport,
    !    'backup-validate': v_asyncbackupvalidate, 'backup-import': v_asyncbackupimport,
    !    error: v_asyncerror
    !  });
    !  v_result = globalThis.SecureSQLiteBridge.startInitialize();
    !} else {
    !  const state = globalThis.__secureSQLiteBootstrap || (globalThis.__secureSQLiteBootstrap = { started: false, status: 0, error: '', errorName: '' });
    !  if (state.started) {
    !    v_result = state.status === 1 ? 1 : 0;
    !  } else {
    !    state.started = true;
    !    state.status = 1;
    !    state.error = '';
    !    state.errorName = '';
    !    const script = document.createElement('script');
    !    script.src = new URL('Libraries/secure-sqlite-bridge.js', document.baseURI).href;
    !    script.onload = () => {
    !      const bridge = globalThis.SecureSQLiteBridge;
    !      if (!bridge) {
    !        state.status = 3;
    !        state.error = 'SecureSQLite bridge did not initialize.';
    !        state.errorName = 'ERR_BRIDGE_MISSING';
    !        return;
    !      }
    !      bridge.setASyncEventMap({
    !        all: v_asyncall, initialized: v_asyncinitialized, create: v_asynccreated,
    !        open: v_asyncopened, inspect: v_asyncinspected, state: v_asyncstateread,
    !        query: v_asyncquery, update: v_asyncupdate, commit: v_asynccommitted,
    !        resolve: v_asyncresolve, lock: v_asynclocked, release: v_asyncreleased,
    !        password: v_asyncpassword, 'backup-export': v_asyncbackupexport,
    !        'backup-validate': v_asyncbackupvalidate, 'backup-import': v_asyncbackupimport,
    !        error: v_asyncerror
    !      });
    !      if (!bridge.startInitialize() && bridge.initializeStatus() === 0) {
    !        state.status = 3;
    !        state.error = bridge.error();
    !        state.errorName = bridge.errorName();
    !      }
    !    };
    !    script.onerror = () => {
    !      state.status = 3;
    !      state.error = 'SecureSQLite bridge could not be loaded from Libraries/secure-sqlite-bridge.js.';
    !      state.errorName = 'ERR_BRIDGE_MISSING';
    !    };
    !    document.head.appendChild(script);
    !    v_result = 1;
    !  }
    !}
    ProcedureReturn Result
  EndProcedure
  Procedure.i IsReady()
    ; Reports whether runtime initialization completed successfully.
    Protected Result.i
    !v_result = globalThis.SecureSQLiteBridge ? globalThis.SecureSQLiteBridge.isReady() : 0;
    ProcedureReturn Result
  EndProcedure
  Procedure.i InitializeStatus()
    ; Returns the current runtime initialization status.
    Protected Result.i
    !v_result = globalThis.SecureSQLiteBridge ? globalThis.SecureSQLiteBridge.initializeStatus() : (globalThis.__secureSQLiteBootstrap ? globalThis.__secureSQLiteBootstrap.status : 0);
    ProcedureReturn Result
  EndProcedure
  Procedure.s Error()
    ; Returns the latest immediate error message.
    Protected Result.s
    !v_result = globalThis.SecureSQLiteBridge ? globalThis.SecureSQLiteBridge.error() : (globalThis.__secureSQLiteBootstrap ? globalThis.__secureSQLiteBootstrap.error : '');
    ProcedureReturn Result
  EndProcedure
  Procedure.s ErrorName()
    ; Returns the latest immediate error identifier.
    Protected Result.s
    !v_result = globalThis.SecureSQLiteBridge ? globalThis.SecureSQLiteBridge.errorName() : (globalThis.__secureSQLiteBootstrap ? globalThis.__secureSQLiteBootstrap.errorName : '');
    ProcedureReturn Result
  EndProcedure
  Procedure.i ErrorCode()
    ; Returns the numeric code for the latest immediate error.
    Protected Result.i
    !v_result = globalThis.SecureSQLiteBridge ? globalThis.SecureSQLiteBridge.errorCode() : (globalThis.__secureSQLiteBootstrap && globalThis.__secureSQLiteBootstrap.status === 3 ? 2 : 1);
    ProcedureReturn Result
  EndProcedure
  Procedure.i Create(DatabaseName.s, Password.s)
    ; Starts atomic creation and opening of a password-protected database.
    Protected Result.i
    !v_result = globalThis.SecureSQLiteBridge ? globalThis.SecureSQLiteBridge.startCreate(v_databasename, v_password) : 0;
    ProcedureReturn Result
  EndProcedure
  Procedure.i Open(DatabaseName.s, Password.s)
    ; Starts authentication and opening of an existing database.
    Protected Result.i
    !v_result = globalThis.SecureSQLiteBridge ? globalThis.SecureSQLiteBridge.startOpen(v_databasename, v_password) : 0;
    ProcedureReturn Result
  EndProcedure
  Procedure.i Inspect(DatabaseName.s)
    ; Starts a read-only structural check without deriving a password key.
    Protected Result.i
    !v_result = globalThis.SecureSQLiteBridge ? globalThis.SecureSQLiteBridge.startInspect(v_databasename) : 0;
    ProcedureReturn Result
  EndProcedure
  Procedure.i JobStatus(Job.i)
    ; Returns whether a job is unknown, running, succeeded, or failed.
    Protected Result.i
    !v_result = globalThis.SecureSQLiteBridge ? globalThis.SecureSQLiteBridge.jobStatus(v_job) : 0;
    ProcedureReturn Result
  EndProcedure
  Procedure.s JobError(Job.i)
    ; Returns the message for a failed job.
    Protected Result.s
    !v_result = globalThis.SecureSQLiteBridge ? globalThis.SecureSQLiteBridge.jobError(v_job) : '';
    ProcedureReturn Result
  EndProcedure
  Procedure.s JobErrorName(Job.i)
    ; Returns the error identifier for a failed job.
    Protected Result.s
    !v_result = globalThis.SecureSQLiteBridge ? globalThis.SecureSQLiteBridge.jobErrorName(v_job) : '';
    ProcedureReturn Result
  EndProcedure
  Procedure.i JobSession(Job.i)
    ; Returns the session handle produced by a successful job.
    Protected Result.i
    !v_result = globalThis.SecureSQLiteBridge ? globalThis.SecureSQLiteBridge.jobSession(v_job) : 0;
    ProcedureReturn Result
  EndProcedure
  Procedure.s JobInfo(Job.i)
    ; Returns the JSON result associated with a completed job.
    Protected Result.s
    !v_result = globalThis.SecureSQLiteBridge ? globalThis.SecureSQLiteBridge.jobInfo(v_job) : '';
    ProcedureReturn Result
  EndProcedure
  Procedure.i State(Session.i)
    ; Starts reading the session and persistence state.
    Protected Result.i
    !v_result = globalThis.SecureSQLiteBridge ? globalThis.SecureSQLiteBridge.startGetState(v_session) : 0;
    ProcedureReturn Result
  EndProcedure
  Procedure.i FinishJob(Job.i)
    ; Releases a completed job and clears its owned result buffers.
    Protected Result.i
    !v_result = globalThis.SecureSQLiteBridge ? globalThis.SecureSQLiteBridge.finishJob(v_job) : 0;
    ProcedureReturn Result
  EndProcedure
  Procedure.i BindString(Session.i, Index.i, Value.s)
    ; Copies and binds a text value for the next statement.
    Protected Result.i
    !v_result = globalThis.SecureSQLiteBridge ? globalThis.SecureSQLiteBridge.bind(v_session, v_index, 'text', v_value) : 0;
    ProcedureReturn Result
  EndProcedure
  Procedure.i BindLong(Session.i, Index.i, Value.i)
    ; Validates and binds an exact safe integer for the next statement.
    Protected Result.i
    !v_result = globalThis.SecureSQLiteBridge ? globalThis.SecureSQLiteBridge.bind(v_session, v_index, 'integer', v_value) : 0;
    ProcedureReturn Result
  EndProcedure
  Procedure.i BindDouble(Session.i, Index.i, Value.d)
    ; Binds a floating-point value for the next statement.
    Protected Result.i
    !v_result = globalThis.SecureSQLiteBridge ? globalThis.SecureSQLiteBridge.bind(v_session, v_index, 'double', v_value) : 0;
    ProcedureReturn Result
  EndProcedure
  Procedure.i BindNull(Session.i, Index.i)
    ; Binds SQL NULL for the next statement.
    Protected Result.i
    !v_result = globalThis.SecureSQLiteBridge ? globalThis.SecureSQLiteBridge.bind(v_session, v_index, 'null', null) : 0;
    ProcedureReturn Result
  EndProcedure
  Procedure.i BindBlob(Session.i, Index.i, *Buffer)
    ; Copies and binds a BLOB for the next statement.
    Protected Result.i
    !v_result = globalThis.SecureSQLiteBridge ? globalThis.SecureSQLiteBridge.bind(v_session, v_index, 'blob', p_buffer) : 0;
    ProcedureReturn Result
  EndProcedure
  Procedure.i Update(Session.i, SQL.s)
    ; Starts execution of one non-query SQL statement.
    Protected Result.i
    !v_result = globalThis.SecureSQLiteBridge ? globalThis.SecureSQLiteBridge.startUpdate(v_session, v_sql) : 0;
    ProcedureReturn Result
  EndProcedure
  Procedure.i Query(Session.i, SQL.s)
    ; Starts execution of one query and captures its result rows.
    Protected Result.i
    !v_result = globalThis.SecureSQLiteBridge ? globalThis.SecureSQLiteBridge.startQuery(v_session, v_sql) : 0;
    ProcedureReturn Result
  EndProcedure
  Procedure.i Rows(Job.i)
    ; Returns the row count of a successful query job.
    Protected Result.i
    !v_result = globalThis.SecureSQLiteBridge ? globalThis.SecureSQLiteBridge.rowCount(v_job) : 0;
    ProcedureReturn Result
  EndProcedure
  Procedure.i Columns(Job.i)
    ; Returns the column count of a successful query job.
    Protected Result.i
    !v_result = globalThis.SecureSQLiteBridge ? globalThis.SecureSQLiteBridge.columnCount(v_job) : 0;
    ProcedureReturn Result
  EndProcedure
  Procedure.s ColumnName(Job.i, Column.i)
    ; Returns the name of a query result column.
    Protected Result.s
    !v_result = globalThis.SecureSQLiteBridge ? globalThis.SecureSQLiteBridge.columnName(v_job, v_column) : '';
    ProcedureReturn Result
  EndProcedure
  Procedure.i ColumnType(Job.i, Row.i, Column.i)
    ; Returns the public type constant for a query result cell.
    Protected Result.i
    !v_result = globalThis.SecureSQLiteBridge ? globalThis.SecureSQLiteBridge.cellKind(v_job, v_row, v_column) : 0;
    ProcedureReturn Result
  EndProcedure
  Procedure.s GetString(Job.i, Row.i, Column.i)
    ; Returns a query result cell as text.
    Protected Result.s
    !v_result = globalThis.SecureSQLiteBridge ? globalThis.SecureSQLiteBridge.getString(v_job, v_row, v_column) : '';
    ProcedureReturn Result
  EndProcedure
  Procedure.i GetLong(Job.i, Row.i, Column.i)
    ; Returns a query result cell as an exact safe integer.
    Protected Result.i
    !v_result = globalThis.SecureSQLiteBridge ? globalThis.SecureSQLiteBridge.getNumber(v_job, v_row, v_column, true) : 0;
    ProcedureReturn Result
  EndProcedure
  Procedure.d GetDouble(Job.i, Row.i, Column.i)
    ; Returns a query result cell as a floating-point number.
    Protected Result.d
    !v_result = globalThis.SecureSQLiteBridge ? globalThis.SecureSQLiteBridge.getNumber(v_job, v_row, v_column, false) : 0;
    ProcedureReturn Result
  EndProcedure
  Procedure.i GetBlob(Job.i, Row.i, Column.i)
    ; Returns an independent SpiderBasic memory copy of a BLOB cell.
    Protected Result.i
    !v_result = globalThis.SecureSQLiteBridge ? globalThis.SecureSQLiteBridge.getBlob(v_job, v_row, v_column) : 0;
    ProcedureReturn Result
  EndProcedure
  Procedure.i Commit(Session.i, OperationId.s)
    ; Starts authenticated persistence of the current database snapshot.
    Protected Result.i
    !v_result = globalThis.SecureSQLiteBridge ? globalThis.SecureSQLiteBridge.startCommit(v_session, v_operationid) : 0;
    ProcedureReturn Result
  EndProcedure
  Procedure.i ResolveCommit(Session.i)
    ; Starts resolution of an ambiguous persistent commit outcome.
    Protected Result.i
    !v_result = globalThis.SecureSQLiteBridge ? globalThis.SecureSQLiteBridge.startResolveCommit(v_session) : 0;
    ProcedureReturn Result
  EndProcedure
  Procedure.i Lock(Session.i)
    ; Starts persistence and cryptographic closure of an eligible session.
    Protected Result.i
    !v_result = globalThis.SecureSQLiteBridge ? globalThis.SecureSQLiteBridge.startLock(v_session) : 0;
    ProcedureReturn Result
  EndProcedure
  Procedure.i Release(Session.i)
    ; Starts closing a session without committing new database changes.
    Protected Result.i
    !v_result = globalThis.SecureSQLiteBridge ? globalThis.SecureSQLiteBridge.startRelease(v_session) : 0;
    ProcedureReturn Result
  EndProcedure
  Procedure.i ChangePassword(Session.i, CurrentPassword.s, NewPassword.s)
    ; Starts authentication and password re-wrapping of the database key.
    Protected Result.i
    !v_result = globalThis.SecureSQLiteBridge ? globalThis.SecureSQLiteBridge.startChangePassword(v_session, v_currentpassword, v_newpassword) : 0;
    ProcedureReturn Result
  EndProcedure
  Procedure.i ExportBackup(Session.i, Password.s)
    ; Starts creation of an authenticated backup of confirmed data.
    Protected Result.i
    !v_result = globalThis.SecureSQLiteBridge ? globalThis.SecureSQLiteBridge.startExportBackup(v_session, v_password) : 0;
    ProcedureReturn Result
  EndProcedure
  Procedure.i TakeBuffer(Job.i)
    ; Transfers the backup bytes from a successful job to caller-owned memory.
    Protected Result.i
    !v_result = globalThis.SecureSQLiteBridge ? globalThis.SecureSQLiteBridge.takeBuffer(v_job) : 0;
    ProcedureReturn Result
  EndProcedure
  Procedure.i ValidateBackup(*Buffer, Password.s)
    ; Starts backup authentication without modifying persistent storage.
    Protected Result.i
    !v_result = globalThis.SecureSQLiteBridge ? globalThis.SecureSQLiteBridge.startValidateBackup(p_buffer, v_password) : 0;
    ProcedureReturn Result
  EndProcedure
  Procedure.i ImportBackup(DatabaseName.s, *Buffer, Password.s)
    ; Starts atomic backup import into an empty storage namespace.
    Protected Result.i
    !v_result = globalThis.SecureSQLiteBridge ? globalThis.SecureSQLiteBridge.startImportBackup(v_databasename, p_buffer, v_password) : 0;
    ProcedureReturn Result
  EndProcedure
EndModule

CompilerIf #PB_Compiler_IsMainFile

; Integrated application demo
; This example is compiled only when SecureSQLite.pbi is the main source file.
EnableExplicit

#IntegratedDemoDatabase$ = "SecureSQLite_Integrated_Demo"
#IntegratedDemoTimer = 73
#IntegratedDemoMinPasswordLength = 10
#IntegratedDemoMaxPasswordLength = 1024
#IntegratedDemoCreateTable$ = "CREATE TABLE demo_entries (id INTEGER PRIMARY KEY, title TEXT NOT NULL UNIQUE, note TEXT NOT NULL)"
#IntegratedDemoCheckTable$ = "SELECT count(*) FROM sqlite_master WHERE type = 'table' AND name = 'demo_entries'"
#IntegratedDemoInsert$ = "INSERT OR IGNORE INTO demo_entries (title, note) VALUES (?, ?)"
#IntegratedDemoQuery$ = "SELECT id, title, note FROM demo_entries ORDER BY id"

Enumeration
  #IntegratedDemoWindow
EndEnumeration

Enumeration
  #IntegratedDemoStatus
  #IntegratedDemoNamespace
  #IntegratedDemoPasswordLabel
  #IntegratedDemoPassword
  #IntegratedDemoPrimary
  #IntegratedDemoInspect
  #IntegratedDemoAddSamples
  #IntegratedDemoQuery
  #IntegratedDemoCommit
  #IntegratedDemoResolve
  #IntegratedDemoLock
  #IntegratedDemoLog
EndEnumeration

Enumeration
  #IntegratedDemoInitializing
  #IntegratedDemoChecking
  #IntegratedDemoEmpty
  #IntegratedDemoPresent
  #IntegratedDemoUnlocked
  #IntegratedDemoCommitUnknown
  #IntegratedDemoBlocked
EndEnumeration

Enumeration 1
  #IntegratedDemoStageInspect
  #IntegratedDemoStageOpen
  #IntegratedDemoStageCheckTable
  #IntegratedDemoStageCreateTable
  #IntegratedDemoStageInsertFirst
  #IntegratedDemoStageInsertSecond
  #IntegratedDemoStageQuery
  #IntegratedDemoStageCommit
  #IntegratedDemoStageResolve
  #IntegratedDemoStageLock
EndEnumeration

Global IntegratedDemoState.i = #IntegratedDemoInitializing
Global IntegratedDemoReady.i
Global IntegratedDemoSession.i
Global IntegratedDemoJob.i
Global IntegratedDemoJobStage.i
Global IntegratedDemoChangesPending.i
Global IntegratedDemoResolveUsed.i
Global IntegratedDemoOperationCounter.i
Global IntegratedDemoStatusText.s = "Loading the SecureSQLite runtime..."

; Appends a line to the log.
Procedure IntegratedDemoLog(Text.s)
  SetGadgetText(#IntegratedDemoLog, GetGadgetText(#IntegratedDemoLog) + Text + #LF$)
EndProcedure

; Enables or disables the gadgets according to the current state.
Procedure IntegratedDemoRefresh()
  Protected Busy.i = Bool(IntegratedDemoJob <> 0)
  Protected CanAuthenticate.i = Bool(IntegratedDemoState = #IntegratedDemoEmpty Or IntegratedDemoState = #IntegratedDemoPresent)

  SetGadgetText(#IntegratedDemoStatus, IntegratedDemoStatusText)
  DisableGadget(#IntegratedDemoPassword, Bool(Busy Or IntegratedDemoSession <> 0 Or CanAuthenticate = #False))
  DisableGadget(#IntegratedDemoPrimary, Bool(Busy Or CanAuthenticate = #False))
  DisableGadget(#IntegratedDemoInspect, Bool(Busy Or IntegratedDemoSession <> 0 Or IntegratedDemoReady = #False))
  DisableGadget(#IntegratedDemoAddSamples, Bool(Busy Or IntegratedDemoSession = 0 Or IntegratedDemoState <> #IntegratedDemoUnlocked))
  DisableGadget(#IntegratedDemoQuery, Bool(Busy Or IntegratedDemoSession = 0 Or IntegratedDemoState <> #IntegratedDemoUnlocked))
  DisableGadget(#IntegratedDemoCommit, Bool(Busy Or IntegratedDemoSession = 0 Or IntegratedDemoChangesPending = #False Or IntegratedDemoState = #IntegratedDemoCommitUnknown))
  DisableGadget(#IntegratedDemoResolve, Bool(Busy Or IntegratedDemoState <> #IntegratedDemoCommitUnknown Or IntegratedDemoResolveUsed))
  DisableGadget(#IntegratedDemoLock, Bool(Busy Or IntegratedDemoSession = 0 Or IntegratedDemoChangesPending Or IntegratedDemoState = #IntegratedDemoCommitUnknown))

  If IntegratedDemoState = #IntegratedDemoEmpty
    SetGadgetText(#IntegratedDemoPrimary, "Create encrypted database")
  Else
    SetGadgetText(#IntegratedDemoPrimary, "Unlock existing database")
  EndIf
EndProcedure

; Remembers a started job and the stage that follows it; a job that could not start is logged.
Procedure.i IntegratedDemoQueue(NewJob.i, FollowingStage.i)
  If NewJob = 0
    IntegratedDemoStatusText = SQLite::ErrorName() + ": " + SQLite::Error()
    IntegratedDemoLog("Could not start operation: " + IntegratedDemoStatusText)
    IntegratedDemoRefresh()
    ProcedureReturn #False
  EndIf

  IntegratedDemoJob = NewJob
  IntegratedDemoJobStage = FollowingStage
  IntegratedDemoRefresh()
  ProcedureReturn #True
EndProcedure

; Checks the demo namespace without a password.
Procedure IntegratedDemoInspect()
  If IntegratedDemoJob <> 0 Or IntegratedDemoSession <> 0 Or IntegratedDemoReady = #False
    ProcedureReturn
  EndIf

  IntegratedDemoState = #IntegratedDemoChecking
  IntegratedDemoStatusText = "Checking the dedicated demo namespace..."
  IntegratedDemoQueue(SQLite::Inspect(#IntegratedDemoDatabase$), #IntegratedDemoStageInspect)
EndProcedure

; Creates or opens the demo database with the entered password.
Procedure IntegratedDemoAuthenticate()
  Protected Password.s = GetGadgetText(#IntegratedDemoPassword)
  Protected NewJob.i

  If IntegratedDemoJob <> 0
    ProcedureReturn
  EndIf
  If Len(Password) < #IntegratedDemoMinPasswordLength Or Len(Password) > #IntegratedDemoMaxPasswordLength
    IntegratedDemoStatusText = "Enter a password between 10 and 1024 characters."
    IntegratedDemoRefresh()
    ProcedureReturn
  EndIf

  If IntegratedDemoState = #IntegratedDemoEmpty
    NewJob = SQLite::Create(#IntegratedDemoDatabase$, Password)
    IntegratedDemoStatusText = "Creating and opening the encrypted demo database..."
  ElseIf IntegratedDemoState = #IntegratedDemoPresent
    NewJob = SQLite::Open(#IntegratedDemoDatabase$, Password)
    IntegratedDemoStatusText = "Authenticating and opening the existing demo database..."
  Else
    ProcedureReturn
  EndIf

  SetGadgetText(#IntegratedDemoPassword, "")
  IntegratedDemoQueue(NewJob, #IntegratedDemoStageOpen)
EndProcedure

; Inserts the synthetic sample rows.
Procedure IntegratedDemoAddSamples()
  Protected NewJob.i

  If IntegratedDemoJob <> 0 Or IntegratedDemoSession = 0 Or IntegratedDemoState <> #IntegratedDemoUnlocked
    ProcedureReturn
  EndIf
  If SQLite::BindString(IntegratedDemoSession, 1, "Synthetic sample one") = 0
    IntegratedDemoStatusText = SQLite::ErrorName() + ": " + SQLite::Error()
    IntegratedDemoLog("Could not bind the first sample: " + IntegratedDemoStatusText)
    IntegratedDemoRefresh()
    ProcedureReturn
  EndIf
  If SQLite::BindString(IntegratedDemoSession, 2, "This row contains synthetic demonstration data.")
    NewJob = SQLite::Update(IntegratedDemoSession, #IntegratedDemoInsert$)
  Else
    NewJob = 0
  EndIf
  IntegratedDemoQueue(NewJob, #IntegratedDemoStageInsertFirst)
EndProcedure

; Persists the current changes.
Procedure IntegratedDemoCommit()
  Protected OperationId.s

  If IntegratedDemoJob <> 0 Or IntegratedDemoSession = 0 Or IntegratedDemoChangesPending = #False Or IntegratedDemoState = #IntegratedDemoCommitUnknown
    ProcedureReturn
  EndIf
  IntegratedDemoOperationCounter + 1
  OperationId = "integrated-demo-" + Str(Date()) + "-" + Str(Random(999999)) + "-" + Str(IntegratedDemoOperationCounter)
  IntegratedDemoStatusText = "Saving the current database snapshot..."
  IntegratedDemoQueue(SQLite::Commit(IntegratedDemoSession, OperationId), #IntegratedDemoStageCommit)
EndProcedure

; Resolves an unknown commit outcome once; the commit is never repeated.
Procedure IntegratedDemoResolve()
  If IntegratedDemoJob <> 0 Or IntegratedDemoSession = 0 Or IntegratedDemoState <> #IntegratedDemoCommitUnknown Or IntegratedDemoResolveUsed
    ProcedureReturn
  EndIf

  ; Resolve only on an explicit click; never retry an uncertain commit automatically.
  IntegratedDemoResolveUsed = #True
  IntegratedDemoStatusText = "Checking the uncertain commit outcome once..."
  IntegratedDemoQueue(SQLite::ResolveCommit(IntegratedDemoSession), #IntegratedDemoStageResolve)
EndProcedure

; Locks the committed database.
Procedure IntegratedDemoLock()
  If IntegratedDemoJob <> 0 Or IntegratedDemoSession = 0 Or IntegratedDemoChangesPending Or IntegratedDemoState <> #IntegratedDemoUnlocked
    ProcedureReturn
  EndIf

  IntegratedDemoStatusText = "Locking the committed demo database..."
  IntegratedDemoQueue(SQLite::Lock(IntegratedDemoSession), #IntegratedDemoStageLock)
EndProcedure

; Writes the rows of a query job to the log.
Procedure IntegratedDemoShowRows(Job.i)
  Protected Row.i
  Protected RowCount.i = SQLite::Rows(Job)

  If RowCount = 0
    IntegratedDemoLog("The query returned no sample rows.")
    ProcedureReturn
  EndIf

  IntegratedDemoLog("Query returned " + Str(RowCount) + " row(s):")
  For Row = 0 To RowCount - 1
    IntegratedDemoLog(SQLite::GetString(Job, Row, 0) + " | " +
                      SQLite::GetString(Job, Row, 1) + " | " +
                      SQLite::GetString(Job, Row, 2))
  Next
EndProcedure

Procedure IntegratedDemoPoll()
  Protected JobStatus.i
  Protected CompletedJob.i
  Protected CompletedStage.i
  Protected ErrorName.s
  Protected ErrorText.s
  Protected JobInfo.s
  Protected NewJob.i
  Protected Password.s

  If EventTimer() <> #IntegratedDemoTimer
    ProcedureReturn
  EndIf

  If IntegratedDemoJob = 0
    If IntegratedDemoState = #IntegratedDemoInitializing
      Select SQLite::InitializeStatus()
        Case SQLite::#Init_Ready
          IntegratedDemoReady = #True
          IntegratedDemoLog("SecureSQLite runtime initialized.")
          IntegratedDemoInspect()
        Case SQLite::#Init_Failed
          IntegratedDemoState = #IntegratedDemoBlocked
          IntegratedDemoStatusText = SQLite::ErrorName() + ": " + SQLite::Error()
          IntegratedDemoLog(IntegratedDemoStatusText)
      EndSelect
    EndIf
    IntegratedDemoRefresh()
    ProcedureReturn
  EndIf

  ; Poll without blocking the GUI; retain results until the completed job is consumed.
  JobStatus = SQLite::JobStatus(IntegratedDemoJob)
  If JobStatus = SQLite::#Job_Running
    ProcedureReturn
  EndIf

  CompletedJob = IntegratedDemoJob
  CompletedStage = IntegratedDemoJobStage
  IntegratedDemoJob = 0
  IntegratedDemoJobStage = 0

  If JobStatus <> SQLite::#Job_Succeeded
    ErrorName = SQLite::JobErrorName(CompletedJob)
    ErrorText = SQLite::JobError(CompletedJob)
    SQLite::FinishJob(CompletedJob)
    IntegratedDemoLog(ErrorName + ": " + ErrorText)
    If CompletedStage = #IntegratedDemoStageCommit And ErrorName = "STORAGE_COMMIT_UNKNOWN"
      IntegratedDemoState = #IntegratedDemoCommitUnknown
      IntegratedDemoResolveUsed = #False
      IntegratedDemoStatusText = "Commit outcome is unknown. Use Resolve once; do not retry the commit."
    ElseIf CompletedStage = #IntegratedDemoStageResolve
      IntegratedDemoState = #IntegratedDemoCommitUnknown
      IntegratedDemoResolveUsed = #True
      IntegratedDemoStatusText = "Commit outcome remains unresolved. It was not retried."
    Else
      IntegratedDemoStatusText = "Operation failed. Review the error before taking another action."
    EndIf
    IntegratedDemoRefresh()
    ProcedureReturn
  EndIf

  Select CompletedStage
    Case #IntegratedDemoStageInspect
      JobInfo = SQLite::JobInfo(CompletedJob)
      If FindString(JobInfo, #DQUOTE$ + "state" + #DQUOTE$ + ":" + #DQUOTE$ + "EMPTY" + #DQUOTE$) > 0
        IntegratedDemoState = #IntegratedDemoEmpty
        IntegratedDemoStatusText = "Namespace is empty. Choose a password to create the demo database."
      ElseIf FindString(JobInfo, #DQUOTE$ + "state" + #DQUOTE$ + ":" + #DQUOTE$ + "PRESENT" + #DQUOTE$) > 0
        IntegratedDemoState = #IntegratedDemoPresent
        IntegratedDemoStatusText = "An encrypted demo database exists. Enter its password to unlock it."
      Else
        IntegratedDemoState = #IntegratedDemoBlocked
        IntegratedDemoStatusText = "The namespace is incomplete or could not be inspected. Existing data was not changed."
      EndIf

    Case #IntegratedDemoStageOpen
      IntegratedDemoSession = SQLite::JobSession(CompletedJob)
      If IntegratedDemoSession = 0
        IntegratedDemoStatusText = "The database operation succeeded without a usable session handle."
        IntegratedDemoState = #IntegratedDemoBlocked
      Else
        IntegratedDemoStatusText = "Database session opened; checking the demo table..."
        IntegratedDemoQueue(SQLite::Query(IntegratedDemoSession, #IntegratedDemoCheckTable$), #IntegratedDemoStageCheckTable)
      EndIf

    Case #IntegratedDemoStageCheckTable
      If SQLite::Rows(CompletedJob) = 1 And SQLite::GetLong(CompletedJob, 0, 0) = 0
        IntegratedDemoQueue(SQLite::Update(IntegratedDemoSession, #IntegratedDemoCreateTable$), #IntegratedDemoStageCreateTable)
      ElseIf SQLite::Rows(CompletedJob) = 1
        IntegratedDemoState = #IntegratedDemoUnlocked
        IntegratedDemoStatusText = "Database unlocked. You can add sample rows, query, commit, or lock."
      Else
        IntegratedDemoStatusText = "The demo table check returned an unexpected result."
        IntegratedDemoState = #IntegratedDemoBlocked
      EndIf

    Case #IntegratedDemoStageCreateTable
      IntegratedDemoState = #IntegratedDemoUnlocked
      IntegratedDemoChangesPending = #True
      IntegratedDemoStatusText = "Demo table created in memory. Commit changes to persist it."

    Case #IntegratedDemoStageInsertFirst
      IntegratedDemoChangesPending = #True
      If SQLite::BindString(IntegratedDemoSession, 1, "Synthetic sample two") And
         SQLite::BindString(IntegratedDemoSession, 2, "A second synthetic row for the integrated example.")
        NewJob = SQLite::Update(IntegratedDemoSession, #IntegratedDemoInsert$)
      Else
        NewJob = 0
      EndIf
      IntegratedDemoQueue(NewJob, #IntegratedDemoStageInsertSecond)

    Case #IntegratedDemoStageInsertSecond
      IntegratedDemoChangesPending = #True
      IntegratedDemoStatusText = "Synthetic rows are ready in memory. Commit to save them persistently."

    Case #IntegratedDemoStageQuery
      IntegratedDemoShowRows(CompletedJob)
      IntegratedDemoStatusText = "Query completed. Query results belong to the completed job."

    Case #IntegratedDemoStageCommit
      ; A succeeded Commit job means commit() completed its authenticated read-back.
      IntegratedDemoChangesPending = #False
      IntegratedDemoState = #IntegratedDemoUnlocked
      IntegratedDemoStatusText = "Persistent commit confirmed."

    Case #IntegratedDemoStageResolve
      JobInfo = SQLite::JobInfo(CompletedJob)
      If FindString(JobInfo, "Commit_Confirmed") > 0
        IntegratedDemoChangesPending = #False
        IntegratedDemoState = #IntegratedDemoUnlocked
        IntegratedDemoStatusText = "The persistent commit was confirmed by resolution."
      Else
        IntegratedDemoState = #IntegratedDemoCommitUnknown
        IntegratedDemoStatusText = "The commit remains unresolved. No automatic retry was made."
      EndIf

    Case #IntegratedDemoStageLock
      IntegratedDemoSession = 0
      IntegratedDemoState = #IntegratedDemoPresent
      IntegratedDemoStatusText = "Database locked. Enter its password to unlock it again."
  EndSelect

  SQLite::FinishJob(CompletedJob)
  IntegratedDemoRefresh()
EndProcedure

; Processes the terminal result of a module-delivered async event.
Declare IntegratedDemoAsyncEvent()
Procedure IntegratedDemoAsyncEvent()
  Protected Job.i = SQLite::AsyncJob()
  If Job = 0 Or Job <> IntegratedDemoJob
    ProcedureReturn
  EndIf
  IntegratedDemoPoll()
EndProcedure

; Dispatches the button events.
Procedure IntegratedDemoGadgetEvent()
  Select EventGadget()
    Case #IntegratedDemoInspect
      IntegratedDemoInspect()

    Case #IntegratedDemoPrimary
      IntegratedDemoAuthenticate()

    Case #IntegratedDemoAddSamples
      IntegratedDemoAddSamples()

    Case #IntegratedDemoQuery
      If IntegratedDemoJob = 0 And IntegratedDemoSession <> 0 And IntegratedDemoState = #IntegratedDemoUnlocked
        IntegratedDemoQueue(SQLite::Query(IntegratedDemoSession, #IntegratedDemoQuery$), #IntegratedDemoStageQuery)
      EndIf

    Case #IntegratedDemoCommit
      IntegratedDemoCommit()

    Case #IntegratedDemoResolve
      IntegratedDemoResolve()

    Case #IntegratedDemoLock
      IntegratedDemoLock()
  EndSelect
EndProcedure

OpenWindow(#IntegratedDemoWindow, 0, 0, 820, 560, "SecureSQLite integrated application demo",
           #PB_Window_SystemMenu | #PB_Window_ScreenCentered)
TextGadget(#IntegratedDemoStatus, 12, 10, 796, 38, IntegratedDemoStatusText)
TextGadget(#IntegratedDemoNamespace, 12, 52, 796, 22, "Dedicated synthetic-data namespace: " + #IntegratedDemoDatabase$)
TextGadget(#IntegratedDemoPasswordLabel, 12, 86, 90, 26, "Password:")
StringGadget(#IntegratedDemoPassword, 110, 82, 360, 28, "", #PB_String_Password)
ButtonGadget(#IntegratedDemoPrimary, 486, 82, 322, 28, "Create or unlock")
ButtonGadget(#IntegratedDemoInspect, 12, 122, 150, 30, "Check namespace")
ButtonGadget(#IntegratedDemoAddSamples, 172, 122, 150, 30, "Add sample rows")
ButtonGadget(#IntegratedDemoQuery, 332, 122, 110, 30, "Query rows")
ButtonGadget(#IntegratedDemoCommit, 452, 122, 120, 30, "Commit changes")
ButtonGadget(#IntegratedDemoResolve, 582, 122, 110, 30, "Resolve commit")
ButtonGadget(#IntegratedDemoLock, 702, 122, 106, 30, "Lock database")
EditorGadget(#IntegratedDemoLog, 12, 164, 796, 384, #PB_Editor_ReadOnly)
SetGadgetText(#IntegratedDemoLog, "Only synthetic sample rows are used. Passwords are never stored by this demo." + #LF$)

BindEvent(#PB_Event_Gadget, @IntegratedDemoGadgetEvent())
; Callback address is registered after declaration.
SQLite::BindASync(@IntegratedDemoAsyncEvent())

If SQLite::IsSupported() = #False
  IntegratedDemoState = #IntegratedDemoBlocked
  IntegratedDemoStatusText = "Missing browser features: " + SQLite::MissingFeatures()
  IntegratedDemoLog(IntegratedDemoStatusText)
ElseIf SQLite::Initialize() = 0
  IntegratedDemoState = #IntegratedDemoBlocked
  IntegratedDemoStatusText = SQLite::ErrorName() + ": " + SQLite::Error()
  IntegratedDemoLog(IntegratedDemoStatusText)
EndIf
IntegratedDemoRefresh()

CompilerEndIf
