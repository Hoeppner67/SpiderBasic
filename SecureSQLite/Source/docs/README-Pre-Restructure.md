# Historical README (before project-root cleanup)

This file is retained as a historical development record. Its paths and
commands describe the pre-reorganization layout and are not current
instructions. Use the [product README](../../README.md) and
[current development guide](../README.md) instead.

# SQLCipher WASM Evaluation

Independent evaluation area for Phase 0.4.1. Existing SecurityLibrary and SQL.js
files are not modified by this evaluation.

## SecureSQLite module documentation

The public SecureSQLite module API and developer guides are available offline
in the [bilingual HTML documentation](Documentation/index.html).

## Requirements

- Node.js 20 or newer (for the local smoke test and package tooling).
- Microsoft Edge for the manual browser test.
- PowerShell on Windows.

## Local setup

The browser application uses the checked-in files under `vendor/sqlcipher-wasm`
and makes no CDN, remote API, or cloud requests. To reproduce the pinned npm
package installation and refresh the lockfile:

```powershell
cd evaluation\sqlcipher-wasm
npm ci
```

The source package is installed at the fixed version in `package-lock.json`.
The browser consumes only the vendored ES module and its bundled WebAssembly.
The SHA-256 values for the vendored package files are recorded in
`vendor/SHA256SUMS.txt`.

## Run

Run the Node.js-only checks. `browser-flow.test.mjs` runs the browser test
logic with a small DOM shim; it is not an actual browser test:

```powershell
npm.cmd test
```

Start the manual Edge test application:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\Start-BrowserTest.ps1
```

The script serves this directory only at `http://127.0.0.1:41731/` and opens
the HTML test page. Keep the PowerShell window open while testing; press
Ctrl+C to stop the server. Exported test databases are downloaded by the
browser and are not persisted by this application.

The reproducible Node benchmark runs with `npm run benchmark`. With the local
server running, open
`http://127.0.0.1:41731/examples/browser/SQLCipher_Benchmark.html` for the
separate browser benchmark and random-source probe. It uses synthetic data,
can take several minutes, and may use substantial memory. See
`docs/Benchmarks.md` for methodology and measured results.

## Scope and evidence

This is an evaluation, not a production storage module. The browser test page
reports only checks that actually ran. A successful Node.js check is not a
browser result. The historical manual Edge and later headless results are
distinguished in the reports; checks not executed in a given run remain pending.
See `docs/Phase041_AcceptanceMatrix.md` and `docs/Phase041_Report.md`.

The library/security/API findings are in `docs/SQLCipher_Evaluation.md`,
`docs/SQLCipher_Dependencies.md`, `docs/SQLCipher_SecurityAssessment.md`,
`docs/SQLCipher_Architecture.md`, and `docs/SQLCipher_API_Compatibility.md`.
Benchmark evidence is tracked in `docs/Benchmarks.md`.

Phase 0.4.2 adds a separate compiled SpiderBasic bridge and SQLCipher test.
Build and manual Edge instructions, security limitations, and the actual
headless results are in `docs/SpiderBasic_SQLCipher_Integration.md` and
`docs/Phase042_Report.md`. This remains synthetic-data evaluation only.

Phase 0.4.3 adds a compiled compatibility suite and an extended `SQLite::`
API. See `docs/Phase043_Report.md`, `docs/SQLite_API_Reference.md`, and the
acceptance matrix for actual results, unsupported functions, and pending
verification. This does not grant production approval.

Phase 0.4.4.1 adds an isolated snapshot feasibility probe, not a production
export or persistence implementation. To run it manually in Edge, start:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\Start-BrowserTest.ps1 -StartPage 'examples/browser/Phase0441_SnapshotProbe.html'
```

The file to load is `examples\browser\Phase0441_SnapshotProbe.html`, via the
local server rather than directly as a file URL. It runs automatically with
synthetic data and can consume several hundred MiB. The separate ordinary
SQLite check requires a Node version with `node:sqlite` and `deserialize`
(tested with Node 24.18.0):

```powershell
node --test .\tests\phase0441-plain-engine.mjs
```

See `docs/Phase0441_Report.md` and `docs/Phase0441_AcceptanceMatrix.md` for
evidence, untested paths, and security blockers.

Phase 0.4.4.2 adds an isolated C-authorizer, passphrase, snapshot, and
IndexedDB prototype. The current recorded browser result is from integrated
VS-Code Chromium 150, not Edge. To run the probe manually in Edge, start:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\Start-BrowserTest.ps1 -StartPage 'examples/browser/Phase0442_SnapshotProbe.html'
```

