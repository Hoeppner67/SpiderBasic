# Phase 0.4.4.2a.6b - Acceptance Matrix

Status definitions: `PASS` = directly verified by current evidence;
`BLOCKED` = a known risk or pending decision prevents acceptance;
`NOT EXECUTED` = no current run/evidence.

| # | Criterion | Status | Evidence / limitation |
|---:|---|---|---|
| 01 | Reactivate the pinned compiler without installing or substituting a toolchain | PASS | Existing Emscripten 7.0.1 SDK activated with `source /home/sqlcipher-build/sqlcipher-tools/emsdk/emsdk_env.sh` as `sqlcipher-build`; version and revision match the pin. |
| 02 | Confirm source pins, compiler options, and SQLite compile features | PASS | SQLCipher 4.20.0 / SQLite 3.54.1 / OpenSSL 3.5.9 / Emscripten 7.0.1 verified in the build result manifest. |
| 03 | Produce two independent clean builds with separate output and cache directories | PASS | Builds I/J used separate previously absent output and `EM_CACHE` paths. |
| 04 | Compare final JavaScript and embedded WASM SHA-256 values | PASS | `.mjs`: `debff2e5f46fe5ba94273a04d27f8e9de6681a751eaf108acc772af65d3043b3`; embedded WASM: 3,214,248 bytes, `2c3bd8d4b532a335a71005dbff9d3ac35da906d8a4033ec337bda4332b6f8655`. Both pairs match. |
| 05 | Investigate intermediate object differences | PASS | Raw object hashes differ; disassembled LLVM IR is identical after normalizing build-output and cache paths. Differences are path-bearing ModuleID/debug metadata. |
| 06 | Verify normal WASM exports and required SQLite compile options | PASS | Export list and `PRAGMA compile_options` checked against the freshly generated candidate; `ENABLE_PREUPDATE_HOOK` present and test fault export absent. |
| 07 | Run complete Node regression suite against the unchanged WASM candidate and updated adapter source | PASS | 60 passed, 0 failed, 0 skipped. Candidate WASM bundle SHA matches the pinned clean-build result. |
| 08 | Run isolated C fault-injection tests using a separate test-only build | PASS | 4 passed, 0 failed, 0 skipped against the updated JavaScript adapter; test hook exists only in this artifact. |
| 09 | Run real-browser consolidated Phase .6 scenario after the restore change | PASS | Edge DevTools Protocol result: 10/10, 0 external requests; known stale revision rejected and MEMFS starts empty after reload. |
| 10 | Run the compiled SpiderBasic-initiated test application after the restore change | PASS | SpiderBasic 4.00 test app ran in Edge; 10/10 including stale rejection, reload, identity/revision, transactions, and cleanup. |
| 11 | Run the same SpiderBasic test app in another installed Chromium-family browser | BLOCKED | Vivaldi 8.3.4191.47 was found, but its CDP connection did not answer `Network.enable` within 12 seconds; no candidate checks ran. |
| 12 | Run the integrated Chromium browser harness | NOT EXECUTED | Integrated browser/CDP connection previously timed out; Vivaldi does not count as that integrated harness. |
| 13 | Run the historical 134-case SpiderBasic main suite and five supporting suites against Phase .5 | BLOCKED | The public `SQLite.pbi` wrapper remains coupled to the older synchronous API. The new isolated app is a real SpiderBasic-initiated Phase .5 E2E test, but is not a substitute for those suites. |
| 14 | Record quantitative operation and resource measurements | PASS | Five repeats after warm-up for writes, snapshots, HMAC, and restore; see performance result JSON. Sampled memory is not a peak-memory measurement. |
| 15 | Define and document restore/fork and revision semantics | PASS | User-approved NormalRestore policy is implemented and documented; TechnicalRecovery/HistoricalRestore remain non-callable future modes. |
| 16 | Obtain explicit approval before implementing restore policy | PASS | Explicit approval appears in the current request; implementation remains isolated and synthetic-data-only. |
| 17 | Prevent stale or unconfirmed snapshots from replacing the active session's state | PASS | Lower revision is rejected even with a higher generation; lower or unconfirmed higher generations are rejected. |
| 18 | Provide complete Anti-Rollback protection across a full local reset | BLOCKED | Explicitly accepted NoAntiRollback risk: all local database and comparison state can be rolled back together; no external anchor is allowed. |
| 19 | Compare same-revision snapshots conservatively | PASS | Only the exact previously confirmed encrypted database image is accepted; unequal bytes are treated as unverifiable, not as different logical content. |
| 20 | Preserve comparison state after rejected restore | PASS | Focused tests cover wrong identity, invalid HMAC, stale revision, same-revision ambiguity, and mode attempts without key transfer or source-state loss. |
| 21 | Prevent public TechnicalRecovery/HistoricalRestore bypasses | PASS | The public adapter rejects extra mode arguments; only internal NormalRestore is available. |
| 22 | Track revisions only at committed transaction boundaries | PASS | Confirmed revision refresh occurs only in autocommit; rollback does not lower the last confirmed committed revision. |
| 23 | Run new restore-policy tests in a real browser | PASS | Actual Edge L08 rejects a known older revision and verifies that the current committed revision/data remain available. |
| 24 | Re-run SpiderBasic-initiated test after restore implementation | PASS | Compiled SpiderBasic 4.00 app initiated the updated 10-check Edge scenario and real reload. |
| 25 | Update evaluation report, matrices, build instructions, and threat model | PASS | Existing Phase .6 docs and build consolidation updated; scoped restore, rollback, revision, task, and regression documents added. |
| 26 | Preserve scope restrictions and avoid starting a later phase | PASS | No vendor/public `SQLite.pbi` changes, no new dependencies, and no Phase 0.4.4.3 work. |

## Run totals

- Project Node suite: **60 passed, 0 failed, 0 skipped**.
- Focused NormalRestore suite: **6 passed, 0 failed, 0 skipped**.
- Separate fault-injection suite: **4 passed, 0 failed, 0 skipped**.
- Phase .5 adapter Edge run: **7 passed, 0 failed, 0 skipped**.
- SpiderBasic-triggered Edge run: **10 passed, 0 failed, 0 skipped**.
- Phase .6 Edge reload run: **10 passed, 0 failed, 0 skipped**.
- Overall these five separate runs: **91 passed, 0 failed, 0 skipped**.
- Vivaldi attempt: **0 checks executed**; blocked before page navigation by a CDP `Network.enable` timeout. No application failure is inferred.
- Build and runtime verification: completed for two independent clean builds.
- SpiderBasic 134-case/five-suite legacy matrix: **not executed against the Phase .5 candidate**.

## Decision

Phase .6b has passed the implemented NormalRestore Node, C-fault, Edge, and
SpiderBasic-initiated Edge checks. The accepted full-local-reset NoAntiRollback
risk is not a technical pass. The legacy
SpiderBasic suites are not validated against Phase .5, Vivaldi's CDP run did
not reach the page, and the integrated Chromium check has no result. Do not
claim production readiness or start a later phase.
