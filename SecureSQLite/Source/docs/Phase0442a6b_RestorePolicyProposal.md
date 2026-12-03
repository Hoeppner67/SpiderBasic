# Phase 0.4.4.2a.6b - Approved Restore Policy and Revision Semantics

**Decision state: approved for isolated implementation with synthetic test
data.** This does not grant production approval or authorize Phase 0.4.4.3.

## Evidence and security boundary

Phase .5 authenticates the complete snapshot header and encrypted database
bytes with an HMAC derived from the database key. The encrypted metadata table
contains a 16-byte database identity and the committed-data revision.
Snapshot generation and data revision are separate values: snapshot creation
advances generation, not data revision.

The approved architecture remains local and Offline-First. No external
freshness anchor, central server, or central data collection is introduced.
The evaluation explicitly accepts the risk that a complete rollback of all
local data and comparison state cannot be reliably detected.

## Approved modes

### 1. NormalRestore

- Authenticate the format, complete snapshot, key, and database identity
  before import. Verify internal/external identity and revision, SQLCipher
  integrity, and exclusive key ownership before transferring the key.
- Use only private, in-memory comparison state held by the current session:
  the last internally confirmed committed revision, snapshot generation,
  database identity, lifecycle/operation state, and the most recently
  successfully returned snapshot's encrypted-database fingerprint.
- Reject a lower known revision, a generation below the session's confirmed
  generation, and a higher revision whose history is not linked to the active
  session. A greater generation never overrides an older revision.
- Reject a generation greater than the active session has confirmed; a
  snapshot cannot advance the trusted counter by asserting a larger value in
  its own authenticated header.
- For an equal revision, accept only an encrypted database image whose
  SHA-256 fingerprint exactly matches the session's most recently confirmed
  snapshot image. The fingerprint is used only to recognize a known
  identical byte image; unequal ciphertext is treated as unverifiable, not
  as proof of different logical content.
- Require a confirmed snapshot for the current committed revision. Missing
  or contradictory comparison state fails closed. Failed validation does not
  reset comparison state or transfer key ownership.
- Keep mode selection internal. Only `NormalRestore` is implemented;
  ordinary callers cannot request a recovery bypass.

The private in-memory revision is refreshed from C metadata after successful
and failed SQL operations only when SQLite is in autocommit. A staged revision
inside an open transaction is not trusted as committed; rollback therefore
does not lower or invalidate the last confirmed committed revision.

### 2. TechnicalRecovery

Not implemented in Phase .6b. It cannot bypass `NormalRestore`. A future
recovery workflow must preserve the damaged/current data, avoid silently
overwriting newer valid data, require explicit confirmation, identify possible
data loss, and retain the current database identity and DEK unless a later
architecture decision requires otherwise.

### 3. HistoricalRestore

Not implemented in Phase .6b; no public restore mode or bypass is exposed.
A future historical restore must authenticate and integrity-check the source,
then create a separate logical database with a new random 128-bit database
identity, a new random 256-bit DEK, a new history, initial revision 1, and an
independent snapshot-generation sequence. The newer database remains
unchanged. Transfer must avoid persistent plaintext intermediate files.

## Revision and generation semantics

`dataRevision` counts effective committed data/schema changes. Snapshot
creation does not advance it. During a transaction, staged revision metadata
is not treated as confirmed until SQLite returns to autocommit; rollback must
leave the last confirmed revision unchanged. `snapshotGeneration` counts
snapshots independently. Restore itself does not increment either counter.

The existing Phase .5 format has no history ID or commit ancestry. The
session-scoped policy therefore refuses comparisons that cannot be
established from the current session; it does not infer a history relationship
from revision, generation, or ciphertext inequality.

## Failure guarantees

- HMAC verification precedes WASM filesystem import.
- Internal/external identity and revision, integrity, and lifecycle checks
  precede key transfer.
- Rejections leave the source database, key ownership, and trusted comparison
  state unchanged.
- Invalid HMAC, profile mismatch, stale revision/generation, identity
  conflict, missing comparison, and unverifiable history have distinct error
  codes.
- `TechnicalRecovery` and `HistoricalRestore` are not available through the
  public adapter.

## Acceptance cases

| Case | Expected policy result |
|---|---|
| Current known snapshot | Restore succeeds after all integrity checks. |
| Older authentic revision, regardless of higher generation | Reject before import. |
| Generation older than current confirmed session generation | Reject as stale. |
| Generation greater than active session's confirmed generation | Reject as unconfirmed history. |
| Same revision and exact known encrypted database bytes | Accept when the session confirmed that image. |
| Same revision but different encrypted bytes | Reject as ambiguous history; do not infer different logical data from inequality. |
| Higher revision with no trusted session lineage | Reject as unverifiable history. |
| Missing current comparison snapshot | Reject as missing comparison information. |
| Different database identity or invalid HMAC | Reject before key transfer. |
| Rejected restore | Preserve source key ownership and comparison state. |
| Close/reopen within a session | Preserve identity, revision, generation, and comparison state; reject a lower reopened revision. |
| Reload / loss of volatile comparison state | No durable comparison is claimed; current MEMFS resets. |
| Full rollback of all local state | Remains an explicit NoAntiRollback limitation. |
| TechnicalRecovery or HistoricalRestore requested publicly | Reject; neither mode is implemented. |
| Phase .4 snapshot supplied to Phase .5 | Preserve explicit profile rejection. |

## Known blockers and non-goals

- No history/commit IDs, persistent trusted head, IndexedDB transaction,
  worker/VFS protocol, or cross-tab lock is implemented.
- No complete Anti-Rollback protection is claimed. A full rollback of all
  local data and comparison information is outside this evaluation's
  guarantee.
- The protected C authorizer protects managed SQL access, not arbitrary
  compromised same-origin JavaScript or a modified WASM module.
- No public `SQLite.pbi` API, vendor package, cryptographic dependency, or
  production file is changed.
- Productive TechnicalRecovery and HistoricalRestore remain out of scope.

The user explicitly approved this isolated policy in the current request.
This record is not a production approval and does not authorize Phase
0.4.4.3.
