# Snapshot authentication and rollback threat model

## Assets and assumptions

- SQLCipher uses a 32-byte DEK held by the KeyManager. Key references are
  lifecycle-managed and transferred only after successful restore checks.
- The encrypted SQLite database contains the protected singleton metadata
  table `main.__phase0442a5_meta`, including a 16-byte database identity and
  an integer data revision.
- A Phase .5 snapshot contains the encrypted database plus a fixed header and
  HMAC-SHA-256. Authentication covers the canonical header, snapshot
  generation, data revision, database identity, and complete encrypted bytes.
- Snapshot inputs may be corrupted, truncated, appended to, or replaced by an
  attacker who does not possess the DEK. Browser/Web Crypto primitives are
  assumed to provide their documented behavior.
- The managed C authorizer protects reserved metadata operations from SQL
  submitted through the adapter. It is not a security boundary against
  arbitrary compromised same-origin JavaScript or a modified WASM module.

## Controls verified in the Phase .5 / .6b evaluation candidate

| Threat | Control |
|---|---|
| Header, ciphertext, or HMAC modified | HMAC verification covers the authenticated snapshot and rejects tampering before import. |
| Wrong DEK or mixed snapshot components | Authentication fails before database import or key transfer. |
| Truncation, appended bytes, malformed fields | Strict magic, profile, bounds, exact-length, and metadata validation. |
| Caller mutates snapshot after API entry | The adapter takes an owned synchronous copy; unsupported shared-memory inputs are rejected. |
| Stale key work completes after release/failure | KeyManager generation/state checks reject stale asynchronous results. |
| Direct/indirect SQL access to reserved metadata | The C authorizer rejects ordinary SQL reads/mutations and protected schema paths. |
| Failed authentication/import changes state | Authentication precedes import; regression tests verify the source key remains usable after rejection. |
| Revision changes during transaction rollback | Data changes and staged revision are in the same SQLite transaction; full rollback discards both. |
| Known older snapshot replaces newer committed state in an active session | NormalRestore compares against the private session's committed revision; a greater snapshot generation cannot override an older revision. |
| Same revision with unverifiable database bytes | Reject as ambiguous history; ciphertext inequality is not treated as proof of different logical contents. |
| Caller attempts to lower comparison state or select a recovery bypass | Comparison state is held outside the frozen public session object; extra public mode arguments are rejected. |

## Revision and snapshot semantics

- The database identity is generated for a new database, stored in the
  encrypted singleton metadata table, checked on reopen, and authenticated
  in Phase .5 snapshots. It identifies the logical database but is not an
  independent freshness anchor.
- `dataRevision` advances once for a successful effective autocommit
  transaction or once at the successful outer commit for an explicit
  transaction. Reads, no-op/zero-row writes, ineffective DDL, snapshots, and
  rolled-back work do not advance it. Failed partial statements are rolled
  back before their error is returned.
- `snapshotGeneration` is distinct from `dataRevision`. Snapshot creation
  advances generation only; it does not commit data or advance revision.
- The Phase .5 snapshot profile is explicit and opt-in when parsing.
  Phase .5 restore rejects a Phase .4 profile instead of silently migrating
  it.
- The .6b adapter records the last confirmed committed revision only when
  SQLite is in autocommit. An in-transaction staged revision is not trusted;
  transaction rollback preserves the prior confirmed value.
- A SHA-256 digest of encrypted database bytes is stored only to recognize
  the last successfully returned exact snapshot image within the active
  session. A different digest is not interpreted as different logical data;
  it makes same-revision history unverifiable and causes rejection.
- The comparison state is volatile and session-scoped. It is not a persistent
  head or trusted monotonic counter.

## Explicit limitations and open risks

- **NoAntiRollback:** the .6b adapter rejects a known older snapshot while
  the session's in-memory comparison state remains trustworthy. A complete
  rollback of the encrypted database and all local comparison information
  cannot be reliably detected without an independent trusted freshness
  anchor. That anchor is explicitly excluded from the approved Offline-First
  evaluation. The remaining limitation is accepted for evaluation only and
  is not complete Anti-Rollback protection.
- HMAC proves integrity and key possession, not freshness, authorship by a
  particular application, or user/database ownership.
- The current snapshot metadata does not carry a history/branch ID or commit
  ancestry. The session policy rejects an unlinked higher revision and
  ambiguous same-revision candidates instead of inferring ancestry. A future
  HistoricalRestore must create a separate database with a new identity, new
  DEK, revision 1, and independent history; this is not implemented.
- TechnicalRecovery and HistoricalRestore are not public modes and cannot
  bypass NormalRestore.
- Emscripten MEMFS is volatile. A page reload starts with a fresh in-memory
  filesystem and no reactivated key state; persistent IndexedDB/worker/VFS
  coordination is not part of this candidate.
- JavaScript/WASM heap, SQLite caches, and temporary buffers are not
  guaranteed to be securely erased.
- The benchmark records RSS/heap/external/WASM values before and after each
  operation; it does not measure operation peak memory or establish a
  target-device memory budget. The maximum encrypted database input is
  bounded at 72 MiB.
- Build/runtime records identify OpenSSL 3.5.9 as the linked build source.
  The managed bridge does not export an OpenSSL runtime-version probe.

This is an isolated evaluation, not a security certification or production
approval. See
[Phase0442a6b_RestorePolicyProposal.md](Phase0442a6b_RestorePolicyProposal.md),
[SQLite_RestorePolicy.md](SQLite_RestorePolicy.md),
[SQLite_RollbackThreatModel.md](SQLite_RollbackThreatModel.md), and
[Phase0442a6b_AcceptanceMatrix.md](Phase0442a6b_AcceptanceMatrix.md) for the
approved session policy and remaining gates.

