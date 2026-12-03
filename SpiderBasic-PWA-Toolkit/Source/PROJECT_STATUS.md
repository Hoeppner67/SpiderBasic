# Project status

Status date: 2026-12-03.

## Phase 7 – Browser functions

**Status: PASS for Phase 7.1.** Version 0.7.0 adds `PWA::SetDirtyGuard`,
`PWA::GetDirtyGuard`, and `PWA::ReloadPage`. Implementation, automated
simulations, and the user-confirmed 7/7 manual browser acceptance are
complete. This status does not constitute a general publication approval.

## Phase 7.2 – Manager and IDE acceptance
**Status: PASS.** The internal Phase 7.2 SpiderBasic project, full 0.7.0
PWA export, Manager/Builder test binaries, fixtures, and manual A–G guide are
prepared under `Source/Tests/Phase72 Manager-IDE-Acceptance ÖÜ/`. PureBasic
6.41 x64 and SpiderBasic 4.00 builds, Builder CLI validation/dry-run/diagnose/
build, Phase 1 smoke regression, and Phase 6.5 SaveGuard regression passed.
The existing Phase 7.1 loopback test-server controller is reused without
modification; its four Phase 7.2 aliases point to the same export and are not
separate app versions.

No native GUI, browser dialog, or IDE automation was performed. The user
confirmed all seven Phase 7.2 manual acceptance blocks A–G as PASS; no
additional GUI observations or measurements were supplied. No personal IDE,
browser, network, or port settings were changed by the automated work.
The only product-source correction allows omitted `build.htmlFile` when the
existing unique-HTML auto-detection path applies; a present non-string value
is still rejected. The bilingual user guide now documents verified external
tool tokens and states that no post-web-export trigger is documented.

The 7/7 result is manual user evidence, not a general publication approval.

Internal report: `Source/Reports/Phase72-Manager-IDE-TestReport.md`.
Manual instructions: `Source/Reports/Phase72-Manual-Manager-IDE-Acceptance.md`.
The user and source 0.7.0 candidate packages were independently verified
outside the project tree; their hashes are recorded in the adjacent external
`SHA256SUMS.txt`.
The previous 0.6.0 packages remain untouched. Phase 7.2 is PASS; these candidate
packages do not approve publication.

## Phase 7.3 – PWA, WebUI and SecureSQLite integration

**Status: PASS (Phase 7.3, limited scope).** The corrected internal SpiderBasic
application and all four PWA candidates remain under `Source/Tests/Phase73/`.
Isolated Edge checks now pass the failed-update rejection (`installing` to
`redundant`), retention of the active 1.0.1 worker/cache/data, recovery to
1.0.2, and database reads/writes after the recovery update and a public
`ReloadPage()` reload. Synthetic CRUD also passed during a controlled
test-Origin outage and after a separately emulated full browser network
offline reload. The Origin-outage test kept `navigator.onLine` true; the
network-offline test set it false in the isolated Playwright context. Both
conditions are reported separately.

Two same-origin app pages verified `STORAGE_BUSY`, release after the first
database session was locked, subsequent writes from the second page, and
visibility of that committed record after the first page reopened the
database. DirtyGuard state remained independent per page. A limited scan of
56 synthetic markers found no plaintext matches in LocalStorage,
SessionStorage, Cache Storage resources, or IndexedDB object-store values;
this is not a cryptographic proof.

The user confirmed manual acceptance A–F as PASS (6/6): WebUI surface and
initialization; encrypted database and record management; installation and
offline restart; DirtyGuard and persistent storage; update and recovery with
data retention; multiple instances and database conflicts. These are manual
user results; no additional observations are inferred.

