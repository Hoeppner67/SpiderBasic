# SecureSQLite SpiderBasic API

This reference describes the root-level `SecureSQLite.pbi`, module
`SecureSQLite`. It is an asynchronous, persistent counterpart to SpiderBasic's
existing synchronous SQLite module, which is unchanged.
Use synthetic data while evaluating this isolated module. It has no production
approval.

## Runtime and initialization

### Browser compatibility

`IsSupported()` and `MissingFeatures()` run synchronously before
`Initialize()` and do not create jobs or require a session. Both use the
same side-effect-free feature check. `IsSupported()` returns `#True` only when
all required features are present; otherwise it returns `#False`.
`MissingFeatures()` returns the missing technology names, separated by
commas, or an empty string when none are missing. Names are stable English identifiers, independent of the UI language; each
missing item is returned as its own list entry:

- `Secure Context` (`isSecureContext === true`)
- `Web Crypto API` (`globalThis.crypto`)
- `crypto.getRandomValues()` (must be a function)
- `crypto.subtle`
- `Web Locks API` (`navigator.locks.request`)
- `IndexedDB` (`indexedDB.open()` and `indexedDB.databases()`)
- `WebAssembly` (`WebAssembly.instantiate`)
- `URL` (bridge and module path resolution)
- `TextEncoder` (key, commit, and database encoding)
- `TextDecoder` (backup decoding)

This is a basic capability check, not a successful initialization or database
access guarantee. It does not test storage quota or availability, load the
Libraries, execute cryptographic operations, create keys, derive passwords, or
open IndexedDB. Runtime and operation-level checks remain authoritative.

The application must deploy the complete `Libraries/` directory next to its
generated HTML. `Initialize()` loads
`Libraries/secure-sqlite-bridge.js` from that page's relative base; the bridge
loads ES modules and the pinned SQLCipher asset from the same directory.
The [Getting Started](SecureSQLite_GettingStarted.md) guide shows the required
layout and copy step.

Check `IsSupported()` before initialization when the application needs an
early compatibility message. A positive result only confirms the listed
browser features are present; it does not replace `Initialize()` or its
status and error handling.

`Initialize()` returns `1` when initialization starts and `0` on an
immediate error. Poll `InitializeStatus()` until `#Init_Ready` or `#Init_Failed`.
`Error()`, `ErrorName()`, and `ErrorCode()` describe a synchronous start or
initialization error. A failed initialization is terminal for that page.
Passwords must contain 10–1024 UTF-16 code units.

## Operations, jobs, and sessions

Every asynchronous database operation returns a positive job ID or `0` for an
immediate failure. Poll `JobStatus(Job)` until it is `#Job_Succeeded` or
`#Job_Failed`; `#Job_Unknown` means the ID is not in the live job table. On
failure, read `JobErrorName(Job)` and `JobError(Job)` before releasing it.
`JobInfo(Job)` returns JSON for operation-specific information, such as a
session state or commit-resolution result.

Call `FinishJob(Job)` after consuming the result of every completed job. It
returns `1` when it releases a completed job and overwrites its query BLOB
cells and transferable export bytes. It returns `0` for a running or unknown
job; those cases set `ErrorName()` to `ERR_BRIDGE_JOB_STATE` or
`ERR_BRIDGE_HANDLE`. Finished job IDs are invalid, and their results cannot be
read again. `FinishJob()` must not be used to cancel work. There can be at most
1024 unfinished jobs; release completed jobs to continue.

`Create()` and `Open()` return a session handle through
`JobSession(Job)` after success. `Lock()` securely closes an eligible
session; `Release()` closes it without persisting any new data, but
rejects pending commits, open SQL transactions, and unpersisted changes. The
session handle is removed only after a successful close. At most 64 sessions
may be open in one page.

