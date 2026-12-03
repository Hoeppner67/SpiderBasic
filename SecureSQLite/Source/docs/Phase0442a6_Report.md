# Phase 0.4.4.2a.6 - Consolidation and Verification Report

## Status and recommendation

**Status: NOT COMPLETE. Do not approve the phase or begin Phase 0.4.4.3.**

Phase .6b has now reactivated the pinned compiler, produced two independent
clean builds, rerun the C fault-injection suite, measured performance, repeated
the real-browser reload check, and run a SpiderBasic-initiated Phase .5
scenario. The integrated Chromium harness and historical SpiderBasic suites
against Phase .5 remain unexecuted/blocked. The subsequent .6b work implements
session-scoped rejection of known stale snapshots; full-local-reset
NoAntiRollback remains unaddressed. The detailed current status is in
[`Phase0442a6_AcceptanceMatrix.md`](./Phase0442a6_AcceptanceMatrix.md).

This report concerns the isolated evaluation candidate only. No library
versions, vendor files, or public `SQLite.pbi` interfaces were changed. Tests
use synthetic values. No production approval is implied.

## 1. Component and interface inventory

| Component | Responsibility and boundary |
|---|---|
| `src/phase0442a5/sqlcipher-adapter.mjs` | Database lifecycle, serialized operations, identity/revision verification, snapshot locking, restore gates, resource ownership. |
| `src/phase0442a5/phase0442a5-database.mjs` | Adapts the common database/query wrapper to the managed C prepare/step/finalize route and SQLite error codes. |
| `src/phase0442a5/key-manager.mjs` | Owns key references, transfer/release state, HKDF/HMAC operations, and fail-closed key lifecycle. |
| `src/phase0442a5/wasm-key-transfer.mjs` | Copies a 32-byte raw key into WASM memory, calls the C key bridge, and wipes the live view. |
| `src/phase0442a4/snapshot-format.mjs` | Encodes/parses the fixed header, bounds and profile flags; Phase .5 parsing is opt-in. |
| `src/phase0442a4/snapshot-authenticator.mjs` | Authenticates the full snapshot header and encrypted database bytes; owns and wipes temporary copies. |
| `custom-build/phase0442a5-bridge.c` | Managed SQLite handles, C authorizer, metadata operations, preupdate/schema tracking, statement savepoints, revision staging, snapshot lock. |
| `custom-build/build-phase0442a5.sh` | Builds the isolated single-file web/WASM candidate with pinned options and a bounded export list. Fault injection is excluded unless a separate test-build flag is explicitly enabled. |
| `src/phase0442a6/consolidated-integration.mjs` | Shared synthetic relational end-to-end scenario; used by Node and the browser page. |
| `examples/browser/Phase0442a6_ConsolidatedIntegrationTest.html` | Local browser entry point; no external resources are required. |

### Internal C/WASM ABI

The symbols below are internal bridge calls used by the Phase .5 adapter. They
are not a new public SpiderBasic API. C functions return SQLite result codes
unless noted; JavaScript wrappers translate failures into explicit adapter or
database errors.

