# Phase 0.4.4.2a.4 - Acceptance Matrix

Each acceptance item is classified individually. `BLOCKED` marks an
intentionally unmet security/release gate; `NOT EXECUTED` marks evidence not
collected in this phase.

| # | Acceptance criterion | Status | Evidence |
|---:|---|---|---|
| 01 | Changes and test artefacts remain in the isolated evaluation area | PASS | Candidate and tests are under `evaluation/sqlcipher-wasm`. |
| 02 | All new browser/test database contents are synthetic | PASS | Phase `.4` page and benchmark use generated data only. |
| 03 | Production approval and Phase `.5` authorization | BLOCKED | Phase `.4` approval is limited to isolated synthetic-data development. |
| 04 | Snapshot magic is the exact eight-byte `SBSNAUTH` value | PASS | Format parser and fixed-vector test. |
| 05 | Version and algorithm identifiers use the specified big-endian `uint16` values | PASS | Version 1 and algorithm ID 1; V01. |
| 06 | Header is 56 bytes and reserved flags are zero | PASS | Encoding/parser validation; F01/V01. |
| 07 | Header includes a 16-byte authenticated database identity | PASS | Snapshot vector and format tests. |
| 08 | Generation, revision, and file length are big-endian `uint64`; counters are exact safe integers | PASS | Format boundary tests. |
| 09 | Payload is the complete encrypted SQLCipher database file | PASS | A01 restore round trip and fixed snapshot vector. |
| 10 | Authentication tag is exactly 32 bytes | PASS | Format validation and HMAC reference tests. |
| 11 | HMAC input is exactly header plus encrypted database; tag is excluded | PASS | Independent full snapshot vector; V01. |
| 12 | HKDF-SHA-256 derives the authentication key using the dedicated context | PASS | RFC 5869 vector and KeyManager tests. |
| 13 | Derived HMAC key is 256-bit, non-exportable, and purpose-limited | PASS | KeyManager API and key non-exposure test. |
| 14 | Raw DEK and derived `CryptoKey` are not returned to callers | PASS | Node key non-exposure test. |
| 15 | Database length is bounded at 16 bytes minimum and 72 MiB maximum | PASS | Format checks and six-size B01 benchmark. |
| 16 | Unknown magic/version/algorithm, nonzero flags, invalid counters, and invalid lengths are rejected | PASS | Format regression tests and F01. |
| 17 | Truncated, appended, oversized, and legacy unauthenticated inputs have no fallback | PASS | Node malformed-input tests and F01. |
| 18 | Wrong DEK is rejected | PASS | Node tamper tests, A01/L01 browser checks. |
| 19 | Metadata, encrypted database, and tag mutations are rejected | PASS | T01: 11 mutations rejected. |
| 20 | Header, database, or tag component swaps between snapshots are rejected | PASS | T02: 3 component swaps rejected. |
| 21 | SharedArrayBuffer, forged views, and caller mutation cannot change authenticated input | PASS | Node input-ownership and mutation-race tests. |
| 22 | HMAC verification completes before `FS.writeFile` or SQLCipher open | PASS | A01/L01 and adapter restore ordering. |
| 23 | Failed verification does not create/import a target or transfer key ownership | PASS | L01: wrong-key/tamper/legacy rejected; no target; source remains usable. |
| 24 | Valid restore passes SQLCipher integrity and foreign-key checks | PASS | A01 authenticated round trip. |
| 25 | External identity, generation, and revision semantics are documented | PASS | Metadata is authenticated but not SQLite-bound; revision is not a commit counter. |
| 26 | Anti-rollback protection for an older complete valid snapshot | BLOCKED | NAR intentionally accepts the older snapshot; no trusted monotonic anchor exists. |
| 27 | Full Node evaluation suite after Phase `.4` changes | PASS | `npm.cmd test`: 38 passed, 0 failed. |
| 28 | Phase `.4` browser tests in Edge and integrated Chromium | PASS | Both 10/10; no external requests; B01 includes six payload sizes. |
| 29 | Existing browser regressions remain intact | PASS | Edge: `.3b` 15/15, core 18/18, snapshot 12/12, SpiderBasic 134/134 plus five supporting suites. |
| 30 | Actual peak memory/RSS and target-device safe memory budget established | NOT EXECUTED | Browser heap deltas were observed, but `peakMemoryMeasured` is false. |

## Machine-readable results

- [Phase `.4` Edge](../tests/phase0442a4-edge-result.json)
- [Phase `.4` integrated Chromium](../tests/phase0442a4-chromium-result.json)
- [Focused `.3b` Edge](../tests/phase0442a3-edge-result.json)
- [Core Edge regression](../tests/phase0442a3-core-edge-result.json)
- [Snapshot Edge regression](../tests/phase0442a3-snapshot-edge-result.json)
- [SpiderBasic Edge regression](../tests/phase0442a3-spiderbasic-edge-result.json)

