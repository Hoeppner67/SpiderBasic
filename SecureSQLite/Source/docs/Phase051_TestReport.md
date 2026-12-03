# Phase 0.5.1 - Test report

## Status: PASS (IDE F5 limitation documented)

No production approval. All test data is synthetic. The IDE F5 web-server run
was not completed and is not reported as a pass.

## Executed results

| Check | Result | Evidence |
|---|---|---|
| Node regression suite | PASS | `npm.cmd test`: 106/106. |
| SpiderBasic 4.00 compilation | PASS | Integration app and all four examples compiled from the copied package. |
| Edge reference browser | PASS | Microsoft Edge 158.0.4370.45; final report: `tests/phase051-spiderbasic-edge-result.json`. |
| 64-MiB bridge | PASS | 6 checks; independently computed digest matched. |
| SQLite end-to-end | PASS | 44 checks using a representative 25-MiB BLOB; database creation, persistence, SQL, backup and reopen checks passed. |
| Reload and browser restart | PASS | 7 checks each; the persisted dataset reopened after both. |
| SQL transaction and integer handling | PASS | 12 compiled-context checks; transaction state and refusal cases passed, large integer text was exact and unsafe `GetLong()` was rejected. |
| Commit outcome resolution | PASS | 5 compiled-context checks; `StartResolveCommit()` confirmed the persisted outcome; head generation was 3 with operation ID `resolve-unknown-commit`, showing one post-baseline commit. |
| Multi-tab coordination | PASS | First tab: 1 check; second tab: 6 checks, including three `STORAGE_BUSY` refusals while the first tab held the lock. |
| Standalone package browser smoke | PASS | Packaged Basic example loaded the bridge from its package-relative path, completed its database flow, and exposed no test diagnostics. |
| SQLCipher JavaScript/WASM hashes | PASS | JavaScript SHA-256 `57522152F9C1A0094346599F4301A4A16197B82551068F59A3949FC658B5013F`; embedded WASM 3,216,436 bytes, SHA-256 `29F23A15901BE98F9A42731EA42D9D903A89DA9FFE8858C5A27F4311E9801A44`. |
| Syntax and whitespace | PASS | Build compiled the SpiderBasic sources; `node --check` and `git diff --check` passed. |

The browser runner observed PBKDF2-HMAC-SHA-256 calls at 600,000 iterations
in the compiled SpiderBasic integration flow. The final package contains 17
runtime modules; the test closure contains 19. The package scan found no
internal test-hook or diagnostics code.

## IDE web-server limitation

The IDE F5 run was not completed. Computer-use control was interrupted by
active input in SpiderBasic, and the subsequent IDE window observation was not
actionable. Compilation and the separate Edge HTTP-runner are not represented
as IDE-web-server evidence.

To run this remaining manual check, load
`dist\phase051\package\examples\spiderbasic\SecureSQLite_Basic.sb` in
SpiderBasic 4.00 and press F5. The example uses synthetic data and loads the
bridge relative to the package layout.

## Final disposition

PASS for the isolated Phase 0.5.1 development acceptance, with the IDE F5 run
explicitly not executed. The independent Edge browser run, compiled tests,
package smoke, hashes, and Node suite passed. No commit or production approval
was created.