Integrated unknown-commit injection remains **BLOCKED / NOT TESTED**: the
prepared export does not include the SecureSQLite test-only fault-injection
hook or `diagnostics.sessionForTest`, and the public `ResolveCommit()` API
does not inject an ambiguous result. The user approved deferral for PWA Toolkit
1.0.0; the test remains unpassed, and the release blocker is **RESOLVED BY
APPROVED DEFERRAL** for that scope only. Historical Phase060 test-tree
simulations remain separate module evidence and are not an integrated PASS.
The supplementary SecureSQLite Node suite reported 65/73 PASS; eight test
files were blocked by missing generated artifacts. Those blocked files are
not recorded as product failures.

The owned server was verified by ownership metadata and stopped through its
control script after acceptance. Test exports, the isolated automated Edge
profile and synthetic test data were retained; no personal profile or test
data was deleted. Detailed results and manual outcomes are in
`Source/Reports/Phase73-IntegratedApplication-TestReport.md` and
`Source/Reports/Phase73-Manual-Integrated-Acceptance.md`.

The test-app fixes from Phase 7.3.1 remain internal: unique commit operation
IDs, surfaced async job errors, protection against unrelated writes while a
commit is unresolved, and a Resolve-commit control. Changed 1.0.2 candidates
have distinct cache identities. The controller's host stderr and application
error logs remain separated. No product PWA, WebUI or SecureSQLite source,
public interface, release binary or release package was changed; toolkit
version 0.7.0 remains unchanged. No passwords or real user data were written
to source, configuration, logs or reports. SB-001 remains
`OPEN – RISK ACCEPTED WITH RESTRICTIONS`, limited to trusted local development
directories. Phase 7.3 PASS is a test-phase outcome, not a SecureSQLite
security clearance or publication approval.

## Phase 8.1 – Release readiness

**Status: PARTIAL; publication is not approved.** Phase 7.3 is closed for the
integrated test scope with the approved unknown-commit deferral documented.
The controlled storage-failure simulations passed; actual Origin quota
exhaustion remains **NOT TESTED**, deferred with user approval for version
1.0.0. SB-001 remains open and restricted.

The current review found unresolved redistribution evidence for
PureBasic-linked executable components, and the internal SecureSQLite test
exports have no separate SecureSQLite license grant. The existing 0.7.0
candidate archives are absent from their previously documented external path,
so their contents and hashes could not be rechecked. The current release
builder maps `Demo/` to `Examples/`, contrary to the required package layout;
its Source-package copy rules also include generated Phase 7.3 exports,
Playwright dependencies, and local test logs/state. Linux and macOS native
builds and runtime tests remain **NOT TESTED**. No packages were created,
product files changed, or Git metadata modified in Phase 8.1.

Internal report: `Source/Reports/Phase81-ReleaseReadiness.md`.

## Phase 8.2/8.3 – Licensing and release candidates

**Status: PARTIAL; publication is not approved.** The linked PureBasic SHA-2
plugin was traced to RHash-derived SHA-224/256/384/512 and byte-order objects
in the standard `CipherSHA2` compiler archive; the identified source uses the
RHash BSD Zero Clause License, which permits binary redistribution. The exact
upstream revision is not embedded, but under the supplied PureBasic terms
this does not create a separate license blocker for compiled applications.
The inventoried WebUI-owned documentation resources are covered by the
included WFUL 1.0; its license and required notices are retained, and no
additional project-specific confirmation is required by the supplied terms.
No concrete license blocker remains for the inventoried contents. This does
not constitute a general publication approval.

The approved package decisions are applied: WebUI and SecureSQLite modules and
generated test exports are excluded; Linux/macOS checks are deferred for
version 1.0.0; Git is not a publication prerequisite; missing historical
candidates are replaced without searching their old path. The package root
now uses `Demo/`, and the Source package uses a bounded development-file
selection. New candidate archives were built and independently validated
against the earlier Phase 8.2/8.3 source snapshot; their hashes remain
documented in the external candidate directory. They do not include Phase
8.3.1/clarification notice/report updates and still carry the earlier
`NOT FOR PUBLIC REDISTRIBUTION` status. No new packages were created in the
final license review; technical validation does not itself constitute
publication approval.