The file to load is
`examples\browser\Phase0442_SnapshotProbe.html`, via the local server. The
build prerequisites and exact scope are in
`docs/Phase0442_Report.md`; the result and remaining blockers are in
`docs/Phase0442_AcceptanceMatrix.md`. This prototype does not grant production
approval or provide anti-rollback protection.

Phase 0.4.4.2a compares the available build branches and their provenance.
The inventory is in `docs/SQLCipher_BuildConsolidation.md`. An isolated
SQLCipher 4.20.0 candidate has been built and passed its Chromium snapshot
probe; its report, acceptance matrix, build manifest, and result are in
`docs/Phase0442a_Report.md`, `docs/Phase0442a_AcceptanceMatrix.md`,
`custom-build/phase0442a/build-manifest.json`, and
`tests/phase0442a-chromium-result.json`. This is not a production approval.

To run this specific candidate manually in Edge, start the local server with:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\Start-BrowserTest.ps1 -StartPage 'examples/browser/Phase0442_SnapshotProbe.html?candidate=phase0442a'
```

The file to load is `examples\browser\Phase0442_SnapshotProbe.html`; keep the
query parameter `?candidate=phase0442a` so the test selects the 4.20.0 build.

## Phase 0.4.4.2a.3b – isolated KeyManager stabilization

The `.3b` candidate hardens exclusive key ownership, restore and release
lifecycle transitions, shared-module failure handling, snapshot eligibility,
file ownership, and C/WASM boundaries. It remains an evaluation candidate and
is **not** approved for production. Phase 0.4.4.2a.4 is approved only for
isolated development with synthetic test data; this does not authorize
production use or Phase 0.4.4.2a.5.

The report, lifecycle description, acceptance matrix, and code review are in
`docs/Phase0442a3b_Report.md`, `docs/Phase0442a3b_Lifecycle.md`,
`docs/Phase0442a3b_AcceptanceMatrix.md`, and
`docs/Phase0442a3b_CodeReview.md`. The current consolidated result is
`tests/phase0442a3-browser-result.json`; detailed Edge DevTools results are in
the four `tests/phase0442a3*-edge-result.json` files. The original `.3`
report, matrix, and browser-result JSON are retained as historical records.

Verification:

- `npm.cmd test`: 25/25 Node tests passed.
- Integrated Chromium 150: 15/15 focused `.3b` checks passed.
- Microsoft Edge 158: 15/15 focused checks, 18/18 core checks, 12/12 snapshot
  checks, and 134/134 main SpiderBasic-suite checks passed.
- Two isolated builds produced identical bridge-object and module SHA-256
  hashes. Browser runs observed no external requests.

To run the focused headless Edge probe, execute from this directory:

```powershell
node .\custom-build\tests\phase0442a3-edge-probe.mjs
```

For a manual browser run, start the local browser test server with:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\Start-BrowserTest.ps1 -StartPage 'examples/browser/Phase0442a3_KeyManagerTest.html'
```

The file to load is
`examples\browser\Phase0442a3_KeyManagerTest.html`. It runs the focused
KeyManager/lifecycle probe against the local `.3b` candidate.

## Phase 0.4.4.2a.4 - authenticated snapshots

This isolated phase authenticates the complete encrypted SQLCipher database
file with an HKDF-SHA-256-derived HMAC-SHA-256 key. Restore verifies the
authentication tag before writing the database to WASM FS or opening SQLCipher.
The evaluation uses synthetic data only. It does not grant production
approval; anti-rollback protection is not implemented.

The nine phase documents are:
`docs/SQLite_SnapshotAuthentication.md`,
`docs/SQLite_SnapshotFormat.md`,
`docs/SQLite_SnapshotKeyDerivation.md`,
`docs/SQLite_SnapshotVerification.md`,
`docs/SQLite_SnapshotThreatModel.md`,
`docs/SQLite_SnapshotAuthenticationTests.md`,
`docs/Phase0442a4_AcceptanceMatrix.md`,
`docs/Phase0442a4_Report.md`, and the updated
`docs/Benchmarks.md`. Machine-readable browser evidence is in
`tests/phase0442a4-edge-result.json` and
`tests/phase0442a4-chromium-result.json`.

