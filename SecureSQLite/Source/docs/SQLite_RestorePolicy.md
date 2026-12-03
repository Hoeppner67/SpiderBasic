# SQLite Restore Policy - Isolated Phase .6b

## Status and scope

The user approved this policy for isolated development and synthetic test
data. It is not production approval and does not authorize Phase 0.4.4.3.
The design keeps the application fully local and Offline-First; no external
freshness anchor or centralized data collection is added.

## NormalRestore

`restoreSnapshot(sourceSession, snapshotBytes)` is the only supported
restore path. Restore mode selection is internal and callers cannot request
TechnicalRecovery or HistoricalRestore.

The adapter:

1. Requires an idle closed source session, exclusive key ownership, current
   private comparison state, and a known snapshot for its current committed
   revision.
2. Authenticates the snapshot format, HMAC, profile, and expected database
   identity before writing candidate bytes to WASM FS.
3. Rejects a revision below the active session's last internally confirmed
   committed revision.
4. Rejects a generation below the last confirmed session generation and also
   refuses a generation above the active session's confirmed counter. A
   snapshot cannot advance the trusted counter by asserting a larger
   authenticated header value.
5. Rejects a higher revision without a trusted session lineage.
6. For equal revisions, accepts only the encrypted database byte image that
   exactly matches the current session's last confirmed snapshot fingerprint.
   A different image is considered unverifiable; ciphertext inequality alone
   is not proof of different logical data.
7. Opens the candidate only after those checks, verifies internal and
   external identity/revision agreement and SQLCipher integrity, then transfers
   the key as the final ownership operation.

The fingerprint is SHA-256 over encrypted database bytes only. It is a
session-local exact-image recognizer, not a logical database hash, freshness
proof, or persistent trusted head.

## Comparison-state lifecycle

Comparison information lives privately in adapter session records, not on the
frozen public session object. It contains expected database identity,
confirmed committed revision, snapshot generation, last confirmed encrypted
database fingerprint, and lifecycle/operation state.

The committed revision is refreshed from C metadata after successful or failed
SQL operations only while SQLite is in autocommit. A staged value within an
open transaction is not committed evidence. A failed restore does not change
the comparison information or transfer key ownership. Close preserves the
comparison state; reopen verifies identity and rejects a lower revision.
Release, transfer, and module failure invalidate or erase the old comparison
state. Page reload loses this volatile state because this candidate uses
Emscripten MEMFS.

## Other modes

### TechnicalRecovery

Not implemented. It must not be used as a silent fallback or as a public
NormalRestore bypass. Future recovery must preserve current/damaged bytes,
avoid destroying newer valid data, require explicit confirmation, and
document possible data loss.

### HistoricalRestore

Not implemented. The approved future design creates a separate logical
database with a new random 128-bit identity, new random 256-bit DEK, new
history, revision 1, and its own snapshot-generation sequence. The newer
database remains intact; transfer must not create persistent plaintext
intermediate files.

## Residual risk

This session detector rejects known stale snapshots only while its in-memory
comparison information remains available and trustworthy. An attacker who
rolls back all local database and comparison data together can evade
detection. The user explicitly accepts that NoAntiRollback limitation for
this isolated evaluation only. See
[SQLite_RollbackThreatModel.md](SQLite_RollbackThreatModel.md) and
[SQLite_RestoreRevisionSemantics.md](SQLite_RestoreRevisionSemantics.md).
