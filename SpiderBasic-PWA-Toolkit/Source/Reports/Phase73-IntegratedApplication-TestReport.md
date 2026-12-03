# Phase 7.3.2 – Integrated PWA, WebUI and SecureSQLite test report

Status: **PASS for the integrated test scope**. This does not constitute a
general publication approval or a SecureSQLite security clearance. In the
corrected integrated SpiderBasic application,
isolated Edge automation passed failed-update rejection and preservation,
recovery to 1.0.2 with database reads/writes after a public reload, persistent
CRUD during both a controlled Origin outage and a separately emulated browser
network-offline session, and SecureSQLite cross-instance locking. The 56-marker
storage scan passed within its documented limits. Integrated unknown-commit
fault injection remains **BLOCKED / NOT TESTED** because the prepared export
does not contain the test-only injection hook. The user approved deferral of
this integrated test for PWA Toolkit 1.0.0; the test remains unpassed, with
the release blocker **RESOLVED BY APPROVED DEFERRAL** for that scope only.
Historical Phase060 SecureSQLite test-tree simulations remain separate
module evidence. No SecureSQLite security clearance is implied.

## Manual user acceptance

The user explicitly confirmed all six manual Phase 7.3 blocks as PASS (6/6):

| Block | User-provided description | Result |
|---|---|---|
| A | WebUI surface and initialization | PASS |
| B | Encrypted database and record management | PASS |
| C | Installation and offline restart | PASS |
| D | DirtyGuard and persistent storage | PASS |
| E | Update and recovery with data retention | PASS |
| F | Multiple application instances and database conflicts | PASS |

These are actual user-performed manual checks. No additional observations,
measurements, dates, or detailed sub-results are inferred. Automated
installation/dialog handling remains NOT TESTED.

## Module inventory

| Component | Version | Path | SHA-256 |
|---|---|---|---|
| PWA Toolkit | 0.7.0 | `SpiderBasic-PWA-Toolkit/PWA.sbi` | `dcec6a3e16184c707c408da494eb17ce91be4fa10cda585335451776815746b8` |
| WebUI | 1.0.1 | `SpiderBasic/Module/WebUI/WebUI.sbi` | `885060d1f7a64a14aceb886c64e1ed805b3a3c1a9082f3c8cdf6dd05ebbe8074` |
| SecureSQLite | 1.0.0 | `SpiderBasic/Module/SecureSQLite/SecureSQLite.pbi` | `57006240e7d8cfba82fd82e2eb89390b507bc6e10dac1caa026ee7c9d66524b9` |

The SecureSQLite runtime directory contains 18 JavaScript files. It includes
the SQLCipher JavaScript and embedded/runtime support but no separately
deployed `.wasm` file under `Libraries`. The bridge resolves
`Libraries/secure-sqlite-bridge.js` relative to the generated HTML.

License boundaries:

- PWA: SBML 1.0.0.
- WebUI: WFUL 1.0 and Tabler Icons MIT notices.
- SecureSQLite: module license and SQLCipher/OpenSSL/SQLite third-party
  notices. SecureSQLite remains isolated/private evaluation code and is not
  production approved.
- SpiderBasic runtime, SQLCipher and OpenSSL are vendor/dependency components
  and are not redistributed as PWA-product additions without their own rights
  review.

## Integrated application

Application source:

`Source/Tests/Phase73/Phase73-IntegratedApplication.sb`

Reproducible build:

`Source/Tests/Phase73/Build-Phase73-Integrated.ps1`

The source is regular SpiderBasic using public PWA, WebUI and SQLite APIs.
Password input is runtime-only and is not written to source, LocalStorage,
logs or reports. Synthetic only.

PWA candidates:

| Candidate | Application version | Export |
|---|---|---|
| `100` | 1.0.0 | `PWA-Export` |
| `101` | 1.0.1 | `PWA-Export-101` |
| `failed` | 1.0.2 | `PWA-Export-Failed`; missing `Libraries/secure-sqlite-core.js` |
| `recovery` | 1.0.2 | `PWA-Export-Recovery`; complete runtime |

