# Phase 8.1 – Release readiness

Review date: 2026-12-03  
Toolkit version: **0.7.0**  
Status: **PARTIAL – publication is not approved**

This is an internal inventory of the current workspace and available
redistribution evidence, not legal advice or a security approval. No
production source, package, compiler configuration, or Git metadata was changed.
No new package was created.

## Phase 7.3 closeout

**PASS for the integrated test scope only** for PWA 0.7.0, WebUI 1.0.1 and
SecureSQLite 1.0.0. Automated evidence is in
[`Phase73-IntegratedApplication-TestReport.md`](Phase73-IntegratedApplication-TestReport.md)
and machine-readable results are in
[`Automated-Results.json`](../Tests/Phase73/Reports/Automated-Results.json).
The user explicitly reported the following manual outcomes:

| Block | User-provided description | Result |
|---|---|---|
| A | WebUI surface and initialization | PASS |
| B | Encrypted database and record management | PASS |
| C | Installation and offline restart | PASS |
| D | DirtyGuard and persistent storage | PASS |
| E | Update and recovery with data retention | PASS |
| F | Multiple application instances and database conflicts | PASS |

Manual acceptance: **6/6 PASS**, user-performed and user-confirmed. No
additional observations or individual measurements are inferred.

The controlled service-worker storage-failure simulations documented in
[`Phase06_TestReport.md`](Phase06_TestReport.md) passed, including simulated
quota failures during install/update precache, Cache Storage open/write
failures, runtime-cache errors, prior-cache preservation, offline-readiness
diagnostics, and bounded retry behavior. No actual storage exhaustion was
performed. Actual Origin quota exhaustion remains **NOT TESTED**; the user
approved deferral for version 1.0.0, and the release blocker is **RESOLVED BY
APPROVED DEFERRAL**. This is not a PASS for actual quota exhaustion.

The integrated unknown-commit test remains **BLOCKED / NOT TESTED** because the
prepared export lacks the test-only injection hook. The user approved
deferral for **PWA Toolkit 1.0.0**; the release blocker is **RESOLVED BY
APPROVED DEFERRAL** for that scope. Historical SecureSQLite Phase060 test-tree
simulations are separate module evidence, not an integrated result. The
deferral is explicitly **not** a SecureSQLite security clearance.

The separate SecureSQLite Node-suite attempt reported 65/73 PASS; eight test
files were blocked by missing generated `dist` artifacts. Those blocked files
are not evidence of product defects and are not represented as passing tests.

SB-001 remains **OPEN – RISK ACCEPTED WITH RESTRICTIONS**, limited to trusted
local development directories. Phase 7.3 PASS does not close SB-001, approve
SecureSQLite for production, or approve publication.

## Package and file inventory

The expected package structure is:

`PWA.sbi`, `PWA-Builder.exe`, `PWA-Manager.exe`, `Builder/`,
`Documentation/`, `Demo/`, `Source/` (Source package only), README and
license files. `Builder/` in the workspace contains exactly the three
required PureBasic sources: `PWA-Builder.pb`, `PWA-Manager.pb`, and
`PWA-Core.pbi`. The two main files include the shared core; the canonical
service-worker and registration templates are embedded in that core. The
Manager expects `PWA-Builder.exe` beside it. No compiler or IDE file is
packaged by the release script.

The release construction script is
[`Build-Release.ps1`](../Scripts/Build-Release.ps1). Its current layout does
not match the stated package contract exactly:

- It creates `Examples/` by remapping files from the product `Demo/` tree;
  the required package root is `Demo/`.
- It adds `Templates/` to the package root.
- The normal user package omits `Source/`, as required.
- The Source package copies the full development `Source/` tree, subject to
  its current exclusions.

A SHA-256 equality scan across the current `Builder/`, `Demo/`,
`Documentation/`, `PWA.sbi`, and root license/notice files found no
byte-identical duplicate files. This is limited to those current product
paths; it is not a full scan for semantic duplicates or private information.

### Current development-only payload in the Source package build path