To run the manual browser application, start the local server with:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\Start-BrowserTest.ps1 -StartPage 'examples/browser/Phase0442a4_SnapshotAuthenticationTest.html'
```

The file to load is
`examples\browser\Phase0442a4_SnapshotAuthenticationTest.html`. The page uses
synthetic SQLCipher databases and includes reference checks, tamper rejection,
restore checks, and six benchmark sizes. It can use substantial memory; the
reported JavaScript heap deltas are not peak-memory measurements.

Current verification: `npm.cmd test` passed 38/38; Phase `.4` passed 10/10
in integrated Chromium 150 and Edge 158; the focused `.3b` Edge and Chromium
probes each passed 15/15. Edge regressions passed 18 core checks, 12 snapshot
checks, and 134 main SpiderBasic checks plus five supporting suites. Browser
runs recorded no external requests. See the acceptance matrix and report for
limitations and exact evidence.

## Phase 0.4.4.2a.5 - database identity and atomic data revision

The isolated Phase `.5` candidate stores a random 16-byte identity and a
bounded data revision in a protected STRICT SQLite metadata table. The C
bridge uses `SQLITE_ENABLE_PREUPDATE_HOOK` to track row changes and stages one
revision increment inside the same outer transaction before commit. Savepoints,
statement failures, actual schema changes, rollback, and revision exhaustion
are covered by the focused Node regressions. Phase `.5` snapshots authenticate
the identity and revision and restore only after profile, HMAC, metadata,
integrity, and ownership checks. Authenticated Phase `.4` snapshots are
intentionally rejected by Phase `.5`; there is no implicit migration.

Build instructions, revision semantics, security boundaries, test counts, and
the current completion recommendation are in
`docs/Phase0442a5_Report.md` and `docs/Phase0442a5_AcceptanceMatrix.md`.
Independent build hashes are recorded in
`tests/phase0442a5-build-result.json`; actual Edge results are in
`tests/phase0442a5-edge-result.json`. The separate test-only C fault-injection
build and its four regression tests are described in the report. To run the
manual browser test, start the local server with:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\Start-BrowserTest.ps1 -StartPage 'examples/browser/Phase0442a5_DatabaseIdentityTest.html'
```

The file to load is
`examples\browser\Phase0442a5_DatabaseIdentityTest.html`. It runs against the
local single-file WASM module and synthetic data only. The current browser
storage is Emscripten MEMFS: a full page reload initializes an empty filesystem;
this phase does not add durable browser storage or worker/VFS integration.
Phase `.5` QA is complete for the isolated evaluation candidate. This does not
authorize production use, migration, or Phase `.6`.

## Phase 0.4.4.2a.6 - consolidated verification

The Phase .6 consolidation runs the Phase .5 candidate through a relational
end-to-end flow with synthetic data. The implementation and evidence are
documented in `docs/Phase0442a6_Report.md` and the 38-row
`docs/Phase0442a6_AcceptanceMatrix.md`. The latest full Node suite passed
54/54 tests; the actual Microsoft Edge 158 DevTools run passed 9/9 checks
without external requests. Its result and candidate hash are recorded in
`tests/phase0442a6-edge-result.json`.