| Export | Parameters / result | State, ownership, and caller |
|---|---|---|
| `phase0442a5_open_new` | UTF-8 filename, `sqlite3 **`, `uint32_t *handle` | Opens an exclusive managed DB; adapter owns the output handle and connection. |
| `phase0442a5_open_existing` | UTF-8 filename, `sqlite3 **`, `uint32_t *handle` | Opens an existing managed connection; adapter re-applies key and validates state. |
| `phase0442a5_apply_raw_key` | handle, key pointer, length (exactly 32) | Before authorizer installation; bridge wipes its SQLCipher raw-key formatting buffer. |
| `phase0442a5_initialize` | handle, identity pointer, length (exactly 16) | Creates the metadata table and initial row; used only on newly keyed DBs. |
| `phase0442a5_install_authorizer` | handle | Enables foreign keys, validates the exact metadata schema, installs authorizer and preupdate hook. |
| `phase0442a5_read_metadata` | handle, output identity pointer, output `int64_t` revision pointer | Reads and validates the singleton; adapter owns and wipes its output buffer. |
| `phase0442a5_prepare` | handle, SQL pointer/byte count, statement output, tail output | Authorizer checks SQL during prepare; bridge tracks control/savepoint state and owns per-statement metadata. |
| `phase0442a5_step` | handle, statement pointer | Executes through private statement savepoints; stages revision at the outer commit boundary. |
| `phase0442a5_finalize` | handle, statement pointer | Rolls back unfinished private statement work if needed, finalizes, and releases tracking state. |
| `phase0442a5_transaction_state` | handle; SQLite transaction state or `-1` | Adapter uses it to reject unsafe snapshot states. |
| `phase0442a5_open_statement_count` | handle; count or `-1` | Adapter uses it to reject snapshots with active statements. |
| `phase0442a5_snapshot_begin` | handle, identity output, revision output | Requires autocommit, no statements/savepoints, and no active snapshot; opens a read transaction. |
| `phase0442a5_snapshot_end` | handle | Ends the read snapshot with rollback; does not change data revision. |
| `phase0442a5_close` | handle | Closes and unregisters a managed connection; refuses while snapshot lock is active. |

`phase0442a5_test_inject_fault` exists only in a separate test build and is
absent from the normal candidate. The current candidate's required exports,
SQLite options, runtime versions, and fault-hook boundary are verified in the
Edge and Node runs.

## 2. Identity, metadata, and revision semantics

The protected table is `main.__phase0442a5_meta`, created as a STRICT
single-row table. Its schema fixes `id=1`, `schema_version=1`, a BLOB identity
of exactly 16 bytes, and an integer revision in
`1..Number.MAX_SAFE_INTEGER`. On open, the C bridge compares the stored schema
definition to the exact expected definition, rejects dependent indexes or
triggers, and validates row count, types, lengths, and ranges.

The database identity is generated for a new database, stored inside the
encrypted database, and checked again on reopen and restore. Ordinary SQL may
not read or mutate the reserved table. The SQLite authorizer denies unknown
actions, restricted PRAGMAs, `ATTACH`/`DETACH`, and metadata-object DDL; it
allows `sqlite_schema` reads under its general READ policy. Internal metadata
privilege is C-only and scoped to individual operations. It is not a security
boundary against arbitrary compromised same-origin JavaScript.

Preupdate events on `main` and actual main schema-version changes mark a data
transaction dirty. Successful effective autocommit changes advance revision
once. Multiple effective changes within an explicit outer transaction advance
it once at the outer commit. Reads, no-op/zero-row writes, ineffective DDL,
snapshots, and rolled-back work do not advance it. The revision is staged in
the same SQLite transaction immediately before the actual outer commit.
Failed statements use a private savepoint so partial effects (including
`ON CONFLICT FAIL`) are rolled back before returning the error. A full rollback
reverts both data and staged revision. Revision exhaustion blocks the commit.

Nested savepoints are tracked in SQLite LIFO order. `ROLLBACK TO` restores the
prior dirty/revision state and retains the named savepoint; `RELEASE` removes
the named savepoint and its nested entries. Releasing an outermost savepoint
commits its own transaction but does not commit an enclosing `BEGIN`.

## 3. Snapshot format and security boundary

The snapshot header is 56 bytes followed by the encrypted SQLCipher database
and a 32-byte HMAC-SHA-256. Header flags `0` select the Phase .4 profile; `1`
selects the Phase .5 profile and is accepted only with explicit opt-in. Other
values are rejected. Phase .5 HMAC binds the canonical header, database
identity, snapshot generation, data revision, and complete encrypted database
bytes. Snapshot creation increments generation only, not data revision.

The adapter permits snapshot creation only for an exclusive managed
connection in autocommit with no active statements/savepoints, DELETE journal
mode, and no `-journal`, `-wal`, or `-shm` sidecar. C begins a read snapshot
and provides identity/revision while the encrypted file is copied; the read
lock is released before asynchronous HMAC work. Restore verifies the profile
and authentication before import, then checks identity/revision, database
integrity, and resource ownership before transferring the key/session.
Phase .5 rejects the Phase .4 profile rather than silently migrating it.