All candidates share the loopback origin and one PWA scope. The failed and
recovery workers include `Libraries/secure-sqlite-core.js` as a precache entry
and identify separate cache/application versions.

## Automated browser results

| Test | Result | Evidence |
|---|---|---|
| SpiderBasic compile and four PWA exports | PASS | Build script completed with SpiderBasic 4.00 and PWA Builder 0.7.0; generated manifests and worker identities validated. |
| Same-origin candidate routing and required runtime | PASS | All four routes returned the expected worker; the failed candidate's required core returned HTTP 404, while baseline, 1.0.1 and recovery returned HTTP 200. |
| Responsive WebUI and PWA initialization | PASS | Current build rendered the database controls, PWA status and public module initialization on the loopback origin. |
| Database create, insert, update, delete and repeated commits | PASS | Synthetic database changes persisted across repeated commits; unique operation IDs fixed the earlier `STORAGE_CONFLICT`. |
| DirtyGuard edit/commit transition | PASS | Status showed DirtyGuard 1 during an edit and 0 after the persistent commit. |
| Wrong-password rejection and retry | PASS | The app displayed `ERR_ENVELOPE_AUTH`; the failed job was released and a subsequent correct unlock succeeded. |
| Failed 1.0.2 candidate | PASS | Public update check reported the failed install; the old 1.0.1 worker/cache remained active with no waiting/installing worker. |
| Reload and data retention after failed update | PASS | Public `ReloadPage()` reloaded 1.0.1; the database reopened and the synthetic record remained readable. |
| Recovery candidate build and update availability | PASS | Complete 1.0.2 worker was recognized as an update with a distinct cache identity. |
| Recovery worker activation on current build | PASS | The recovery version/cache was observed active after app tabs were closed. |
| Recovery database read/write after activation | PASS | Recovery 1.0.2 activated; synthetic records were read, modified, committed and read again after public `PWA::ReloadPage()`. |
| Controlled test-Origin outage with database CRUD | PASS | With the server's Origin outage active, HTTP cache was cleared, the service worker served the app/runtime resources, and synthetic CRUD and reload/read passed; `navigator.onLine` remained `true`. |
| Full browser network-offline emulation with database CRUD | PASS | Separately, Playwright network emulation set `navigator.onLine` to `false`; service-worker reload and persistent write/reload/read passed. No system network settings were changed. |
| Ambiguous commit resolution | BLOCKED / NOT TESTED | The integrated export lacks the SecureSQLite test-only fault-injection hook and `diagnostics.sessionForTest`. Public `ResolveCommit()` cannot produce a controlled `STORAGE_COMMIT_UNKNOWN` outcome. Historical Phase060 test-tree simulations are separate module evidence, not an integrated result. |
| Update application with multiple app tabs | PASS | With multiple app tabs open, `ApplyUpdate` surfaced the close-other-tabs error. |
| SecureSQLite cross-tab locking and sequential writes | PASS | The second page received `STORAGE_BUSY`; after the first page locked its session, the second opened and committed, and the first read that record after reopening. DirtyGuard remained independent per page. |
| Storage marker scan | PASS (limited) | 56 synthetic markers were not found in LocalStorage, SessionStorage, 235 Cache Storage resources, or values in two IndexedDB databases. This bounded scan is not a cryptographic security proof. |
| Automated native installation/dialog handling | NOT TESTED | Installation was covered by the user's manual block C; no automated native dialog handling was performed. |

An earlier browser attempt showed an apparent 1.0.2 activation followed by a
missing-runtime 404. The controlled retest above did not reproduce that
outcome: the incomplete candidate was rejected and the 1.0.1 cache remained
active. Its original trigger is not established, so it is retained here as a
historical, unreproduced observation rather than attributed to a product fix.

The test-server controller also exposed a concrete logging fault: its request
error handler appended to the same file that PowerShell held open for redirected
stderr. The channels are now separate; repeated candidate switches and browser
requests completed without the former sharing-violation exit.