For a manual browser run, start the local server with:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\Start-BrowserTest.ps1 -StartPage 'examples/browser/Phase0442a6_ConsolidatedIntegrationTest.html'
```

The file to load is
`examples\browser\Phase0442a6_ConsolidatedIntegrationTest.html`, via the local
server. It loads the Phase .5 candidate and uses synthetic data only. It
exercises encrypted database lifecycle, identity/revision, relational writes,
savepoints, snapshot authentication/restore, and the documented NoAntiRollback
behavior. Integrated Chromium, fresh Phase .6 clean builds, the historical
SpiderBasic suites against this candidate, and quantitative performance/
memory measurements remain unexecuted. The consolidation is not a production
approval and does not authorize Phase 0.4.4.3.

## Phase 0.4.4.2a.6b - approved session-scoped NormalRestore

The user approved a fully local restore policy for isolated synthetic-data
evaluation. NormalRestore rejects known stale revisions and generations using
private in-memory session comparison state, verifies exact known encrypted
database bytes for equal revisions, and transfers the key only after
authentication, identity/revision, integrity, and lifecycle checks. A higher
snapshot generation cannot legitimize an older revision. TechnicalRecovery
and HistoricalRestore remain unimplemented and are not caller-accessible.

This detector does not survive a full rollback of all local data and
comparison information. That NoAntiRollback limitation is explicitly
accepted for evaluation only and is not complete Anti-Rollback protection or
production approval. HistoricalRestore is reserved for a future phase and
must create a separate database with a new identity, DEK, history, and
revision 1.

Restore semantics, threat boundaries, and regressions are documented in
`docs/SQLite_RestorePolicy.md`,
`docs/SQLite_RollbackThreatModel.md`,
`docs/SQLite_RestoreRevisionSemantics.md`,
`docs/SecurityLibrary_OpenSecurityTasks.md`, and
`docs/SecurityLibrary_RegressionMatrix.md`. The phase report/matrices and
machine-readable post-change evidence are in `docs/Phase0442a6b_Report.md`,
`docs/Phase0442a6b_AcceptanceMatrix.md`, and
`tests/phase0442a6b-restore-result.json`. Phase .6b remains synthetic-data
evaluation only.

Phase 0.4.4.3.1 holds the analysis and implementation boundaries for
encrypted snapshot file import/export. It has no implementation changes.
The architecture and concepts are in `docs/SQLite_EncryptedImportExportArchitecture.md`,
`docs/SQLite_SnapshotFileFormat.md`, `docs/SQLite_FileExportConcept.md`,
`docs/SQLite_FileImportConcept.md`, `docs/SQLite_HistoricalRestoreConcept.md`,
`docs/SQLite_BackupPackageConcept.md`, `docs/SQLite_ImportExportAPIProposal.md`,
`docs/SQLite_ImportExportThreatModel.md`, and
`docs/SQLite_ImportExportTestPlan.md`. The phase report is
`docs/Phase0443_1_Report.md`.

Phase 0.4.4.3.2 now contains an isolated snapshot-file-export implementation
under `src/phase0443_2/`, browser test application
`examples/browser/Phase0443_2_FileExportTest.html`, focused Node export tests,
and `docs/Phase0443_2_Report.md`. Public PBI modules, import, historical
restore and backup packages remain unchanged.

Phase 0.4.4.3.2b adds the practical Edge download verification:
`docs/Phase0443_2b_Report.md`,
`docs/Phase0443_2b_AcceptanceMatrix.md`,
`docs/Phase0443_2b_ManualDownloadTest.md`,
`scripts/verify-exported-snapshot.mjs`, and
`tests/phase0443_2b-edge-download-result.json`.

Phase 0.4.4.3.3 adds the isolated snapshot file import:
`src/phase0443_3/snapshot-file-importer.mjs`,
`examples/browser/Phase0443_3_FileImportTest.html`,
`docs/Phase0443_3_Report.md`, and
`docs/Phase0443_3_AcceptanceMatrix.md`. It reuses NormalRestore and does not
implement historical restore or public PBI import APIs.

Phase 0.4.4.3.4 implements isolated HistoricalRestore under
`src/phase0443_4/` and `dist/phase0443_4/`. The implementation uses
`sqlite3_backup` and creates a new identity, DEK, revision 1 and independent
snapshot history. It does not change public PBI modules or NormalRestore.

Phase 0.4.4.M documents the Node and Edge memory baseline, 64-MiB
snapshot/Blob matrix, repeated resource-cycle test and IndexedDB memory
requirements. No memory architecture or PBI changes were implemented.

Phase 0.4.4.4 provides the final snapshot architecture assessment,
A1/A2/B1 browser roundtrip and four known-key cross-candidate restores.

Phase 0.4.4.3.5b adds final artifact verification, backup fault injection,
temporary key-scope tests and the target-NormalRestore Edge check. Remaining
full consolidated cross-HMAC and 64-MiB memory matrices are explicitly open or
deferred.

Phase 0.4.5.1 defines the IndexedDB persistence architecture and its five
Object Stores. An isolated Edge probe verified strict durability, CAS, Uint8Array
snapshot storage and page reload persistence; no storage engine or PBI API was
implemented.

Phase 0.4.4.3.5 consolidates and reviews the import/export and historical
components against `dist/phase0443_5/sqlcipher.mjs`. Key duplication is
purpose-scoped to HistoricalRestore, the C backup bridge is marked and
isolated, and the shared file-operation conflict matrix is documented.

Phase 0.4.5.1 defines the IndexedDB persistence architecture and stores
five Object Store definitions, binary snapshot format, CAS and commit protocol.
It contains no production storage engine or PBI changes.

Phase 0.4.5.2 implements the isolated IndexedDB storage engine with five stores,
Uint8Array data, CAS commits and reload persistence. It does not integrate
SQLCipher persistence or add public PBI APIs.

## Phase 0.4.5.2b – IndexedDB validation

The isolated IndexedDB validation report and 48-item acceptance matrix are in
`docs/Phase0452b_Report.md` and `docs/Phase0452b_AcceptanceMatrix.md`. The
browser app to load through the local server is
`examples/browser/Phase0452b_IndexedDBValidationTest.html`; it is a test
fixture, not a production feature. Direct Chromium evidence, limitations,
fault matrix, two-tab CAS, ownership, restart/crash status, and performance
measurements are linked from the report. The Node suite passed 87/87 after the
final engine fix. The app full run did not produce a completed report; Edge,
real quota, browser restart, and process-abort evidence remain blocked.
Phase 0.4.5.3 is not recommended for release.

## Phase 0.5.0 – SpiderBasic module integration

The persistent, password-protected module is available to SpiderBasic as the
new asynchronous `SecureSQLite` module in `spiderbasic/SecureSQLite.pbi`
(`SQLite.pbi` is unchanged). It exposes create/unlock, parameterised SQL,
commit, lock/release, password change and the backup export, validation and
import implemented in Phase 0.4.7; backup import is restricted to empty
storage namespaces. See `docs/SecureSQLite_API_Reference.md`,
`docs/Phase050_SpiderBasicIntegration.md` and `docs/Phase050_TestReport.md`.

Build and run the compiled SpiderBasic 4.00 core evidence (64-MiB bridge,
SQLite end-to-end, multi-tab, PBKDF2 with 600,000 iterations) in Microsoft
Edge:

```powershell
npm.cmd test
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\Build-Phase050.ps1
node .\tests\phase050-spiderbasic-runner.mjs
```

For a manual run, load `dist\phase050\Phase050_IntegrationTest.html` through
the local server:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\Start-BrowserTest.ps1 -StartPage 'dist/phase050/Phase050_IntegrationTest.html#scenario=e2e&db=manual-0050'
```