The current `Source/Tests/Phase73/` tree has 1,020 files totaling about
81.8 MB. It contains four generated PWA exports (218–219 files per export,
about 16.6 MB each), a compiled test Builder, server logs/state, and a hidden
Playwright dependency directory (120 files, about 14.0 MB). The exports contain
SpiderBasic runtime resources and SecureSQLite JavaScript runtime files; no
separate `.wasm` file or license/notice file was found inside the four export
trees. SecureSQLite's local third-party notices identify SQLCipher, SQLite,
OpenSSL, Emscripten and an embedded WebAssembly build, but those external
notices are not copied into these test exports.

The Source-package copy logic currently copies `Source/Tests/` broadly and
excludes selected Phase 7.2 generated output only. If run against this
workspace, it would therefore copy Phase 7.3 exports, the local Playwright
dependency, and present server state/log files. This is not evidence that the
historical external ZIP contains them; the ZIP is unavailable for inspection.
Do not delete these retained internal tests. Before preparing a future Source
package, either exclude generated/local test payloads while retaining useful
source and reports, or complete the component-rights review and provide all
required notices. SecureSQLite itself has no explicit license grant in its
local license status notice.

### Cleanup candidates (inventory only; nothing removed)

1. Retain `Source/Tests/Phase73/` application sources, build scripts, reports,
   and reproducibility inputs internally; exclude generated `PWA-Export*`
   trees and the test `PWA-Builder.exe` from a future Source archive unless
   distribution is separately cleared.
2. Exclude `.phase732-playwright-deps/` from a future Source archive, or
   deliberately package and audit this development-only dependency. Its
   `playwright-core` package has local `LICENSE` and `NOTICE` files; Node.js
   and Edge are external and are not included.
3. Exclude `.phase71-state.json` and `phase71-server-*.log` from a future
   archive. They are local server state and logs, not product inputs.
4. Review the project-root files `--build`, `--diagnose`, `--help`,
   `--validate`, and `--version`; their contents are test outputs, not release
   components. Review the ignored compiler output `spiderbasic.html`.
5. No cleanup was performed, no PWA was uninstalled, and no browser profile
   or persistent test data was deleted. No comprehensive duplicate-content
   or private-data scan is claimed by this report.

## License and redistribution inventory

