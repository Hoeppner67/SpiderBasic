# Phase 0.5.1 - API acceptance

## Status: PASS (IDE F5 limitation documented)

Scope: complete the remaining public SpiderBasic API and package-delivery
items from Phase 0.5.0. This is an isolated development phase using synthetic
data only. It does not grant production approval or change the cryptographic
or storage architecture.

## Acceptance matrix

| Requirement | Result | Evidence |
|---|---|---|
| Initialize/create/open/lock/release/state | PASS | Public asynchronous job API retained; `StartGetState()` reports persistence and transaction eligibility. Node regression and compiled Edge scenarios passed. |
| SQL, bound parameters, results, Unicode, NULL and BLOB | PASS | Binding is captured at job start; the compiled 25-MiB Edge end-to-end scenario passed. |
| SQL transactions | PASS | Compiled `BEGIN`, `COMMIT`, and `ROLLBACK` checks passed; uncommitted-state operations are refused. |
| Large SQLite integers | PASS | `GetString()` returns `9223372036854775807` exactly; unsafe `GetLong()` conversion is rejected in the compiled browser scenario. |
| Persistent commit and unknown-outcome resolution | PASS | Compiled `StartResolveCommit()` confirmed the completed IndexedDB write without retrying it or advancing the head twice. |
| Job lifecycle and exact parameter association | PASS | Covered by the 106/106 Node regression suite and compiled browser checks. |
| Four SpiderBasic examples | PASS | Basic, Password, Backup and Inactivity examples compile with SpiderBasic 4.00. The Basic example also passed in Edge as a package smoke test. |
| Ready-to-use package | PASS | Clean copied package compiled and ran; package has 17 runtime modules and no test hooks or diagnostics. The example loaded the bridge from its package-relative path. |
| Required compiled-browser core evidence | PASS | Edge 158.0.4370.45: 64-MiB bridge, representative 25-MiB SQLite E2E, multi-tab, PBKDF2-HMAC-SHA-256 at 600,000 iterations. |
| SQLCipher JavaScript and embedded WASM hashes | PASS | Pinned hashes verified by the build against source and packaged module. |
| IDE F5 web server | NOT RUN | UI control was interrupted by active input; compilation and the separate Edge runner are not IDE-web-server evidence. See the manual file and instructions in `Phase051_TestReport.md`. |

## Accepted design boundaries

- The public API remains asynchronous and job-based, not callback-based.
- Existing `SQLite.pbi` remains unchanged.
- Backup import is atomic and limited to an empty namespace. Existing data
  replacement is not implemented.
- `GetString()` is the exact decimal representation for large integers.
- SQL transactions do not themselves persist data to IndexedDB.
- Unknown commit outcomes are never automatically retried.
- The package does not ship SpiderBasic's compiler or runtime.
- The distributable excludes internal test hooks and diagnostics.
- A 64-MiB bridge result is not evidence that a 64-MiB SQLite database is
  supported.

## Final status

PASS for isolated development acceptance, with the IDE F5 run explicitly
marked not run. See `Phase051_TestReport.md` for exact test counts, browser
version, hashes, and the manual IDE check. No production approval is implied.