The real Origin quota test remains **NOT TESTED** with its user-approved
deferral. The integrated unknown-commit test remains **BLOCKED / NOT TESTED**
with its approved deferral. SB-001 remains **OPEN – RISK ACCEPTED WITH
RESTRICTIONS**, limited to trusted local development directories. Linux and
macOS remain **NOT TESTED** under the approved scope decision.

Internal report: `Source/Reports/Phase82-83-ReleasePreparation.md` (including
the targeted license findings and final clarification).
No product feature or public interface changed. The toolkit remains 0.7.0;
no Git setup, commit, or tag was created.

## Phase 8.4 – Version 1.0.0 release preparation

**Status: PASS for the approved local Windows-x64 release scope.** Toolkit,
module, Builder, and Manager identifiers are 1.0.0. PureBasic 6.41 x64
Builder/Manager builds, independent user/Source package verification, and
SpiderBasic 4.00 example and PWA-export checks passed. The two local archives,
release notes, and checksum manifest are in the external Phase 8.4 release
directory; the archives were independently rechecked after final documentation
updates. The bilingual documentation is identical in both packages.

A browser smoke test on a fresh 1.0.0 export confirmed the active service
worker, offline-ready cache, blocked uncached network request while offline,
and successful reload of the cached app. The browser test harness's online
indicator was not used as evidence. Actual Origin quota exhaustion remains
NOT TESTED under the approved deferral; the integrated unknown-commit test
remains BLOCKED / NOT TESTED under its approved deferral. SB-001 remains
**OPEN – RISK ACCEPTED WITH RESTRICTIONS**, limited to trusted local
development/export directories. Linux and macOS remain NOT TESTED, with no
native compatibility guarantee.

WebUI and SecureSQLite modules and generated integration-test exports are
excluded. No internet publication, Git setup, commit, or tag was performed.
See `Source/Reports/Phase84-Release100.md` and `Source/Reports/Release-Checklist.md`
for package names, verification scope, and preserved limitations.

## Phase 6.6 – Security corrections

**Status: PARTIAL.** The 0.7.0 build now uses Windows `CREATE_NEW`/no-replace
and POSIX `O_EXCL`/`O_NOFOLLOW` for security-sensitive temporary UTF-8 files.
PWA publication rechecks existing output fingerprints immediately before
replacement and records installed fingerprints for rollback checks. The
independent security review passed the concrete no-replace and stale-output
cases, while pathname-based publication remains limited against a concurrent
hostile writer. Native macOS verification, concurrent reparse-point/race
verification, and manual Manager/IDE acceptance remain open. The overlapping
Phase-7.1 browser-dialog and update acceptance is now user-confirmed PASS; it
does not close the independent Phase-6.6 native/race or Manager/IDE checks.

## Phase 6.7 – Risk assessment

**Status: COMPLETE for decision support; Phase 6.6 remains PARTIAL.**

**SB-001 risk acceptance:** The user has expressly selected Option A for
trusted local development directories only. Status:
`OPEN – RISK ACCEPTED WITH RESTRICTIONS`. This acceptance excludes elevated
administration, shared/publicly writable directories, and non-trusted
concurrent writers. It is not a publication approval.

The residual publication finding remains **OPEN – RISK ACCEPTED WITH
RESTRICTIONS** for trusted local development directories only. It is not
remediated or closed and does not approve general publication. No security
correction or package was newly applied in Phase 6.7.

### Remaining publication blockers

* SB-001 remains `OPEN – RISK ACCEPTED WITH RESTRICTIONS`; accepted only for
  trusted local development directories, not a general release approval.
* Phase 7.1 manual browser acceptance: PASS, user-confirmed 7/7.
* Controlled storage-failure simulations: PASS. Real Origin quota exhaustion:
  NOT TESTED; deferred for version 1.0.0 with explicit user approval.