**Confirmed security finding (MEDIUM):** this pre-.6b candidate accepted an
older valid snapshot. The approved .6b NormalRestore policy now rejects known
older revisions within the active session, but it does not survive a full
rollback of the database and all local comparison state. This remaining
NoAntiRollback limitation is not an HMAC failure and is accepted only for the
isolated evaluation, not as technical Anti-Rollback protection or production
risk acceptance. See the updated .6b report and rollback threat model.

Other boundaries: Emscripten MEMFS is volatile, a page reload starts with a
fresh in-memory filesystem, persistent IndexedDB/worker/VFS coordination is
not implemented here, JavaScript/WASM memory is not guaranteed securely
erased, and crash/host-filesystem partial-write behavior is not established.

## 4. Build and artifact evidence

The Phase .5 candidate uses pinned SQLCipher 4.20.0 community
(`355d4db92d3404e71faa8088d071a71d767807f4`), SQLite 3.54.1, OpenSSL 3.5.9,
and Emscripten 7.0.1 (`ac0578743420bcbe9a4f77d0b6599c25f8d43702`). It enables
the codec/OpenSSL integration, `SQLITE_TEMP_STORE=2`,
`SQLITE_ENABLE_PREUPDATE_HOOK`, SQLCipher extra-init/shutdown hooks,
math/percentile functions, and thread safety. The Emscripten output is a
modularized web-only `SINGLE_FILE` module with embedded WASM.

The .6b build recovery and fresh build evidence are documented in
[`Phase0442a6b_Report.md`](./Phase0442a6b_Report.md) and
[`phase0442a6b-build-result.json`](../tests/phase0442a6b-build-result.json).
The existing SDK was activated from its installed path; the pinned Emscripten
7.0.1 was used, not the Nix 4.0.12 alternative. Two independent builds
produced matching final JavaScript and embedded-WASM hashes. Raw intermediate
objects differ, but complete textual LLVM IR becomes identical after
normalizing distinct output/cache paths; the difference is debug metadata,
not observed code-generation divergence. The candidate tested in Node and
browsers is byte-identical to both clean-build outputs:

- Candidate `dist/phase0442a5/sqlcipher.mjs`: SHA-256
  `debff2e5f46fe5ba94273a04d27f8e9de6681a751eaf108acc772af65d3043b3`
- Embedded WASM (independently extracted and validated, 3,214,248 bytes): SHA-256
  `2c3bd8d4b532a335a71005dbff9d3ac35da906d8a4033ec337bda4332b6f8655`
- Historical clean-build report:
  [`phase0442a5-build-result.json`](../tests/phase0442a5-build-result.json)

The pinned build options, input hashes, both clean-build locations, and the
test-only fault build are recorded in the .6b build manifest.

## 5. Regression and browser results

### Node

The current command `npm.cmd test` completed with **54 tests passed, 0 failed,
0 skipped**. This includes the new consolidated integration test and existing
Phase .4 snapshot/authentication and Phase .5 identity/revision regressions.
Expected SQLCipher HMAC error diagnostics appeared during negative
authentication tests; they were not test failures. A separate fresh test-only
C fault-injection build passed **4/4**, covering metadata-read failure,
revision staging, commit failure after staging, and statement rollback failure
followed by close/reopen. The fault hook remains absent from the normal
candidate.

### Actual browser

Microsoft Edge **158.0.4370.45**, Windows, headless Edge DevTools Protocol,
was run against the local Phase .6 page and the actual Phase .5 candidate.
The run completed **10/10 checks, 0 failed, 0 skipped**, with **0 external
requests**. It verified the module/export boundary, encrypted database
creation, SQLite/SQLCipher and preupdate compile option, relational
parameterized writes, Unicode/BLOB, foreign-key rejection, nested savepoint
rollback, revision changes, repeated snapshot generation, HMAC tampering
rejection, close/reopen, restore, older valid snapshot behavior, and three
create/release resource cycles. Runtime versions were SQLite 3.54.1 and
SQLCipher 4.20.0 community.