`Inspect(DatabaseName)` checks a namespace without a password, decryption,
or key derivation. It returns a job; on success, `JobInfo(Job)` contains one of
`{"state":"EMPTY"}`, `{"state":"PRESENT"}`, or
`{"state":"INCOMPLETE"}`. `EMPTY` means no namespace exists or its supported
schema has no records. `PRESENT` means the current head, snapshot, confirmed
commit, and key envelope are structurally consistent; it does not authenticate
the password, decrypt SQLite, or prove that the database is usable.
`INCOMPLETE` means an existing namespace is empty-but-unsupported, malformed,
or structurally inconsistent. Storage failures (including unavailable
enumeration, unsupported schema versions, and `STORAGE_BUSY`) fail the job;
read `JobErrorName(Job)` and `JobError(Job)` rather than treating an error as
empty. In the state model, `ERROR` is represented by `#Job_Failed` and the
specific `JobErrorName(Job)`/`JobError(Job)`, not a successful `JobInfo()`
payload. The result is a moment-in-time observation, not a reservation.
Continue to rely on `Create()` conflict checks and atomic writes to
handle races.

`State(Session)` returns JSON through `JobInfo(Job)` with these fields:

| Field | Meaning |
|---|---|
| `open` | The SQLite session is open. |
| `transactionOpen` | SQLite reports an active SQL transaction. |
| `openStatements` | Number of statements that remain open. |
| `hasUncommittedChanges` | SQLite state differs from the last confirmed persistent revision. |
| `pendingCommit` | A persistent commit has an unresolved outcome. |
| `failed` | The session has entered a failed state. |
| `canLock` | No pending commit, open transaction/statement, or unpersisted changes prevent locking. |
| `dataRevision` | Current SQLite data revision reported by the authenticated metadata. |
| `pendingOperations` | Other bridge operations started for this session and not yet settled when the state was sampled. |

This is a point-in-time state report, not a reservation. Continue to handle the
result of each subsequent operation explicitly.

## SQL, types, and parameters

`Query()` and `Update()` accept exactly one SQL statement. Parameters
are bound with `BindString`, `BindLong`, `BindDouble`, `BindNull`, or
`BindBlob` (1-based indices) and are captured by the next statement started
for that session. Bind all parameters contiguously. BLOB inputs are copied
synchronously before the start function returns.

`Rows()`, `Columns()`, `ColumnName()`, `ColumnType()`, `GetString()`,
`GetLong()`, `GetDouble()`, and `GetBlob()` read a successful query job. Row
and column indices are zero-based. `GetBlob()` returns an independent
SpiderBasic memory buffer; free it with `FreeMemory()` after use. The query
result remains owned by its job and is overwritten by `FinishJob()`.

The wrapper returns SQLite integer and floating-point values in their decimal
text representation. `ColumnType()` distinguishes text (`#Type_Text`), BLOB
(`#Type_Blob`), and NULL (`#Type_Null`); numeric SQLite values report as text.
Use `GetString()` for an exact decimal representation of an integer outside
the exact JavaScript-safe range. `GetLong()` rejects values outside
`-(2^53-1)..(2^53-1)` with `ERR_BRIDGE_RESULT`; it never silently rounds.
`GetDouble()` is for floating-point values and may not preserve large integer
precision. For an exact large-integer write, bind its decimal digits as text
with `BindString()` and use a SQLite INTEGER-affinity column; verify the result
with `GetString()`. `BindLong()` accepts only exact JavaScript-safe integers.

Strings and SQL are limited to 1,048,576 UTF-16 code units. BLOBs and backup
packages are limited to 75,498,124 bytes. Query rows are mapped by column
name; duplicate column names cannot be represented distinctly by this
object-based result interface. Empty query results expose zero columns.

## SQL transactions and persistent commits

SQLite transaction statements are sent through `Update()`:

```purebasic
SQLite::Update(Session, "BEGIN IMMEDIATE")
; wait for success before starting the next operation
SQLite::Update(Session, "INSERT INTO items(value) VALUES ('sample')")
SQLite::Update(Session, "COMMIT")
; each Update is a separate asynchronous job
SQLite::Commit(Session, "operation-id")
```