* Manager GUI: PASS in the user-confirmed Phase 7.2 manual acceptance.
* SpiderBasic IDE integration: PASS in the user-confirmed Phase 7.2 manual acceptance; no active IDE settings were changed.
* Native Linux: NOT TESTED.
* Native macOS: NOT TESTED.
* PureBasic SHA-2 redistribution: PASS for compiled applications under the
  supplied PureBasic terms; no separate notice requirement applies to the
  regular compiler plugin.
* WebUI resource rights: PASS for inventoried WebUI-owned documentation under
  WFUL 1.0; license and required notices are retained.

## Phase 7.1 – Practical browser acceptance

**Status: PASS.** All mandatory automated checks and controlled storage-failure
simulations passed. The user explicitly confirmed all seven manual browser
blocks as PASS (7/7). The real Origin quota test remains **NOT TESTED** under
the user's approved deferral for version 1.0.0; this release blocker is
resolved by approved deferral, not by treating the test as passed.

| Block | Manual result |
|---|---|
| A – DirtyGuard and `ReloadPage()` | PASS (user-confirmed) |
| B – Installation and Standalone | PASS (user-confirmed) |
| C – Offline restart and data persistence | PASS (user-confirmed) |
| D – Successful update | PASS (user-confirmed) |
| E – Failed update | PASS (user-confirmed) |
| F – DirtyGuard and update | PASS (user-confirmed) |
| G – Multiple app instances | PASS (user-confirmed) |
| **Total** | **7/7 PASS** |

### Phase 7.1e – Combined manual acceptance app and handoff

The internal SpiderBasic application is
`Source/Tests/Phase71-ManualAcceptance.sb`; its reproducible build script is
`Source/Tests/Build-Phase71-ManualAcceptance.ps1`. The verified SpiderBasic
4.00 compiler and PWA Builder 0.7.0 produced complete exports:

| Version key | Application version | Export directory | Result |
|---|---:|---|---|
| `100` | 1.0.0 | `PWA-Export` | Full export |
| `101` | 1.0.1 | `PWA-Export-101` | Full valid update |
| `failed` | 1.0.2 | `PWA-Export-Failed` | Deliberately missing `app.js` |
| `recovery` | 1.0.2 | `PWA-Export-Recovery` | Full valid recovery update |

All variants use toolkit 0.7.0, one app identity, relative asset URLs, one
scope, and the same origin when switched through the control server. The
failed candidate and valid recovery candidate share the 1.0.2 worker; the
failure is its missing `app.js`. The earlier white-page result was caused by
absolute compiler output/library paths. The internal build script now compiles
from each export directory with relative output and runtime paths; rebuilt
HTML contains no `file:///` or absolute Windows asset links.

**Automated real-browser rendering: PASS.** In an isolated headless Edge profile at
`http://127.0.0.1:50615/index.html`, the full UI rendered with the actual
status, synthetic-data, DirtyGuard/reload, installation, update and event-log
gadgets. The page reported toolkit 0.7.0, app 1.0.0, Builder 0.7.0,
`PWA supported: 1`, `Offline ready: 1`, and `Last error: None`. Public-module
initialization and status events appeared in the app log; the service worker
was activated and its versioned cache existed. No application script
exceptions, failed app assets, or failed network loads occurred. Edge made
one automatic request for `/favicon.ico`, which returned 404; this did not
prevent rendering or PWA initialization.

**Server/version verification: PASS.** The existing control server retained
one loopback origin while serving 1.0.0 (`app.js` 200), 1.0.1 (`app.js`
200), failed 1.0.2 (`app.js` 404), and recovery 1.0.2 (`app.js` 200). The
manifest identity, scope `./`, and start URL `./index.html` matched across
variants. The test server was subsequently shut down through its
ownership-checked control script. Test exports and the isolated browser
profile were retained.

