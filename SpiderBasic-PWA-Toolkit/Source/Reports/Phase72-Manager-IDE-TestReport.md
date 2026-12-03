# Phase 7.2 – Manager and IDE acceptance test report

Status: **PASS**. Automated CLI, build, and regression checks passed and the
user confirmed all seven manual Manager/IDE blocks A–G as PASS. No additional
GUI observations or measurements were supplied. Toolkit version remains 0.7.0.

## Scope and safety

This work prepares an internal Manager/IDE acceptance project. It does not
constitute a release approval, and does not change public module interfaces.
All generated tools, exports, fixtures, and reports are under:

`Source/Tests/Phase72 Manager-IDE-Acceptance ÖÜ/`

Only the reproduced optional-HTML configuration validation defect was fixed.
The user-facing bilingual IDE guide was corrected from verified SpiderBasic
external-tool documentation. Required SBML headers were added to three
Phase 7.1 internal test resources so the independent source-package check can
verify them. The package builder now excludes generated Phase 7.2 outputs
while retaining the app source, fixtures, and reports. No personal IDE
preferences, browser profiles, network settings, or system port reservations
were changed. No GUI automation, native dialog automation, commit, tag, or
Phase 7.3 work was done.

## Internal test project

| Item | Location or value |
|---|---|
| SpiderBasic source | `ManagerAcceptance.sb` |
| Build script | `Build-Phase72-ManagerAcceptance.ps1` |
| Project config | `ManagerAcceptance.pwa.json` |
| Full PWA export | `Export/` |
| Test Builder | `Tools/PWA-Builder.exe` |
| Test Manager | `Tools/PWA-Manager.exe` |
| Missing-Builder fixture | `Tools/No-Builder/PWA-Manager.exe` |
| Automated results | `Reports/Automated-Results.json` |
| Diagnostic report | `Reports/diagnostics.json` |
| Application version | `1.0.0-phase72` |
| Toolkit / Builder version | `0.7.0` |

The export uses a path containing spaces and non-ASCII characters. It includes
synthetic image and JSON resources, a dynamic JSON query URL, and generated
192, 512, maskable 512, Apple 180, favicon 32, and favicon 16 pixel icons.
The app's SpiderBasic code calls public PWA module functions; it does not
replace PWA behavior with private bridge calls.

The existing `Phase71-Control-TestServer.ps1` logic is reused without
behavioral changes; only its required SBML header was added. The test build
creates four directory junction aliases required by its existing startup
contract; all four resolve to this one Phase 7.2 export. They are not
distinct versions. Do not use the Phase 7.1 version-switch controls for this
acceptance.

## Automated results

| Check | Result | Evidence |
|---|---|---|
| PureBasic 6.41 x64 Builder and Manager compilation with `/XP /DPIAWARE` | PASS | Reproducible Phase 7.2 build script |
| SpiderBasic 4.00 export and PWA Builder 0.7.0 full build | PASS | `Export/index.html`, `app.js`, manifest, registration script, worker and runtime files |
| CLI validate, dry-run, diagnose and build | PASS | `Reports/Automated-Results.json` |
| Dynamic JSON query URL in worker precache | PASS | `Export/sw.js` lists `./assets/dynamic-fixture.json?revision=phase72` |
| Synthetic image and generated icon dimensions | PASS | Build-script assertions |
| Phase 1 smoke regression against current Builder/Core | PASS | Re-run in `Regression-Phase1-Smoke-Phase72-Final/` |
| Phase 6.5 SaveGuard regression against current Core | PASS | Re-run in `Regression-SaveGuard-Phase72-Final/` |
| Manager command-line integration and error handling source checks | PASS | Automated build result; GUI behavior not inferred from this check |
| Reuse of Phase 7.1 server mappings | PASS | All four aliases resolve to the Phase 7.2 `Export/` |
| Existing loopback controller and app asset delivery | PASS | Owned controller health check passed; index, app, manifest, registration script, worker, query JSON, and synthetic image returned HTTP 200 |
| Manager GUI interaction | PASS (user-confirmed) | Manual blocks A–E and G |
| SpiderBasic IDE external-tool interaction | PASS (user-confirmed) | Manual block F |
| Browser rendering / manual PWA behavior | PASS (user-confirmed) | Manual block G |
| Native hard-link race, junction privilege, simulated OS write failure | NOT TESTED | Retained Phase 6.5 limitations |

At handoff, the existing controller is started for this test root on its
dynamically selected loopback port. Its health check passed and direct HTTP
requests for the app entry, SpiderBasic JavaScript, manifest, PWA registration
script, service worker, dynamic-query JSON fixture, and synthetic image all
returned HTTP 200. No browser was launched; rendering and manual interaction
remain NOT TESTED. Stop the owned controller with the command in the manual
acceptance guide.

### Reproduced defect and correction

The Phase 1 regression showed that a project with an omitted
`build.htmlFile` was rejected by the supported-project-root check even though
configuration loading already supports automatic detection of a unique HTML
entry point. `Builder/PWA-Core.pbi` now permits the key to be absent while
continuing to reject a present non-string value. The final smoke regression
passed, including automatic HTML detection, validation failures, path/resource
protection, idempotent output, and rollback.

`Source/Tests/Phase1-Smoke.ps1` was also corrected so old hidden backup
directories are not copied into new fixtures and the newest relevant backup
is selected. The focused smoke regression passed after both changes.

## Manual acceptance state

The instructions in `Phase72-Manual-Manager-IDE-Acceptance.md` identify the
concrete Manager controls and fixtures. The user confirmed blocks A–G as
PASS. No IDE settings or browser profiles were changed by the assistant.

## Documentation and packaging

`Source/Documentation-Sources/guides.json` now documents the supported
SpiderBasic external-tool workflow, quoted paths, known tokens, and the lack
of a documented post-web-export trigger. The WebUI documentation generator
completed successfully, generating 19 PWA pages, 51 internal command pages,
and 16 guides per language.

The 0.7.0 user and source candidate packages were built outside the project
tree at
`C:\Users\Thors\Documents\Entwicklung\SpiderBasic-PWA-Toolkit-Release-0.7.0-Phase72-2026-12-02\`.
Both passed independent content/checksum checks and independent PureBasic
compilation; the source package also passed independent SpiderBasic example
compilation. `Release-Documentation.py` confirmed 243 identical documentation
files and separation of user/development materials.

| Candidate | SHA-256 |
|---|---|
| `SpiderBasic-PWA-0.7.0.zip` | Recorded in the adjacent external `SHA256SUMS.txt` |
| `SpiderBasic-PWA-0.7.0-Source.zip` | Recorded in the adjacent external `SHA256SUMS.txt` |

The existing 0.6.0 packages remain untouched. Candidate package checks do not
close the manual GUI/IDE items, resolve SB-001, or approve publication.

SB-001 remains **OPEN – RISK ACCEPTED WITH RESTRICTIONS**, limited to trusted
local development directories. No new security assessment was performed.