| Component | Location / package role | License evidence and obligations | Readiness |
|---|---|---|---|
| Toolkit-owned `PWA.sbi`, Builder sources, templates, demos, and user documentation | Product package and Source package | Root `LICENSE` (SBML 1.0) covers project-owned materials where the holder has rights. It permits use in commercial applications and free redistribution of the Licensed Materials with the license retained; it prohibits standalone commercial sale/licensing of the module or developer tool without express permission. `LICENSE-DE.md` is the translation; English is authoritative. Module/source headers and generated documentation identify SBML. | Rights evidenced for owned materials; retain both license and notices. Do not change the no-standalone-resale condition. |
| PureBasic Builder/Manager executables and compiler-provided components | Generated at package build time; compiled files are not currently in the project tree | Official [PureBasic FAQ](https://www.purebasic.com/faq.php) permits creating commercial applications without additional fees. The official [terms](https://www.purebasic.com/documentation/mainguide/avertis.html) state components/libraries/binaries are copyrighted by Fantaisie Software and point to component licenses. The official [application component notices](https://www.purebasic.com/documentation/reference/license_application.html) enumerate bundled libraries and notice conditions. The current root `THIRD-PARTY-NOTICES.md` itself says exact binary redistribution requirements must be checked against the installed license. The actual release executables and compiler-linked component set are unavailable for inspection. | **UNRESOLVED.** Commercial app permission alone does not establish redistribution terms for each linked compiler component. Obtain the applicable vendor terms and reconcile notices against the actual binaries before release. |
| SpiderBasic compiler/runtime | `.sb` examples are source; regular package generator does not include compiled SpiderBasic app exports. Generated Phase 7.3 exports exist only in the internal test tree and would be copied by the current broad Source-package rule. | SpiderBasic 4.00 is an external development dependency. The vendor [application-license page](https://www.spiderbasic.com/documentation/reference/license_application.html) lists runtime component licenses and notice requirements. Toolkit packages do not contain the compiler/IDE. The Phase 7.3 export includes a `spiderbasic/` runtime directory; the export directories themselves have no license/notice files. | External dependency for normal package. Generated internal exports are not cleared for redistribution; exclude them or audit their exact runtime contents and required notices. |
| WebUI 1.0.1 documentation assets | `Documentation/assets/` contains adapted `documentation.js`, generated `search-index.js`, project stylesheet, and `WFUL-LICENSE`; no separate font/image files are present there. WebUI module itself is not part of the toolkit release tree. | `documentation.js` identifies its WebUI 1.0.1 origin, copyright, modifications, and WFUL 1.0. The WFUL file is present. `THIRD-PARTY-NOTICES.md` identifies the WebUI relationship. The stylesheet uses system font names; the documentation references local CSS/JS and no separately hosted font/image runtime was found. WebUI module notices identify Tabler demo icons, but those module demo assets are not in the toolkit documentation asset folder. | **EVIDENCE PRESENT** for the adapted documentation assets and their WFUL notice. Do not infer a licence to redistribute the WebUI module itself from the toolkit package. |
| SecureSQLite 1.0.0 integration/runtime | Used by Phase 7.3 internal tests; not in product-root source or normal user package. Generated libraries are in internal test exports. | Sibling module's `Licenses/SECURESQLITE-MODULE-LICENSE-STATUS.txt` says no separate SecureSQLite license or explicit grant was found. Its third-party notices cover identified SQLCipher/SQLite/OpenSSL/Emscripten components but explicitly do not grant rights to SecureSQLite itself. The export trees have no license/notice files. | **NOT CLEARED FOR REDISTRIBUTION.** No production/security approval. Exclude generated SecureSQLite exports from the Source package unless the rights holder grants terms and required notices are added. |
| Playwright Core | Hidden `Source/Tests/Phase73/.phase732-playwright-deps/`; development-only | Local package contains `LICENSE` and `NOTICE`; identified as Apache License 2.0 in the toolkit third-party notice. Node.js and Edge are external; neither is in the package. | Development-only; do not copy this dependency into a release archive by default. |
| SpiderBasic generated JavaScript/CSS/fonts/icons in test exports | Internal generated PWA exports only | The exports contain `.js`, `.css`, `.eot`, `.otf`, `.ttf`, `.woff`, `.woff2`, images and SVG resources under SpiderBasic runtime paths. No stand-alone `.wasm` file or per-export notices were found. Exact per-file provenance and applicable notices were not independently mapped. | **NOT CLEARED FOR REDISTRIBUTION** as part of Source test artifacts; this is not an issue for the regular package while exports remain excluded. |

The toolkit's own SBML remains unchanged. It is not applied to PureBasic,
SpiderBasic, WebUI, SecureSQLite, or other third-party components. Commercial
use of the toolkit in an independent application remains distinct from selling
the toolkit module/developer tool itself.

## Platform and self-contained-source evidence

| Platform/check | Evidence | Status |
|---|---|---|
| Windows PureBasic compile | PureBasic 6.41 x64 Builder and Manager compiled with `/XP` and `/DPIAWARE` in the Phase 7.2 evidence. | PASS |
| Windows application runtime | Windows Builder CLI/regressions and isolated Edge browser tests recorded in Phase 7.2/7.3 reports. | PASS for recorded checks |
| Linux source branches | `PWA-Core.pbi` and `PWA-Manager.pb` contain Linux compile-time branches. | Source evidence only; compatibility not established |
| Linux native compile/runtime | No native Linux build or execution evidence found. | **NOT TESTED** |
| macOS source branches | Source contains macOS compile-time branches. | Source evidence only; compatibility not established |
| macOS native compile/runtime | No native macOS build or execution evidence found. | **NOT TESTED** |

`Builder/` has the three required `.pb`/`.pbi` files and no dependency on
`Source/` for the packaged source layout: the templates are embedded in
`PWA-Core.pbi`. The Manager's documented runtime dependency is the adjacent
`PWA-Builder.exe`. This source-layout observation is not a native
Linux/macOS compile or runtime result.

## 0.7.0 package currency

The Phase 7.2 checklist historically records the user and Source candidates
under:

`C:\Users\Thors\Documents\Entwicklung\SpiderBasic-PWA-Toolkit-Release-0.7.0-Phase72-2026-12-02\`

At this review the directory, both named ZIP files, and adjacent
`SHA256SUMS.txt` were absent. No 0.7.0 archive or release EXE was found in the
project tree. Therefore current file sizes, SHA-256 values, package members,
and hashes against current product files cannot be reported. The prior
Phase 7.2 independent package check remains historical evidence only.

Phase 7.3 modified internal `Source/Tests/Phase73/` and reports after that
Phase 7.2 candidate check. Even if the user archive remained unchanged, its
currency cannot be freshly asserted from the available files. The Source
archive must in particular be treated as **not verified against the current
development tree**. No archive was overwritten or created during Phase 8.1.

## Git provenance

- Repository root: `C:\Users\Thors\Documents\Entwicklung\SpiderBasic`.
- The toolkit is the child directory `SpiderBasic-PWA-Toolkit/`, currently
  reported as one untracked directory.
- The parent repository has no commits/`HEAD`, no tags, and `git ls-files`
  reports zero tracked files.
- The toolkit has a local `.gitignore`; no root `.gitignore` was present.
  The local ignore rules exclude generated `spiderbasic.html`, compiled
  Builder/Manager executables, and selected temporary output, but do not make
  the project itself tracked.
- No Git config, index, commit, or tag was changed.

For reproducible release provenance, establish an intentional tracked source
baseline in the correct repository before building release artifacts. This
review did not add files to the index.

## Remaining release blockers and decisions

1. **PureBasic redistribution:** obtain or identify the controlling vendor
   terms for compiler-linked executable components, then audit the actual
   release binaries and ship any required notices.
2. **Source package contents:** decide whether generated Phase 7.3 exports,
   local Playwright dependencies, server state/logs, and SecureSQLite-derived
   runtime remain excluded from a future Source ZIP (recommended), or provide
   complete rights and notices for every included component.
3. **Package layout:** correct the future package-generation process to meet
   the required `Demo/` root rather than emitting `Examples/`; review the
   extra `Templates/` root against the fixed contract.
4. **Package evidence:** restore the historical 0.7.0 candidate archives and
   checksum list for read-only inspection, or inspect a separately approved
   future candidate. No package is to be created in this phase.
5. **Platform claim:** decide whether release support is Windows-only or
   whether native Linux/macOS compiler and runtime evidence will be required.
   Source branches alone do not establish support.
6. **Version control:** decide the correct repository/source-control baseline
   before release work. No Git operation beyond read-only inspection was
   performed.
7. **Security:** retain SB-001 as
   **OPEN – RISK ACCEPTED WITH RESTRICTIONS**, trusted local development
   directories only. Do not treat Phase 7.3 PASS or the approved test
   deferrals as a general risk acceptance.

No user response was available to the decision form. The following are
conservative working recommendations only, **not user approvals**: hold
compiled executable distribution pending PureBasic component-rights review;
exclude generated Phase 7.3 exports, local test dependencies and logs from a
future Source archive while retaining them internally; do not recreate or
overwrite the missing candidate archives in this phase; and make no
Linux/macOS support claim before native verification. These defaults do not
authorize Phase 8.2 or any package build.

Phase 8.1 is **PARTIAL** because redistribution rights and package currency
are not fully evidenced. Phase 7.3 is **PASS within its stated integrated
scope**, and neither result authorizes a 1.0.0 release. No Phase 8.2 work was
started.

## Phase 8.4 addendum

The assessment above is the historical 0.7.0 readiness snapshot. For the
approved 1.0.0 Windows-x64 scope, the PureBasic executable terms and required
component notices were reconciled, the package layout and bounded Source
inclusions were corrected, and new local user/Source archives were built and
independently verified. The formerly missing 0.7.0 candidates were not
re-searched. WebUI/SecureSQLite modules and generated test exports remain
excluded; Git remains optional. See `Phase82-83-ReleasePreparation.md` and
`Phase84-Release100.md` for the later license and package results.

The approved limitations remain unchanged: SB-001 is OPEN with restrictions;
actual Origin quota exhaustion is NOT TESTED; the integrated unknown-commit
test is BLOCKED / NOT TESTED; and native Linux/macOS checks are NOT TESTED.
This addendum does not claim those tests passed or authorize internet
publication.
