# Phase 0.4.4.2a.6 - Acceptance Matrix

Status definitions: `PASS` = directly verified or documented from the
specified current evidence; `FAIL` = the requirement is not met;
`BLOCKED` = a known risk or prerequisite prevents acceptance;
`NOT EXECUTED` = no current run/evidence; `OUT OF SCOPE` = explicitly not part
of this isolated phase.

| # | Acceptance criterion | Status | Evidence / limitation |
|---:|---|---|---|
| 01 | Keep work within the isolated evaluation area | PASS | Phase .6 code, tests, and reports are under `evaluation/sqlcipher-wasm`. |
| 02 | Use only synthetic test data | PASS | Consolidated scenario uses artificial relational rows, values, and keys. |
| 03 | Preserve library/vendor versions and public `SQLite.pbi` interfaces | PASS | No dependency, vendor, or public SpiderBasic API edits were made. |
| 04 | Inventory the participating Phase .4/.5/.6 components | PASS | Component boundaries recorded in `Phase0442a6_Report.md`. |
| 05 | Inventory the internal JavaScript API and ownership/lifecycle | PASS | Adapter, KeyManager, snapshot format/authenticator, and scenario responsibilities recorded. |
| 06 | Inventory the internal C/WASM ABI and callers | PASS | Bridge exports, parameters, state preconditions, ownership, and return conventions recorded. |
| 07 | Create/validate the protected STRICT singleton metadata schema | PASS | Existing implementation and current Node/Edge tests validate identity/revision metadata. |
| 08 | Generate and bind a 16-byte database identity | PASS | Browser and Node end-to-end flow creates and verifies identity. |
| 09 | Preserve identity/revision across close and reopen | PASS | Current Node and Edge consolidated flows pass close/reopen checks. |
| 10 | Deny direct SQL access or mutation of reserved metadata | PASS | Authorizer regressions and browser candidate check pass. |
| 11 | Deny indirect metadata access and disallowed SQL access paths | PASS | Existing trigger/view/PRAGMA/DDL and authorizer regression cases pass in current Node suite. |
| 12 | Bound privileged metadata operations to internal C paths | PASS | No exported privilege toggle; source inventory and ordinary-SQL tests support the boundary. |
| 13 | Re-run the separate Phase .5 C fault-injection suite | PASS | Fresh separate test-only build: 4 passed, 0 failed, 0 skipped; the hook remains absent from the normal candidate. |
| 14 | Increment revision once for effective changes at the defined transaction boundary | PASS | Current Node suite covers autocommit, outer transactions, and no-op behavior. |
| 15 | Roll back partial effects of failed statements and conflict strategies | PASS | Node regression covers `ABORT`, `FAIL`, `IGNORE`, `REPLACE`, and `ROLLBACK`; Edge covers FK rejection. |
| 16 | Preserve nested `SAVEPOINT`, `ROLLBACK TO`, and `RELEASE` semantics | PASS | Node tests and actual Edge scenario verify nested rollback/release behavior. |
| 17 | Couple data and staged revision atomically through rollback/commit | PASS | Phase .5 Node tests and the fresh .6b fault-injection suite cover staging and commit failures; data and revision roll back together. |
| 18 | Reject invalid metadata and revision exhaustion without partial changes | PASS | Existing Phase .5 Node tests pass in the complete current suite. |
| 19 | Refuse snapshots with unsafe transaction/statement/journal state | PASS | Adapter gates and C snapshot lock exercised by the current candidate tests. |
| 20 | Authenticate complete snapshot metadata and encrypted bytes before import | PASS | Browser tampering test and Node authentication tests pass. |
| 21 | Preserve explicit Phase .4/Phase .5 snapshot profile behavior | PASS | Parser requires explicit Phase .5 opt-in; Phase .5 restore rejects Phase .4 profile. |
| 22 | Prevent rollback of all local state using an independent trusted freshness anchor | BLOCKED | No external anchor is permitted; a full rollback of database and volatile comparison state remains undetectable. |
| 23 | Verify candidate exports, runtime versions, and preupdate compile option | PASS | Current Edge and Node runs report SQLite 3.54.1, SQLCipher 4.20.0, required hook, and absent test export. |
| 24 | Run two fresh independent clean builds specifically for Phase .6b | PASS | Existing Emscripten 7.0.1 was activated; two independent output directories and fresh, separate caches are recorded in the .6b manifest. |
| 25 | Establish functional reproducibility for the unchanged candidate | PASS | Both clean builds match the candidate SHA used by Node and browser regressions. |
| 26 | Re-confirm bit-identical final artifacts from fresh builds | PASS | Final JavaScript and embedded WASM hashes match. Intermediate object differences normalize to cache/output path references in debug metadata. |
| 27 | Run the complete current Node regression suite | PASS | `npm.cmd test`: 54 passed, 0 failed, 0 skipped. |
| 28 | Preserve Phase .4 snapshot/authentication regressions | PASS | Included in the full current Node run; all 54 tests passed. |
| 29 | Exercise the Phase .5 candidate in a real browser | PASS | Microsoft Edge 158.0.4370.45: 10/10 actual CDP checks; the SpiderBasic-initiated test also passed 10/10 in Edge. |
| 30 | Run the consolidated browser scenario in integrated Chromium | NOT EXECUTED | Integrated browser CDP connection timed out; no Chromium result is claimed. |
| 31 | Re-run Phase .6 browser page-reload behavior | PASS | Actual Edge reload: new MEMFS context, zero keys/files at boot, no prior key state reactivated. |
| 32 | Confirm the browser scenario makes no external resource requests | PASS | Current Edge result records 0 external requests. |
| 33 | Verify relational data, parameter binding, Unicode, BLOB, FK, and savepoints | PASS | Current Edge L02/L03 scenario passes; Node E2E also passes. |
| 34 | Verify browser restore and older-snapshot behavior | PASS | The post-policy Edge result's L08 rejects a known older revision without discarding the current revision; full-local-reset risk remains separate. |
| 35 | Run the 134-case SpiderBasic main suite against the Phase .5 candidate | BLOCKED | Historical `.3` suite is not evidence for `.5`; the current public `SQLite.pbi` calls a synchronous older bridge, while the Phase .5 adapter is asynchronous. |
| 36 | Run the five SpiderBasic supporting suites against the Phase .5 candidate | BLOCKED | The isolated SpiderBasic E2E passes, but does not adapt those legacy suites; no public `SQLite.pbi` or production API changes were approved. |
| 37 | Produce quantitative Phase .6 performance and memory measurements | PASS | Five repeats after warm-up for writes, snapshots, HMAC, and restore; endpoint memory samples recorded. These are not operation peak-memory or controlled overhead measurements. |
| 38 | Update architecture, API/build/security docs and provide an evidence-based decision | PASS | Existing report/matrix/threat-model/build docs updated; the restore-policy proposal and .6b evidence are recorded. |
| 39 | Compile and run a SpiderBasic-initiated Phase .5 adapter scenario | PASS | SpiderBasic 4.00 test application initiated the candidate scenario in Edge; 10/10 including reload and resource cleanup. This does not replace criteria 35-36. |

