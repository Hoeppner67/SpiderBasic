# Source cleanup and independent release verification

Status date: 2026-12-01. Version 0.6.0 and public interfaces are unchanged.
This report describes the cleaned project layout and its current verification.

## Resulting layout

Product and user-facing files now live in the project root:

* `Builder/` contains only `PWA-Builder.pb`, `PWA-Manager.pb`, and
  `PWA-Core.pbi`.
* `PWA.sbi`, `Demo/`, `Documentation/`, the user READMEs, and license files
  form the SpiderBasic module and release materials.
* `Source/` contains documentation inputs and reference assets, build scripts,
  templates, tests, current reports, and development guidance. It no longer
  contains a second product-source tree or generated release output.

The superseded `Source/Development/Archive/`, `Source/Reference/`,
`Source/Builder/`, `Source/Examples/`, and `Source/Dist/` trees were moved out
of the active project into
`C:\Users\Thors\Documents\Entwicklung\SpiderBasic-PWA-Toolkit-Archive-2026-12-01`.
The archive preserves the prior development archive, release output, superseded
Builder sources, examples, and WebUI reference. Its verified inventory is
3,107 files totaling 57,191,108 bytes. Duplicate `PWA.sbi` and license copies,
duplicate README files, old executables, and the obsolete separate
`PWA-Manager-UI.pb` were removed from the active tree after the maintained
root files were selected.

The previous inventory recorded 3,197 files totaling 54,381,255 bytes before
the cleanup. The reduction reflects relocation of historical and duplicate
content, not deletion of the preserved archive. After removing generated
Python bytecode, the final `Source/` inventory contains 75 files totaling
451,957 bytes.

## Build and verification

The release script builds from the root product sources, compiles into
temporary staging, and requires the requested package output to be outside the
project. The regular package excludes development materials; the Source
package includes the build, documentation-source, test, and report files.
The current packages are in
`C:\Users\Thors\Documents\Entwicklung\SpiderBasic-PWA-Toolkit-Release-0.6.0`.

Verified after the cleanup:

* PureBasic 6.41 x64 compiled the root Builder and Manager; the module probe
  compiled and ran.
* Phase-1 smoke/repeat tests passed against a real SpiderBasic export.
* The Phase-4 core regression passed against a real SpiderBasic export.
* The Phase-3 resource-discovery regression did not pass against the real
  SpiderBasic export. The generated HTML references `app.js?t=...`, but the
  diagnostic resource list omits `app.js`; this remains an application
  behavior issue and was not changed as part of this source-layout cleanup.
* The service-worker regression passed. The generated documentation was
  checked for 221 HTML pages, 7,082 local links, API/data consistency, and
  embedded template consistency.
* The documentation was opened directly through `file://` in Edge. Search,
  German/English page switching, command navigation, copy, syntax highlighting,
  light/dark mode, and the responsive menu passed interactive checks.
* Both 0.6.0 ZIPs were independently extracted. Package contents and SHA-256
  checksums passed; PureBasic 6.41 x64 rebuilt Builder, Manager, and the module
  probe from each package, and the probe ran successfully. SpiderBasic 4.00
  compiled all three user examples; the Source package also compiled all
  three Phase-5 regression examples.
* The packages contain the same 225 user-documentation files. The
  documentation identity and separation check passed, and the regular package
  contains no development reports or build/test sources.

## Remaining acceptance limits

PWA installation, complete interactive Manager GUI acceptance, an actual
SpiderBasic IDE invocation, storage-exhaustion behavior, and third-party
redistribution rights remain unverified. Phase 6 therefore remains **PARTIAL**.
No application logic, public interface, or product version was changed by the
cleanup.

## Later Phase-6 URL-discovery correction

The Phase-3 resource-discovery failure recorded above was subsequently
reproduced with a real SpiderBasic export and fixed. The Windows export-root
scope comparison now normalizes path separators, and discovered browser URLs
are kept separately from physical file paths so timestamped query variants
are included in diagnostics, precache entries, and cache-version inputs.
Encoded path separators and out-of-scope paths remain rejected. The Phase-3
Bridge/SQLite regressions, Phase-1 and Phase-4 regressions, Edge offline-worker
checks, and the Status-export Edge update test passed. See the URL-handling
addendum in [Phase06_TestReport.md](Phase06_TestReport.md) for scope and test
details. The Phase-3 failure noted earlier is historical and is no longer an
open acceptance item.

The updated 0.6.0 packages were rebuilt and independently verified at
`C:\Users\Thors\Documents\Entwicklung\SpiderBasic-PWA-Toolkit-Release-0.6.0-Phase6-Complete`.
Both package checksum lists and contents passed; the PureBasic programs
compiled from each extracted package, and the included SpiderBasic examples
compiled with SpiderBasic 4.00. Phase 6 remains **PARTIAL** for the separate
open acceptance items listed above.
