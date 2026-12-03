# SQLite Restore and Revision Semantics - Phase .6b

## Data revision

`dataRevision` is the committed effective data/schema transaction counter
defined in Phase .5:

- Effective autocommit work advances it once.
- An explicit transaction advances it once at successful outer commit,
  regardless of the number of changes.
- Reads, no-op/zero-row writes, ineffective DDL, snapshots, and rolled-back
  transactions do not advance it.
- The adapter confirms revision state only while SQLite is in autocommit.
  Staged revision values during an open transaction are not treated as
  committed state.
- A failed operation triggers an internal metadata reread; if that cannot
  confirm state, restore comparison is disabled until a later valid
  autocommit confirmation.

## Snapshot generation

`snapshotGeneration` is separate from data revision. Successful snapshot
creation advances generation but not data revision. NormalRestore rejects a
known stale generation and a candidate generation not confirmed by the active
session. A larger generation cannot legitimize an older revision or advance
the trusted counter by itself. Generation alone is not freshness proof.

## NormalRestore outcomes

| Candidate relative to active session | Outcome |
|---|---|
| Current revision and exact known encrypted database image | Accept after HMAC, identity, internal metadata, integrity, and lifecycle checks. |
| Lower revision, even with higher generation | Reject as `ERR_RESTORE_STALE_REVISION`. |
| Lower known generation | Reject as `ERR_RESTORE_STALE_GENERATION`. |
| Higher unconfirmed generation | Reject as `ERR_RESTORE_HISTORY`. |
| Higher revision with no trusted lineage | Reject as `ERR_RESTORE_HISTORY`. |
| Same revision with a different encrypted image | Reject as `ERR_RESTORE_HISTORY`; do not infer logical difference from ciphertext inequality. |
| Missing current revision or known snapshot comparison | Reject as `ERR_RESTORE_COMPARISON_MISSING`. |
| Identity mismatch | Reject as `ERR_SNAPSHOT_IDENTITY`. |
| Non-NormalRestore public mode argument | Reject as `ERR_RESTORE_MODE`. |

A failed restore retains the source's confirmed revision, snapshot generation,
database identity, last snapshot fingerprint, and key ownership.

## Future HistoricalRestore

HistoricalRestore is not implemented. When separately authorized in a future
phase, it creates a new logical database with a new random 128-bit identity,
new random 256-bit DEK, new history, revision 1, and independent snapshot
generations. It does not write historical contents over a newer database.