The current result is 104/104 Node tests (99 regression tests plus 5 new
bridge tests) and a passing compiled Edge run. This is synthetic-data
development evidence only and not a production approval.

## Phase 0.5.1 – API acceptance and module delivery

Phase 0.5.1 completes the async public API, reports current/persistent session
state, defines SQL transaction versus IndexedDB commit boundaries, exercises
commit-outcome resolution through the compiled API, and supplies four
standalone SpiderBasic examples. The ready-to-use package is built under
`dist\phase051\package`; it contains only the PBI, runtime module closure,
SQLCipher/WASM asset, examples, documentation, and dependency notices. The
package build removes internal test hooks and emits `.js` ES modules for IDE
server MIME compatibility. Packaged examples load the bridge from the
package-relative `secure-sqlite/` directory; keep them under
`examples\spiderbasic\` when running them directly.

See [`SecureSQLite_GettingStarted.md`](docs/SecureSQLite_GettingStarted.md),
[`SecureSQLite_Examples.md`](docs/SecureSQLite_Examples.md),
[`Phase051_APIAcceptance.md`](docs/Phase051_APIAcceptance.md), and
[`Phase051_TestReport.md`](docs/Phase051_TestReport.md). Build the compiled
integration scenarios, compile the four examples from the copied package, and
run Edge validation with:

```powershell
node --test tests\*.test.mjs
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\Build-Phase051.ps1
node .\tests\phase050-spiderbasic-runner.mjs
```

Phase 0.5.1 passed with 106/106 Node tests and a passing Microsoft Edge 158
compiled-browser run, including bridge, SQLite E2E, reload/restart,
transactions, commit resolution, multi-tab, PBKDF2 and package-smoke checks.
The IDE F5 run was not executed; load
`dist\phase051\package\examples\spiderbasic\SecureSQLite_Basic.sb` in
SpiderBasic 4.00 for that remaining manual check. See the acceptance and test
reports for scope and hashes. This is synthetic-data development work, not
production approval.

## Phase 0.6.0 reference application

Phase 0.6.0 added the stand-alone SpiderBasic project
`..\..\Demo\SecureSQLite_Notes\` (a notes application built only on the public
`SecureSQLite.pbi` API and the unchanged Phase 0.5.1 package; the module itself
is not modified). Build, run and Edge validation:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\Build-Phase060.ps1
node .\tests\phase060-notes-runner.mjs
npm.cmd test
```

It passed 28/28 Microsoft Edge 158 application checks and the unchanged Node
suite (106/106). Some storage faults were simulated in the module test tree and
are labelled as such. The IDE F5 run could not be executed because the desktop
was locked; it is documented as a limitation. See
[`Phase060_NotesApplication.md`](Phase060_NotesApplication.md),
[`Phase060_TestReport.md`](Phase060_TestReport.md) and
[`Demo/SecureSQLite_Notes/SecureSQLite_Notes_README.md`](../../Demo/SecureSQLite_Notes/SecureSQLite_Notes_README.md).
Synthetic data only; no
production approval.
