# SecurityLibrary Open Security Tasks - Isolated Evaluation

This scoped task list records the current Phase .6b boundary. It is not a
production checklist or approval.

| Status | Task | Notes |
|---|---|---|
| CONCEPT COMPLETE | Encrypted snapshot file export/import | Format, browser API, lifecycle, security and test concept documented in the Phase 0.4.4.3.1 report. No implementation. |
| CONCEPT COMPLETE | Historical restore design | New identity, DEK, revision 1 and controlled backup-transfer approach documented; native exports remain unverified. |
| CONCEPT COMPLETE | Backup-package boundary | Password/recovery packages explicitly deferred to a later architecture. |
| IMPLEMENTED, ISOLATED | Authenticated snapshot file export | Browser Blob/Object-URL/Job implementation in `src/phase0443_2`; PBI modules unchanged. |
| PASS | Actual browser download file | Edge 158.0.4370.45 downloaded and verified 20.568-byte `.sbsnap`; independent SHA/structure pass. |
| PASS | Actual browser file import | Edge 158.0.4370.45 downloaded and selected the `.sbsnap` file; NormalRestore, Unicode, BLOB, FK and Integrity passed. |
| PASS | HistoricalRestore copy | sqlite3_backup C feasibility and Edge historical target passed; current DB remained unchanged. |
| NOT STARTED | Snapshot file export implementation | Requires .3.2 approval and browser/download E2E evidence. |
| NOT STARTED | Controlled snapshot file import implementation | Requires .3.3 approval and independent browser tests. |
| NOT STARTED | Native historical database recreation | Requires .3.4 approval and verified SQLCipher backup/key exports. |
| NOT STARTED | Password/recovery backup package | Requires password and recovery key architecture. |
| PASS | Reject known stale NormalRestore revisions in an active session | Uses private volatile comparison state and checks revision before WASM filesystem import. |
| PASS | Reject higher-generation snapshots with older revisions | Revision decision precedes generation acceptance. |
| PASS | Reject candidate generations not confirmed by the active session | Snapshot metadata cannot advance the trusted session counter. |
| PASS | Fail closed on ambiguous same-revision snapshot images | Different encrypted bytes are treated as unverifiable, not as logical inequality. |
| PASS | Preserve key/comparison state after ordinary rejected restores | HMAC, identity, stale, and ambiguity cases have focused regression tests. |
| ACCEPTED LIMITATION | Detect full rollback of all local database and comparison state | Not reliably detectable without an excluded external freshness anchor. Accepted for this synthetic evaluation only. |
| PASS | Phase 0.5.0 compiled SpiderBasic 4.00 core evidence | 64-MiB bridge, 25-MiB SQLite end-to-end, multi-tab and PBKDF2 600,000 iterations passed in Edge 158 through `SecureSQLite.pbi`; see `Phase050_TestReport.md`. Backup import is limited to empty namespaces; replacing existing data is not implemented. |
| PASS | Phase 0.5.1 API acceptance and package delivery | 106/106 Node tests; SpiderBasic 4.00 compiled API/transaction/ResolveCommit checks; Edge 158 bridge, 25-MiB E2E, reload/restart, multi-tab, PBKDF2 and package-relative bridge smoke passed. IDE F5 was not run and is documented as a limitation in `Phase051_TestReport.md`. |
| PASS (baseline) | Phase 0.6.0 reference application (SecureSQLite_Notes) | Stand-alone SpiderBasic 4.00 notes project on the public API: persistent commit states, ResolveCommit semantics, idle/manual lock with verified closure, password change, encrypted backup/restore into empty namespaces. 28/28 Edge 158 checks and 106/106 Node tests; storage faults were simulated. IDE F5 was not run (locked desktop); see `Phase060_TestReport.md`. |
| IMPLEMENTED, AWAITING PHASE 0.9.0 VALIDATION | Read-only namespace inspection | `StartInspect(DatabaseName)` uses namespace enumeration and a read-only IndexedDB transaction; it returns EMPTY/PRESENT/INCOMPLETE, while storage faults fail the job as ERROR. It does not derive keys or decrypt SQLite. The Notes startup path now uses this API; final RC evidence is in `Phase090_RC1_TestReport.md`. |
| OPEN (release gate) | Dependency security updates | The packaged runtime's exact SQLCipher/SQLite/OpenSSL versions and the applicability of relevant advisories must be recorded before release; see `SQLCipher_SecurityAssessment.md`. |
| NOT IMPLEMENTED | TechnicalRecovery | Must not bypass NormalRestore; requires future explicit recovery design. |
| NOT IMPLEMENTED | HistoricalRestore | Must create new database identity, DEK, history and revision 1; future phase only. |
| BLOCKED | Full legacy SpiderBasic 134-case main suite and five supporting suites against Phase .5 | Public synchronous wrapper is not the asynchronous candidate API. |
| BLOCKED | Integrated Chromium and Vivaldi CDP candidate runs | Integrated Chromium did not reach candidate navigation; Vivaldi 8.3.4191.47 timed out before navigation, so no checks ran. |
| OUT OF SCOPE | Production persistent storage, external freshness anchor, production approval | No production data or real personal data is used. |
| BLOCKED | Phase 0.4.5.2b Edge, full browser restart, real quota and process-abort evidence | See `Phase0452b_AcceptanceMatrix.md`; carry process-abort/restart to Phase 0.4.5.6. |
| DEFERRED | Phase 0.4.5.2b performance min/median/max samples | Only medians were retained from three integrated Chromium repetitions. |
| FIXED, ISOLATED | Phase 0.4.5.2c repeated-op metadata check | `previousDataRevision` is persisted and compared; targeted Chromium repro/regression and Node 87/87 pass. |
| OPEN FIXTURE | Phase 0.4.5b browser ownership app case | Existing helper still commits a newly constructed snapshot instead of the view under test. Direct targeted Chromium calls to both engine APIs passed, but the requested fixture correction remains blocked. |
| DEFERRED | Original browser ownership fixture | The user accepted 0.4.5.2c for isolated 0.4.5.3 development and transferred the blocked fixture to Phase 0.4.5.6; no permission restriction was bypassed. |
| BLOCKED | Phase 0.4.5.3 NormalRestore after page reload | Existing NormalRestore requires a closed source session and private volatile comparison state, which reload loses; a safe approved bootstrap is needed. See `Phase0453_Report.md`. |
| OPEN | Phase 0.4.5.3 prepared versus confirmed generation | Existing adapter advances generation on snapshot creation; after a failed storage commit the next generation conflicts with the persistent head. |

See [Phase0442a6b_Report.md](Phase0442a6b_Report.md),
[Phase0442a6b_AcceptanceMatrix.md](Phase0442a6b_AcceptanceMatrix.md),
[SQLite_RestorePolicy.md](SQLite_RestorePolicy.md), and
[SQLite_RollbackThreatModel.md](SQLite_RollbackThreatModel.md). Phase
0.4.4.3.1 is recorded in
[Phase0443_1_Report.md](Phase0443_1_Report.md) and
[SQLite_EncryptedImportExportArchitecture.md](SQLite_EncryptedImportExportArchitecture.md).