The browser result is not a Node DOM-shim result. The actual reload probe
verified a fresh MEMFS and zero key/database state after reload. Integrated
Chromium could not be reached through the integrated-browser CDP connection
and was not executed.

- Current result:
  [`phase0442a6-edge-result.json`](../tests/phase0442a6-edge-result.json)
- Browser page:
  [`Phase0442a6_ConsolidatedIntegrationTest.html`](../examples/browser/Phase0442a6_ConsolidatedIntegrationTest.html)
- Shared scenario:
  [`consolidated-integration.mjs`](../src/phase0442a6/consolidated-integration.mjs)

### SpiderBasic

An isolated SpiderBasic 4.00 application initiated the Phase .5 adapter's
consolidated scenario in an actual Edge browser and passed **10/10**, including
the reload test. This confirms a SpiderBasic-originated call path to the
candidate but does not exercise the historical public `SQLite.pbi` API.

The historical 134-case main suite and five supporting suites remain blocked
as evidence against Phase .5 because that public synchronous wrapper is not
integrated with the asynchronous .5 adapter. Their historical `.3` results
are not counted for this candidate.

### Performance and memory

Five-repeat measurements after one warm-up are recorded in
[`phase0442a6b-performance-result.json`](../tests/phase0442a6b-performance-result.json).
At 64 MiB payload, median snapshot/HMAC-create/HMAC-verify/restore times were
1380.846/131.795/133.104/1327.871 ms. The 100-autocommit-write median was
39.718 ms versus 1.626 ms for 100 writes in one transaction. These are not a
controlled revision-overhead comparison.

RSS/heap/external/WASM memory was sampled before and after operations, not as
an operation peak. Sampled RSS ranged from 87,695,360 to 568,397,824 bytes;
WASM memory remained 16,777,216 bytes.

## 6. Changed files and fixes

Phase .6 source/test artifacts:

- `src/phase0442a6/index.mjs`
- `src/phase0442a6/consolidated-integration.mjs`
- `tests/phase0442a6-consolidated.test.mjs`
- `tests/phase0442a6-browser.mjs`
- `examples/browser/Phase0442a6_ConsolidatedIntegrationTest.html`
- `custom-build/tests/phase0442a3-edge-probe.mjs`
- `tests/phase0442a6-edge-result.json`
- `examples/spiderbasic/Phase0442a6b_SpiderBasicIntegrationTest.sb`
- `examples/spiderbasic/phase0442a6b-spiderbasic-bridge.js`
- `scripts/Build-Phase0442a6bSpiderBasic.ps1`
- `tests/phase0442a6b-build-result.json`
- `tests/phase0442a6b-edge-result.json`
- `tests/phase0442a6b-spiderbasic-edge-result.json`
- `tests/phase0442a6b-vivaldi-attempt.json`

Documentation updated/added in this closeout:

- `docs/SQLite_SnapshotFormat.md`
- `docs/SQLCipher_Architecture.md`
- `docs/Phase0442a6_Report.md`
- `docs/Phase0442a6_AcceptanceMatrix.md`
- `docs/Phase0442a6b_Report.md`
- `docs/Phase0442a6b_AcceptanceMatrix.md`
- `docs/Phase0442a6b_RestorePolicyProposal.md`
- `docs/SQLite_SnapshotThreatModel.md`
- `docs/SQLCipher_BuildConsolidation.md`
- `README.md`

The snapshot-format documentation now accurately states that flags `0` and
`1` are Phase .4 and opt-in Phase .5 profiles respectively, and explains the
NoAntiRollback limitation. The later .6b implementation changes only the
isolated adapter's internal session comparison; it does not change public
interfaces or snapshot format.

## 7. Remaining work and release decision

The user has approved the isolated .6b restore policy. Its NormalRestore
implementation and post-change validation are recorded in
`Phase0442a6b_Report.md`. Full-local-reset NoAntiRollback remains accepted for
evaluation only; the integrated Chromium result remains unexecuted, and the
134-case SpiderBasic main suite plus five supporting suites remain unverified
against Phase .5.

**Recommendation: hold Phase .6; do not mark complete, do not approve for
production, and do not start Phase 0.4.4.3 without explicit user release.**