## Run summary

- Current Node suite: **54 passed, 0 failed, 0 skipped**.
- Current actual browser checks: **10 passed, 0 failed, 0 skipped** in the Phase .6 Edge run, plus **10/10** in the SpiderBasic-initiated Edge run.
- Browser: Microsoft Edge **158.0.4370.45**, Windows, headless DevTools Protocol.
- External browser requests: **0**.
- Candidate: `dist/phase0442a5/sqlcipher.mjs`,
  SHA-256 `debff2e5f46fe5ba94273a04d27f8e9de6681a751eaf108acc772af65d3043b3`.
- Current result: [`phase0442a6-edge-result.json`](../tests/phase0442a6-edge-result.json).
- Current clean Phase .6b build pair: **2 independent builds**, final JavaScript
  and embedded WASM bit-identical. Full record:
  [`phase0442a6b-build-result.json`](../tests/phase0442a6b-build-result.json).
- Fault-injection suite: **4 passed, 0 failed, 0 skipped** in its separate
  test-only build.
- Performance result:
  [`phase0442a6b-performance-result.json`](../tests/phase0442a6b-performance-result.json).
- Security review: known older revisions are now rejected within an active
  session, but complete local rollback remains a MEDIUM residual risk. The
  accepted session-only detector is not an external monotonic anchor and does
  not provide complete Anti-Rollback protection.

## Overall decision

The Phase .6 consolidation now has fresh clean-build, fault-injection,
performance, reload, and SpiderBasic-initiated browser evidence. It is still
**not complete**: the integrated Chromium check is unexecuted, the legacy
SpiderBasic suites are not validated against Phase .5, and anti-rollback
remains an open limitation pending an approved policy. Do not infer production
readiness or begin Phase 0.4.4.3.