`BEGIN`, `COMMIT`, and `ROLLBACK` are SQL transaction boundaries. They are
distinct from `Commit()`, which authenticates and persists a snapshot to
IndexedDB. Changes inside a SQL transaction are not confirmed persistent data.
`Commit()` refuses an open SQL transaction (`ERR_SNAPSHOT_BUSY`).
`ExportBackup()`, `ChangePassword()`, `Lock()`, and
`Release()` refuse unpersisted changes or an open transaction with
`ERR_UNCOMMITTED_CHANGES`. A successful SQL `COMMIT` still requires a
successful `Commit()` before the changes survive a reload.

`Commit(Session, OperationId)` requires an operation identity of 1–256
ASCII characters from `A-Z a-z 0-9 . _ : -`. If it fails with
`STORAGE_COMMIT_UNKNOWN`, do **not** retry the commit. Call
`ResolveCommit()` and inspect `JobInfo()`:

- `Commit_Confirmed`: the exact pending snapshot and authentication tag were
  found in persistent storage; the session advances to that confirmed head.
- `Commit_Unknown`: no matching commit was confirmed. The operation remains
  unresolved; do not automatically retry it.

Other resolution failures remain errors. No automatic retry is performed.

## Password, backup, and restore

`ChangePassword()` re-authenticates with the current password and changes
the key envelope; it does not rotate the database encryption key. It is
refused while the database is transactionally open or not persistently
committed.

`ExportBackup()` returns an authenticated package of the confirmed
persistent state. Read it with `TakeBuffer(Job)` once and free the returned
memory after saving it. `ValidateBackup()` checks a package without
writing. `ImportBackup()` validates first, then imports atomically and
only into a **new, empty Storage namespace**. An occupied namespace returns
`STORAGE_CONFLICT` without replacing its contents. Authorized replacement is
not implemented.

The import functions copy their input buffers synchronously; the caller
retains and is responsible for freeing its own buffer.

## Error handling

Immediate start errors are available through `Error()`, `ErrorName()`, and
`ErrorCode()`. Asynchronous errors are available through `JobError()` and
`JobErrorName()`. These preserve lower-layer error names so callers can take
different actions for materially different outcomes.

Common codes include:

| Code | Meaning / application response |
|---|---|
| `ERR_NOT_INITIALIZED` | Wait for initialization or report its failure. |
| `ERR_BRIDGE_PARAMETER`, `ERR_BRIDGE_BUFFER`, `ERR_BRIDGE_LIMIT` | Correct invalid or oversized input, or release completed jobs. |
| `ERR_BRIDGE_HANDLE` | Job or session handle is unknown or has already been released. |
| `ERR_BRIDGE_JOB_STATE`, `ERR_BRIDGE_RESULT` | Job is not complete, result is unavailable, or requested conversion is unsafe. |
| `ERR_SESSION_CLOSED`, `ERR_SESSION_STATE`, `ERR_DATABASE_STATE` | Session is closed or cannot safely continue. |
| `ERR_ENVELOPE_AUTH` | Password is wrong or envelope authentication failed; do not treat as an empty database. |
| `ERR_UNCOMMITTED_CHANGES`, `ERR_SNAPSHOT_BUSY` | Resolve the SQL transaction / persistent changes before commit, backup, password change, or lock. |
| `ERR_COMMIT_PENDING` | Resolve the existing commit outcome before any retry or lock. |
| `STORAGE_COMMIT_UNKNOWN` | Commit outcome is ambiguous; use `ResolveCommit()` only. |
| `STORAGE_BUSY` | Another tab/session owns the cooperative Web Lock; do not bypass it. |
| `STORAGE_CONFLICT` | Persistent state conflicts, including import to a non-empty namespace. |
| `STORAGE_UNAVAILABLE`, `STORAGE_BLOCKED`, `STORAGE_VERSION_UNSUPPORTED` | Browser storage is unavailable or incompatible; fail closed. |
| `ERR_BACKUP_AUTH`, `ERR_COMMIT_AUTH`, `ERR_SNAPSHOT_AUTH` | Authentication failed; reject the affected data. |

Lower layers can return additional specific codes; applications should retain
and report the actual code rather than replacing it with a generic success or
failure status.

## Related documentation

- [Getting Started](SecureSQLite_GettingStarted.md)
- [Examples](SecureSQLite_Examples.md)
