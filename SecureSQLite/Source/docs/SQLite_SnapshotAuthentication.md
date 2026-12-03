# Authenticated SQLCipher snapshots

## Scope

Phase 0.4.4.2a.4 wraps an existing encrypted SQLCipher database file in an
authenticated binary snapshot. It does not encrypt the file a second time.
Authentication uses HMAC-SHA-256 with a key derived from the existing 32-byte
data-encryption key (DEK) through HKDF-SHA-256.

This work is confined to the isolated `evaluation/sqlcipher-wasm` project and
uses synthetic data. It does not change the original SecurityLibrary,
vendor files, or public `SQLite.pbi` interface. Phase `.5` quality assurance
is complete for the isolated evaluation candidate; this is not production
approval and does not authorize Phase `.6`.

## Invariants

- The authenticated bytes are exactly the 56-byte header followed by the
  complete encrypted SQLCipher database file. The 32-byte tag is excluded
  from its own HMAC input.
- Snapshot verification must succeed before the encrypted file is written to
  WASM FS or opened by SQLCipher.
- A missing, malformed, truncated, appended, legacy, wrong-key, or modified
  snapshot has no compatibility fallback.
- Snapshot operations use the existing KeyManager DEK. The derived HMAC key
  is non-exportable and is not returned to callers.
- Snapshot inputs are copied and validated as owned `Uint8Array` data;
  `SharedArrayBuffer`-backed inputs are rejected.
- A successful restore adopts the authenticated evaluation metadata and
  transfers exclusive key ownership only after the target opens and passes
  database checks.

## Evaluation metadata

The authenticated database identity is a random 16-byte identifier, not the
SQLite filename or a value bound to a row inside the database. Snapshot
generation and data revision are external evaluation metadata. The first
successful snapshot starts both at 1; each successful snapshot increments
them. `dataRevision` is not an atomic counter for SQLite commits.

An older complete snapshot with a valid tag remains valid for the same DEK.
No trusted monotonic counter or external anti-rollback ledger is present.

Phase `.5` adds an opt-in authenticated profile flag and binds the snapshot
identity/revision to protected metadata stored in the encrypted SQLite
database. The Phase `.5` adapter rejects otherwise-valid Phase `.4` profile-0
snapshots; compatibility requires an explicit migration path and is not
silently inferred. Snapshot generation remains process/session metadata, not
a durable anti-rollback counter. The protected metadata and revision
transaction semantics are documented in
[Phase0442a5_Report.md](Phase0442a5_Report.md).

## Implementation and evidence

The format contract is in [SQLite_SnapshotFormat.md](SQLite_SnapshotFormat.md),
key derivation in [SQLite_SnapshotKeyDerivation.md](SQLite_SnapshotKeyDerivation.md),
and restore ordering in [SQLite_SnapshotVerification.md](SQLite_SnapshotVerification.md).
Test details and phase status are in
[SQLite_SnapshotAuthenticationTests.md](SQLite_SnapshotAuthenticationTests.md)
and [Phase0442a4_Report.md](Phase0442a4_Report.md).