The current browser-session URL used for the final automated run was
`http://127.0.0.1:64610/`. The owned test server was returned to candidate
`100` / app 1.0.0, left online, and verified against its controller metadata,
process command line, Run-ID and health endpoint (PID 18596). After the user's
manual acceptance, it was stopped through the controller after re-verifying
ownership. Test exports and the isolated automated profile
`C:\Users\Thors\AppData\Local\Temp\PWA-Phase732-Automated-fce020b5ccc64cef8a2ab04042241e6a`
and synthetic test data were retained; no PWA was automatically uninstalled
and no browser profile or data was deleted. The port is dynamically selected
on later starts.

The initial readiness timeout was caused by waiting for the post-activation
`Offline ready 1` state before performing the necessary reload under the newly
active service worker. The retest waited for worker activation and then
reloaded; the recovery and offline checks passed. During the failed-update
sequence, the recovery route was only enabled after the rejected worker
reached `redundant`, avoiding a route change while its install was unresolved.

An additional SecureSQLite Node test-suite attempt is not an integrated
Phase-7.3 result: `npm.cmd test` reported 65/73 tests passing, while eight
test files could not load absent generated
`dist/phase0442a5/sqlcipher.mjs` and
`dist/phase0443_5b-fault/sqlcipher.mjs` artifacts. No source was changed and no
artifacts were generated. No actual storage exhaustion was performed.

The actual wrong-password test did not disclose a password or add password
text to logs. The test used synthetic passwords only.

## Candidate and export evidence

PWA export hashes:

| Candidate | `sw.js` | `pwa-register.js` | `app.js` |
|---|---|---|---|
| 100 | `4fa204dd57d9330f5d7acc0bb1ba89c1767a6a4ec54c560ffa3aeb648fc66487` | `e8705041056cb850903425114b9118e21a857093861b21fe3a4e21314e754d43` | `cae753b741b0011a4467a67db5f46d6a580096962a2503cae99a9062fcdc6f91` |
| 101 | `d5add4c09d1add64862430eaa25b01d063e2777fa440b922eb898ada5a93af59` | `47bc518e755611ca112d288867f39fc93975abdadcb2e3a0df70cd98d3b1c56b` | `cae753b741b0011a4467a67db5f46d6a580096962a2503cae99a9062fcdc6f91` |
| failed | `d0c9c483f3b6cd1782418f21ee86a33cbdca63f71268088a9da27f7eed7fe456` | `6ecb0f5985b810569bb0eb4010aa9056e299bd20ce7d3e0c3d3074522e890d2f` | `cae753b741b0011a4467a67db5f46d6a580096962a2503cae99a9062fcdc6f91` |
| recovery | `3836af723323aeac2029d3ccde35e4b878325ca829b4223d9d2ad46768cef2d2` | `6ecb0f5985b810569bb0eb4010aa9056e299bd20ce7d3e0c3d3074522e890d2f` | `cae753b741b0011a4467a67db5f46d6a580096962a2503cae99a9062fcdc6f91` |

## Security

SB-001 remains **OPEN – RISK ACCEPTED WITH RESTRICTIONS** and is limited to
trusted local development directories. No password was stored in the app,
test source, configuration or report. The browser database remains under
SecureSQLite's own persistent storage architecture. No cache-storage plaintext
database copy was introduced by the test app.

The marker scan used only synthetic values and did not reveal a plaintext copy
in the inspected browser storage areas. It does not establish encryption
strength, exhaustively inspect browser storage, or replace SecureSQLite's
independent security evidence. SB-001 remains **OPEN – RISK ACCEPTED WITH
RESTRICTIONS**, limited to trusted local development directories.

The fixed commit operation ID was a confirmed test-application defect: the
second successful database change failed with `STORAGE_CONFLICT` because the
operation identity was reused with different metadata. The test application
now generates a fresh operation ID for each public `Commit()` call and keeps
DirtyGuard set until persistent success or a confirmed `ResolveCommit()`.
Async errors now surface the specific public job error, release the completed
job, and allow a subsequent correct unlock.

The build now preserves `Reports/Automated-Results.json` during `-Rebuild`,
uses a unique content-derived cache identity for each 1.0.2 candidate build,
and matches the preload's anonymous credentials mode to the runtime fetch.
No production PWA toolkit, WebUI or SecureSQLite source was changed.