No native GUI or browser-dialog automation was used. The user manually
performed and confirmed all seven blocks; do not repeat them as part of this
closure. The origin-only offline control does not set the OS/browser network
offline state. A real Origin quota exhaustion was not attempted.

| Area | Current status | Remaining item |
|---|---|---|
| Internal app/export | PASS | Reproducible source, build script and four exports retained under the test root. |
| Browser UI startup | PASS | Full UI and public PWA initialization observed in isolated Edge. |
| Manual browser acceptance | PASS (user-confirmed) | 7/7 blocks A–G. |
| Controlled storage-failure simulations | PASS | First-install/update precache, Cache Storage open/write denial, runtime-cache failure, readiness, error reporting, bounded retry behavior. |
| Real Origin storage quota | NOT TESTED | User-approved deferral for version 1.0.0; release blocker resolved by approved deferral. |
| Security | `OPEN – RISK ACCEPTED WITH RESTRICTIONS` | SB-001 remains unchanged; no general publication approval. |
| Manager GUI | BLOCKED | Prior GUI workflow incident; no automated GUI action permitted. |
| SpiderBasic IDE integration | NOT TESTED | External-tool integration and invocation. |
| Native platforms | NOT TESTED | Linux and macOS verification. |
| Redistribution rights | PASS for inventoried contents | PureBasic SHA-2 compiled-program use and WebUI-owned documentation are covered by the supplied terms and included required notices. |

Manual synthetic-data testing uses the application's LocalStorage path and
was user-confirmed for reload/offline/update scenarios. It does not create
new IndexedDB evidence. Earlier automated IndexedDB checks remain separately
documented in the Phase-6 and Phase-7.1c results. SB-001 stays
`OPEN – RISK ACCEPTED WITH RESTRICTIONS`, limited to trusted local development
directories. Phase 7.1 is **PASS** but is not a general release approval.
Version 0.7.0, product sources, public interfaces, existing binaries and
release packages were not changed; no commit or tag was created.

## Phase 7.1b – Builder and bridge continuation

**Historical status: PARTIAL; later superseded by final Phase 7.1 PASS.** The current source Builder was freshly compiled and
completed both validation and full build with exit code 0. It produced a valid
manifest, `pwa-register.js`, `sw.js`, HTML integration and icons. The real
Status PWA ran in Edge with `window.spider` and `SpiderBasicPWABridge`;
DirtyGuard state transitions and reload/reload-fragment preservation passed.
The active service worker, cache and offline-ready state were present.
Manual PWA installation, standalone launch, actual offline restart, update
activation and persisted-data acceptance were subsequently user-confirmed
PASS in the final 7.1 acceptance.

## Phase 7.1c – Practical update and offline closure

**Historical status: PREPARED / PARTIAL; later superseded by final Phase 7.1 PASS.**

* The package Builder extracted for comparison reported the package hash
  `83C2BAC3792BBB2D09F9CB8687F12CC69AAB9BACEEF11EA19CA5B232B46AC0C5`;
  independent package extraction already reported version and `/XP` rebuild behavior.
* The stale temporary Builder `4BDA4CF888E059377CE67A9F3552FF85E58DB636CF37639DB21BA77B27A2AA34`
  is not a valid test tool. The fresh source Builder
  `9965FAE60F3E5153C3C84F4E24BDAF539B3DE19E8FAABCB003BE795C506FE5CD`
  passes version, validate and build.
* Reload, IndexedDB persistence, active controller, offline reload and
  non-cached-resource failure passed in the isolated Edge context.
* Application 1.0.0 and synthetic data passed. Same-origin update activation
  was later completed and user-confirmed PASS in final manual blocks D–G.

The actual Origin quota test remains NOT TESTED under the user's approved
version-1.0.0 deferral.

## Phase 7.1d – Port conflict and update closure

