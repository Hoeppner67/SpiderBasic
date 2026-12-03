# Phase 0.9.0-rc.1 test report

Status: **PASS**, synthetic data only. This is an isolated development
release candidate and not a production approval.

## Current RC validation

| Check | Result |
|---|---|
| Complete Node regression suite | 107/107 passed |
| SpiderBasic 4.00 build | Integration test, four public examples, and staged Notes app compiled |
| Microsoft Edge Notes suite | 29/29 passed on Edge 158.0.4370.45 |
| Inspect behavior | EMPTY, PRESENT, INCOMPLETE fixtures, unsupported schema, unavailable enumeration, no KDF, and no storage mutation passed |
| Runtime hash verification | JavaScript `57522152F9C1A0094346599F4301A4A16197B82551068F59A3949FC658B5013F`; embedded WASM `29F23A15901BE98F9A42731EA42D9D903A89DA9FFE8858C5A27F4311E9801A44` |
| Fresh archive smoke | PASS; the final ZIP was extracted, the packaged Basic example was compiled, and it completed in Microsoft Edge 158.0.4370.45 |

The Edge suite also covers password-protected reload and browser restart,
backup import/export, multi-window exclusion, lock behavior, malformed
namespaces, commit resolution, storage fault simulation, and production
test-hook removal. Simulated storage faults are not reported as actual browser
quota failures.

## Reused SpiderBasic core evidence

The previously recorded Microsoft Edge 158.0.4370.45 run in
`tests/phase050-spiderbasic-edge-result.json` remains applicable to the
unchanged core bridge and runtime. It passed the compiled SpiderBasic 4.00
64-MiB bridge copy/digest scenario, representative SQLite end-to-end scenario,
multi-tab checks, and PBKDF2-HMAC-SHA-256 with 600,000 iterations. The RC
build recompiles the integration application and public examples; the current
Notes Edge suite separately exercises its compiled UI.

## Notes

Negative password/authentication cases can emit expected SQLCipher HMAC
failure diagnostics. They are asserted rejection paths; the Node suite and
browser suites passed. No actual browser quota-exhaustion claim is made.
