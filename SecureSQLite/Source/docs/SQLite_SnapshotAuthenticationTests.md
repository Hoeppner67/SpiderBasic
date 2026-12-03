# Snapshot authentication tests

## Node.js

`npm.cmd test` completed with 38 tests passed and 0 failed. This includes
13 focused Phase `.4` tests. The snapshot-specific tests cover:

- RFC 5869 HKDF and RFC 4231 HMAC reference vectors;
- an independently calculated full snapshot vector;
- key non-exposure and format bounds;
- wrong keys, metadata/data/tag tampering, and mixed components;
- legacy, truncated, appended, unknown, and oversized input;
- SharedArrayBuffer and forged-length input rejection;
- caller mutation during asynchronous HKDF;
- release races during derivation, HMAC, and verification; and
- the explicit `NoAntiRollback` behavior.

## Browser checks

| Run | Result | Evidence |
|---|---:|---|
| Integrated VS Code Chromium 150, Phase `.4` | 10/10 passed; no external requests | [Chromium result](../tests/phase0442a4-chromium-result.json) |
| Headless Microsoft Edge 158, Phase `.4` | 10/10 passed; no external requests | [Edge result](../tests/phase0442a4-edge-result.json) |
| Integrated VS Code Chromium 150, focused `.3b` adapter regression | 15/15 passed; no external requests | Current run; the `.4` result also covers the authenticated snapshot adapter round trip |
| Headless Microsoft Edge 158, focused `.3b` regression | 15/15 passed; no external requests | [Focused Edge result](../tests/phase0442a3-edge-result.json) |
| Core browser regression | 18/18 passed | [Core result](../tests/phase0442a3-core-edge-result.json) |
| Snapshot browser regression | 12/12 passed; NoAntiRollback remains an explicit limitation | [Snapshot result](../tests/phase0442a3-snapshot-edge-result.json) |
| SpiderBasic main suite | 134/134 passed; five supporting suites passed | [SpiderBasic result](../tests/phase0442a3-spiderbasic-edge-result.json) |

The SpiderBasic runner includes an intentionally blocked adapter-load
negative control. That one expected failure is not counted among the positive
suite failures. Expected SQLCipher HMAC/decryption diagnostics are emitted by
wrong-key rejection cases; they do not indicate a passing wrong-key open.

## Benchmarks

Both Phase `.4` browser runs used synthetic payloads of 64 KiB, 1, 8, 16, 32,
and 64 MiB, with one warm-up and five measurements per operation. Browser
heap values are post-run observations, not peak memory or RSS. See
[Benchmarks.md](Benchmarks.md) and
[Phase0442a4_Report.md](Phase0442a4_Report.md).

