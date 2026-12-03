# SecurityLibrary Regression Matrix - Phase .6b

All data and keys used in this isolated matrix are synthetic.

| Test group | Case | Expected | Evidence |
|---|---|---|---|
| Restore | Known current snapshot | Restore contents, identity and revision after integrity checks | `phase0442a6b-restore-policy.test.mjs` |
| Restore | Older revision with higher generation | Reject before import; retain current state | `phase0442a6b-restore-policy.test.mjs` |
| Restore | Lower snapshot generation | Reject as stale | `phase0442a6b-restore-policy.test.mjs` |
| Restore | Higher but unconfirmed snapshot generation | Reject; candidate cannot set the trusted counter | `phase0442a6b-restore-policy.test.mjs` |
| Restore | Repeated known snapshot | Allow the exact known image while generation is current | `phase0442a6b-restore-policy.test.mjs` |
| Restore | Same revision, different authenticated bytes | Reject as unverifiable history | `phase0442a6b-restore-policy.test.mjs` |
| Restore | Missing comparison state | Reject; do not infer freshness from the candidate | `phase0442a6b-restore-policy.test.mjs` |
| Authentication | Invalid HMAC or mismatched identity | Reject before key transfer | `phase0442a6b-restore-policy.test.mjs` |
| API boundary | Caller mutation or Technical/Historical mode attempt | Reject/no effect; no public recovery bypass | `phase0442a6b-restore-policy.test.mjs` |
| Lifecycle | Close/reopen/release during restore | Reject conflicting operations; preserve ownership | `phase0442a6b-restore-policy.test.mjs` |
| Failure | WASM/module failure during asynchronous restore | Poison module and invalidate comparison state | `phase0442a6b-restore-policy.test.mjs` |
| Transaction | Rollback of staged revision | Preserve committed revision | `phase0442a5-database-identity.test.mjs` |
| Browser | Post-change real Edge restore and reload | PASS, 10/10; older revision rejected, current state retained, reload checked | `phase0442a6b-edge-restore-result.json` |
| SpiderBasic | Post-change initiated Edge integration | PASS, 10/10; launched by compiled SpiderBasic 4.00 app, reload checked | `phase0442a6b-spiderbasic-restore-edge-result.json` |
| Anti-Rollback | Full rollback of all local comparison state | Explicit expected limitation, not a passed security test | `SQLite_RollbackThreatModel.md` |
| Import | Valid downloaded file import | PASS in Edge and Node | `phase0443_3-edge-roundtrip-result.json` |
| Import | Manipulated HMAC | PASS; original database preserved | `phase0443_3-file-import.test.mjs` |
| Import | Truncated/appended file | PASS | `phase0443_3-file-import.test.mjs` |
| Import | Shared export/import lock | PASS | `phase0443_3-file-import.test.mjs` |
| HistoricalRestore | Independent target at revision 1 | PASS | `phase0443_4-historical-restore.test.mjs` |
| HistoricalRestore | Current database unchanged | PASS | Node and Edge historical test |
| HistoricalRestore | sqlite3_backup structure/data copy | PASS | 16-Machbarkeitstest |

The original Phase .6 criteria and current status are preserved in
[Phase0442a6_AcceptanceMatrix.md](Phase0442a6_AcceptanceMatrix.md) and
[Phase0442a6b_AcceptanceMatrix.md](Phase0442a6b_AcceptanceMatrix.md).

## Phase 0.4.5.2b IndexedDB delta

| Test group | Case | Expected | Evidence |
|---|---|---|---|
| Init atomicity | Abort after each dataset/snapshot/commit write and before completion | Fresh-connection state is Empty | `SQLite_IndexedDBTransactionFaultMatrix.md` |
| Commit atomicity | Abort at all eight transaction points | Prior head/snapshots/history persist unchanged | `SQLite_IndexedDBTransactionFaultMatrix.md` |
| Quota | Simulated quota after snapshot put | Explicit quota code and prior persistent head | `tests/phase0452b-evidence-summary.json` |
| Resolution | Missing/pruned/inconsistent history and regressed head | `Commit_Unknown`, never inferred NotCommitted | `SQLite_IndexedDBCommitResolutionValidation.md` |
| Concurrency | Two tabs, same expected head, distinct and identical op IDs | One winner, controlled conflict, consistent persistent head | `SQLite_IndexedDBConcurrencyValidation.md` |
| Binary ownership | Mutation, offset view, sentinel bytes, detached/invalid/oversize input | Own bytes; only intended slice persists | `SQLite_IndexedDBBinaryOwnershipValidation.md` |
| Cycles/retention | 24 commits | Integrity each cycle; at most two snapshots | `Phase0452b_AcceptanceMatrix.md` |
| Lifecycle | close/versionchange/blocked upgrade | Connections close; blocked status explicit | `tests/phase0452b-evidence-summary.json` |
| Performance | Six sizes through 64 MiB, three repeats | Integrity/readback and median metrics | `SQLite_IndexedDBStoragePerformanceValidation.md` |
| Restart/crash/real quota | Full profile restart, process termination, real quota | Persisted state survives expected lifecycle | BLOCKED; `SQLite_IndexedDBRestartAndCrashEvidence.md` |

The Node suite after the final resolution fix passed 87/87. These browser
results are integrated Chromium, not Edge. Production use remains out of
scope.

## Phase 0.4.5.3 preliminary checks

| Test group | Case | Expected | Evidence |
|---|---|---|---|
| IndexedDB precheck | Successful commit, changed expected data revision, abort after snapshot put | Confirmed / conflict / aborted; persistent head preserved | PASS, integrated Chromium; `tests/phase0453-browser-result.json` |
| IndexedDB head/snapshot read | Fresh connection, missing records and concurrent commit | Consistent pair in one readonly transaction; missing records reported | PASS, integrated Chromium; `tests/phase0453-browser-result.json` |
| Generation integration | Snapshot after aborted persistent commit | Immediate successor can be committed | FAIL: adapter advanced from candidate 2 to 3 while persistent head remained 1 |
| Existing NormalRestore | Synthetic relational data and tampered HMAC in same session | Restore data; reject tamper before MEMFS write | PASS, integrated Chromium; not an IndexedDB integration |
| Reload integration | Existing NormalRestore after page reload | Valid restore without bypassing session comparison state | BLOCKED: no closed source session or volatile trusted comparison state after reload |
| Required 0.4.5.3 integration tests | Integrated persistence and recovery | Complete successful integration | NOT EXECUTED: implementation blocked |