**Historical status: PREPARED / PARTIAL; later superseded by final Phase 7.1 PASS.** Port 55410 was owned by PID 4 (System);
no foreign process was terminated and no system-wide reservation was changed.
Port 64746 was verified for 1.0.0 and port 59896 for a fresh 1.0.1 origin.
A same-origin update sequence was not established at that stage. User-confirmed
manual results later completed the successful and failed update blocks,
installation, standalone and offline restart.

## Phase 7.1d – Port conflict and same-origin update preparation

**Historical status: PREPARED / PARTIAL; later superseded by final Phase 7.1 PASS.** Port 55410 was listened on by PID 4
(System), with no controlled HTTP reservation for that port. No system-wide
port reservation was changed and no foreign process was terminated. Dynamic
loopback-port selection is now implemented in the test server; port 64746 was
verified for 1.0.0 and later 59896 as a fresh-origin 1.0.1 attempt.

A same-origin 1.0.0 -> 1.0.1 update had not been completed at that stage.
The later final manual browser acceptance confirms these blocks as PASS.

## Phase 7.1a – SpiderBasic export chain

**Historical status: PREPARED / BLOCKED; export blocker resolved in Phase 7.1e.** The previously missing export chain is now
identified: the earlier minimal test used `--javascript` without producing a
complete HTML, library, and runtime WebApp export. The real `Status.sb`
export was successfully compiled with proven compiler parameters and loaded
in Edge; `window.spider` was present and the application rendered. The PWA
Builder did not yet produce a bridge-enabled export in the isolation attempt,
The exact path cause was corrected in the internal build script; all A–G
manual acceptance was subsequently confirmed PASS by the user.

## Phase 6

**Status: PARTIAL.** Version 0.6.0 and public interfaces remain unchanged.
Phase 6.5 now includes a centralized save guard in `Builder/PWA-Core.pbi`.
New Manager projects use the explicit `spiderbasic-pwa-project` /
`formatVersion: 1` marker and a `.pwa.json` default name. Recognized legacy
`schemaVersion: 1` project files remain saveable; foreign, malformed, empty,
binary, unsupported, directory, and ambiguous targets are rejected before
replacement. The isolated `Phase65-SaveGuard.ps1` regression passed, including
byte-preservation of rejected targets. Builder and Manager compiled with
PureBasic 6.41 x64 `/XP`. Native hard-link race behavior, OS write-failure
simulation, and junction tests remain NOT TESTED.
The updated 0.6.0 user and Source archives were rebuilt in an external
temporary release directory and independently passed package, `/XP`
compilation, module-probe, and SpiderBasic example checks. Their SHA-256
values are recorded in the Phase-6 test report.
The independent Phase 6.5 security review found two residual MEDIUM findings
in general PWA publication and temporary-file exclusivity; they are documented
in the report and were not expanded into this narrowly scoped correction.
No new Phase 6.2/6.3 evidence was present in the status/test reports after the
URL/resource correction when this acceptance continuation began. New results
from the continuation are itemized in the
[Phase-6 test report](Reports/Phase06_TestReport.md).
The latest CLI validation and full build succeeded for a real SpiderBasic
Status export copied to a Unicode temporary path, including a `C:/.../` output
path. This is not a GUI or browser-installation acceptance. A Manager GUI
save attempt wrote its test configuration to a Copilot plugin `mcp.json`
instead of the intended test location; the original contents were not found,
so further mutating GUI actions are paused pending trusted recovery. IDE
external-tool settings were not configured. `Templates.prefs` still matches
its backup; `SpiderBasic.prefs` now differs only in the `RecentFiles` section.
That list was not restored because intervening entries may belong to the user.
Product sources and user documentation are in the project root: `Builder/`,
`PWA.sbi`, `Demo/`, `Documentation/`, the READMEs, and license files. `Source/`
contains development guidance, documentation sources, templates, scripts,
tests, and reports only.

The superseded source copies and previous release output are preserved outside
the active project in
`C:\Users\Thors\Documents\Entwicklung\SpiderBasic-PWA-Toolkit-Archive-2026-12-01`.
The current Source inventory and file-level changes are recorded in
[Source-Cleanup.md](Reports/Source-Cleanup.md).

