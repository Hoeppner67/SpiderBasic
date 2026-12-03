# Phase 0.4.4.2a.3b – Acceptance Matrix

| Criterion | Result | Evidence |
|---|---|---|
| Web Crypto DEK generation and hardened key adoption | PASS | KeyManager tests cover direct Web Crypto use, actual typed-array validation, and copy isolation. |
| Raw-key transfer validates WASM pointers and wipes the live memory view | PASS | Unit/browser transfer cases cover invalid bounds, cleanup, exceptions, and memory growth. |
| C handle cannot reapply a raw key or replace its authorizer | PASS | F02 and C bridge state enforce one-time setup; invalid handles are rejected. |
| Wrong-key open rejects and preserves an existing encrypted file | PASS | K02, in both focused browser runs. |
| Exclusive snapshot restore transfers key ownership once | PASS | L01/L02; source cannot reopen and malformed/second restore is rejected. |
| Close, release, and reopen do not race stale state | PASS | L03/L04; conflicting operations are rejected and handles close before release. |
| Snapshot refuses shared database connections | PASS | S01; two managed connections cause refusal. |
| Snapshot rejects WAL without deleting the source | PASS | S02; source file is preserved. |
| Snapshot leaves an active transaction untouched | PASS | S03; rejection does not implicitly commit or roll back. |
| WASM failure poisons all adapters sharing the module | PASS | S04; sibling operations are blocked. |
| Plaintext/corrupt files and invalid handles are safely rejected | PASS | F01/F02; rejected source files remain present. |
| Focused candidate browser tests | PASS | Integrated Chromium 150: 15/15; Edge 158: 15/15. |
| Existing core browser regression | PASS | Edge: 18/18; no external requests. |
| Snapshot regression | PASS | Edge: 12 passed, 0 failed; one expected NoAntiRollback limitation is documented. |
| SpiderBasic compatibility regression | PASS | Edge main test suite: 134/134; five supporting suites passed. |
| Expected blocked-adapter negative control | PASS | The dedicated negative control reports the expected adapter-load failure; it is not counted as a positive-suite failure. |
| Node evaluation suite | PASS | `npm.cmd test`: 25 passed, 0 failed. |
| Independent reproducible build | PASS | Two builds produced identical bridge-object and module SHA-256 values. |
| Browser network isolation | PASS | Zero external requests in focused and regression browser runs. |
| Production approval / Phase 0.4.4.2a.4 | NOT GRANTED | Separate explicit approval is required; this evaluation is not a production release. |

## Detailed result records

- Consolidated candidate result:
  [phase0442a3-browser-result.json](../tests/phase0442a3-browser-result.json)
- Focused Edge probe:
  [phase0442a3-edge-result.json](../tests/phase0442a3-edge-result.json)
- Core Edge suite:
  [phase0442a3-core-edge-result.json](../tests/phase0442a3-core-edge-result.json)
- Snapshot Edge suite:
  [phase0442a3-snapshot-edge-result.json](../tests/phase0442a3-snapshot-edge-result.json)
- SpiderBasic Edge suite:
  [phase0442a3-spiderbasic-edge-result.json](../tests/phase0442a3-spiderbasic-edge-result.json)

