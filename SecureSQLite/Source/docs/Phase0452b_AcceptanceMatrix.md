# Phase 0.4.5.2b – Acceptance matrix

Statuses are evidence-based: source inspection alone is not PASS. PASS results
below refer to direct synthetic-data tests in integrated VS Code Chromium or
the final Node test run, not to Edge. `BLOCKED`, `NOT EXECUTED`, `DEFERRED`,
and `OUT OF SCOPE` are not passes.

| # | Criterion | Status | Evidence / boundary |
|---:|---|---|---|
| 1 | Init abort after dataset write is atomic | PASS | Reopened database was Empty |
| 2 | Init abort after snapshot write is atomic | PASS | Reopened database was Empty |
| 3 | Init abort after commit-record write is atomic | PASS | Reopened database was Empty |
| 4 | Init abort before completion is atomic | PASS | Reopened database was Empty |
| 5 | Reopened init stores contain no aborted residue | PASS | New engine and connection checked stores |
| 6 | Commit fault before head read | PASS | Prior persistent head preserved |
| 7 | Commit fault after head read | PASS | Prior persistent head preserved |
| 8 | Commit fault after CAS validation | PASS | Prior persistent head preserved |
| 9 | Commit fault after snapshot put | PASS | No new persistent snapshot |
| 10 | Commit fault after commit put | PASS | No operation residue |
| 11 | Commit fault after head update | PASS | Transaction rollback restored old head |
| 12 | Commit fault after oldest snapshot deletion | PASS | Retention and head rolled back |
| 13 | Commit fault before transaction completion | PASS | Prior persistent state preserved |
| 14 | Post-fault verification uses fresh connection | PASS | Reopened IndexedDB state inspected |
| 15 | Simulated quota maps to explicit quota error | PASS | `STORAGE_QUOTA_EXCEEDED` |
| 16 | Simulated quota leaves previous head intact | PASS | Persistent readback |
| 17 | Real quota exhaustion behavior | BLOCKED | Not safely isolated/reliably triggered |
| 18 | Successful commit resolution | PASS | `Commit_Confirmed` |
| 19 | Suppressed completion response resolution | PASS | Persisted operation resolved Confirmed |
| 20 | Missing operation ID handling | PASS | Rejected as invalid input |
| 21 | Missing operation history is not NotCommitted | PASS | Returned `Commit_Unknown` |
| 22 | Pruned historical operation | PASS | Returned `Commit_Unknown` |
| 23 | Inconsistent commit record | PASS | Returned `Commit_Unknown` |
| 24 | Commit record ahead of regressed head | PASS | Fresh module returned `Commit_Unknown` |
| 25 | Same operation ID and same input | PASS | Idempotent reuse; Phase 0.4.5.2c also checks `previousDataRevision` |
| 26 | Same operation ID and different input | PASS | Bytes or relevant metadata yield `STORAGE_CONFLICT` |
| 27 | Stale expected head | PASS | Controlled `STORAGE_CONFLICT` |
| 28 | Two-tab CAS with distinct operation IDs | PASS | Exactly one winner |
| 29 | Two-tab CAS with identical operation ID | PASS | Exactly one winner; loser conflict |
| 30 | Persistent state after two-tab race | PASS | Reopened head consistent |
| 31 | Normal `Uint8Array` storage | PASS | Byte-exact round trip |
| 32 | Non-zero `byteOffset` view | PASS | Offset-19 view persisted |
| 33 | View into larger buffer excludes extra bytes | PASS | Sentinel bytes absent; exact length |
| 34 | Immediate caller mutation isolation | PASS | Direct browser test |
| 35 | Mutation during async storage isolation | PASS | Direct browser test |
| 36 | Detached `ArrayBuffer` input | PASS | Rejected |
| 37 | Invalid typed/data/ordinary-array inputs | PASS | Rejected |
| 38 | Configured size limit | PASS | Oversized view rejected |
| 39 | SharedArrayBuffer rejection | BLOCKED | `SharedArrayBuffer` unavailable in tested context |
| 40 | Twenty or more commit cycles | PASS | 24 commits |
| 41 | Snapshot retention bound | PASS | At most two snapshots observed |
| 42 | Per-cycle snapshot integrity | PASS | Head snapshot re-read and length checked |
| 43 | Close/versionchange lifecycle | PASS | Connection closed and upgrade proceeded |
| 44 | Blocked upgrade / late connection lifecycle | PASS | `STORAGE_BLOCKED`; later open succeeded |
| 45 | 64 KiB–64 MiB browser storage matrix | PASS | Three repeats per size, integrated Chromium |
| 46 | Performance min/median/max raw samples | DEFERRED | Only medians were retained; extrema unavailable |
| 47 | Full browser restart with same profile | BLOCKED | No verified Edge process restart/readback |
| 48 | Process termination during transaction | BLOCKED | Safe isolated Edge control unavailable |

## Phase 0.4.5.2c targeted delta

| Targeted check | Status | Evidence |
|---|---|---|
| `initializeDataset` offset view, immediate mutation, exact bytes and fresh-connection readback | PASS | `tests/phase0452c-targeted-result.json` |
| `commitSnapshot` offset view, immediate mutation, exact bytes and fresh-connection readback | PASS | `tests/phase0452c-targeted-result.json` |
| Identical complete operation replay / no new commit | PASS | `tests/phase0452c-targeted-result.json` |
| Changed expected/new data revision under same operation ID | PASS after fix | `previousDataRevision` is now persisted and compared |
| Replay confirmed operation after head advanced | PASS | Newer persistent head was unchanged |
| Changed bytes under reused operation ID | PASS | `STORAGE_CONFLICT` |
| Reset head behind commit | PASS | `Commit_Unknown` |
| Existing browser-app ownership fixture directly tests its supplied view | BLOCKED | Direct engine tests passed, but the existing fixture file remains faulty |

Phase 0.4.5.2b atomarity, CAS, simulated quota, retention, lifecycle, 24
cycles, and 64-MiB matrix results are carried forward because the added commit
metadata does not change transaction ordering or fault points. Edge execution,
full restart, process abort, and real quota remain BLOCKED; other explicitly
deferred checks remain deferred. See
`Phase0452c_Report.md` and `tests/phase0452c-targeted-result.json`.

Cross-cutting evidence: Node suite PASS 87/87; SQLCipher artifact hashes match
the requested values. Production use is out of scope.

Production use is OUT OF SCOPE. Recommendation for Phase 0.4.5.3: **NO**.