## Release status

The 0.6.0 user and Source packages are maintained outside the project at
`C:\Users\Thors\Documents\Entwicklung\SpiderBasic-PWA-Toolkit-Release-0.6.0-Phase6-Acceptance-2026-12-01`.
The user and Source packages are unchanged by this Phase-7.1 closure. The
Source archive was independently extracted, checksum-verified, and compiled
in the earlier Phase-6 acceptance; it does not include this closure's newer
internal reports. Both package SHA-256 values were checked against the
existing `SHA256SUMS.txt`. No 0.7.0/1.0.0 release package was created.

## Verification summary

* Documentation generation and validation passed: 221 HTML pages, 7,082 local
  links, API/data consistency, navigation, search coverage, and reproducible
  output.
* The documentation was opened from `file://` in Edge. Search, language
  switching, command navigation, copy, syntax highlighting, theme switching,
  and the responsive menu passed interactive checks.
* Phase-1 smoke/repeat passed against the Bridge export. Its Status-export
  invocation reports `spiderbasic/init.js` missing although that export keeps
  the runtime under `spiderbasic/libraries/javascript/`; this fixture/layout
  mismatch is not counted as a Status smoke pass or a confirmed product fault.
* Phase-3 resource discovery passed again against real Bridge and SQLite
  exports. Phase-4 passed with the Manager-style absolute `C:/.../` output
  path and trailing separator. `Configuration::Load` now recognizes either
  Windows path separator, with a regression for the saved-configuration case.
* The real Status PWA rendered in an isolated Edge context and after offline
  reload; the status bridge reported supported, offline-ready, offline, and
  version 0.6.0. This was not an installed-app test.
* The Status-export update test passed for invalid-update retention, multi-tab
  refusal, successful activation, old-cache cleanup, and IndexedDB
  persistence. The Worker test now simulates named `QuotaExceededError`
  rollback; real first-install quota exhaustion remains untested.
* PureBasic 6.41 x64 independently compiled the Builder, Manager, and module
  probe. SpiderBasic 4.00 compiled the three published examples and the three
  included Phase-5 regression examples from the Source package.

## Remaining publication conditions (outside Phase 7.1)

* **SB-001:** remains `OPEN – RISK ACCEPTED WITH RESTRICTIONS`, accepted only
  for trusted local development directories. It is not fixed or closed and
  does not grant general publication approval.
* **Storage quota:** controlled failure simulations PASS. Actual Origin quota
  exhaustion is **NOT TESTED**, with explicit user-approved deferral for
  version 1.0.0; the Phase-7.1 quota blocker is resolved by that approved
  deferral.
* **Manager GUI:** full workflow remains blocked pending trusted recovery and
  safe manual acceptance after the prior file-selection incident. No GUI was
  automated in this task.
* **SpiderBasic IDE:** external-tool setup and invocation remain NOT TESTED.
  Existing preference differences were not changed or restored.
* **Redistribution (updated in Phase 8.3.1):** SHA-2-derived code in the
  compiled PureBasic applications is covered under the supplied PureBasic
  application terms; WebUI-owned documentation is covered under WFUL 1.0 with
  its license and required notices retained. No concrete license blocker was
  identified for these inventoried contents.
* **Platform coverage:** native Linux/macOS compilation and runtime remain
  NOT TESTED. Dynamic app resources remain application-specific.

The actual 7/7 manual browser result and automated evidence are consolidated
in the [Phase-7 browser report](Reports/Phase7-BrowserFunctions.md), the
[Phase-6 test report](Reports/Phase06_TestReport.md), and the
[release checklist](Reports/Release-Checklist.md). The existing 0.6.0
packages and their checksums remain unchanged. No 0.7.0/1.0.0 publication
package was created; no product source, binary, user documentation, commit or
tag was changed or created.
