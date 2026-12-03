# Phase 0.4.4.2a.3b – Stabilization Report

## Outcome

The isolated KeyManager/WASM candidate now enforces exclusive key transfer,
serializes conflicting database lifecycle operations, limits snapshot
creation to verified eligible states, tracks shared file ownership, and fails
closed when a shared WASM module is poisoned. The work remains confined to
`evaluation/sqlcipher-wasm`; it does not change vendor files, the legacy
implementation, or the public `SQLite.pbi` interface.

**Status:** evaluation candidate only. Production use and Phase
0.4.4.2a.4 are not approved.

## Build identity

| Input/artifact | Value |
|---|---|
| SQLCipher | 4.20.0 community, commit `355d4db92d3404e71faa8088d071a71d767807f4` |
| SQLite | 3.54.1 |
| OpenSSL | 3.5.9 |
| Emscripten | 7.0.1, commit `ac0578743420bcbe9a4f77d0b6599c25f8d43702` |
| Bridge object SHA-256 | `934f0b736ddb7f9fe70a880b71d329e4915ff1d2f1e558d9af86eacf31d60fdb` |
| Candidate module SHA-256 | `c6b2e6ca03dd2ac48afa04f14a6a8ec552502c848f1980a39b13629da0fbea6f` |

Two isolated builds produced identical bridge-object and module hashes. The
build completed with only the existing `$allocateUTF8` deprecation warning.

## Verification results

| Suite | Result | Record |
|---|---:|---|
| Node evaluation suite | 25 passed, 0 failed | `npm.cmd test` |
| Focused integrated Chromium 150 probe | 15 passed, 0 failed | Consolidated result JSON |
| Focused Microsoft Edge 158 probe | 15 passed, 0 failed | [Edge result](../tests/phase0442a3-edge-result.json) |
| Core Edge regression | 18 passed, 0 failed | [Core result](../tests/phase0442a3-core-edge-result.json) |
| Snapshot Edge regression | 12 passed, 0 failed; 1 documented expected limitation | [Snapshot result](../tests/phase0442a3-snapshot-edge-result.json) |
| SpiderBasic Edge regression | 134 main-suite checks passed; 5 supporting suites passed | [SpiderBasic result](../tests/phase0442a3-spiderbasic-edge-result.json) |
| External browser requests | 0 | All captured browser runs |

The SpiderBasic runner also includes a deliberately blocked adapter-load
negative control. Its reported failure is expected and verifies the failure
path; it is distinct from the 134 passing main-suite checks. Wrong-key
acceptance cases likewise produce expected SQLCipher HMAC/decryption
diagnostics while correctly rejecting the database.

The focused Chromium result was refreshed after the final lifecycle and
malformed-snapshot changes. The Edge DevTools Protocol runner captures results
directly rather than relying on `--dump-dom`, which had not yielded reliable
output in the earlier attempt.

## Scope and remaining gate

The acceptance matrix and lifecycle document provide the test-by-test
criteria and state transitions:
[acceptance matrix](Phase0442a3b_AcceptanceMatrix.md),
[lifecycle](Phase0442a3b_Lifecycle.md), and
[code review](Phase0442a3b_CodeReview.md).

The snapshot regression retains one documented NoAntiRollback limitation.
Passing these checks does not constitute a cryptographic, supply-chain, or
production security certification. Do not deploy this candidate or begin
Phase 0.4.4.2a.4 without explicit approval.

For a manual browser check, load
`examples\browser\Phase0442a3_KeyManagerTest.html` from the local test server.
