# Phase 8.4 – Version 1.0.0 release closeout

Status: **PASS for the approved local Windows-x64 release scope.** The final
packages and release notes are local deliverables, not an internet
publication.

## Rights and scope

- The user's approval covers use, adaptation, and redistribution within the
  PWA Toolkit of resources from the user's own projects to the extent the user
  holds the necessary rights.
- PureBasic SHA-2 is **PASS** for the compiled programs under the supplied
  application terms. The unpinned RHash upstream revision is not a blocker.
  Required libpng/zlib notices remain in `THIRD-PARTY-NOTICES.md`.
- WebUI documentation retains WFUL 1.0, attribution, and change information.
  SBML is not applied to third-party materials.
- WebUI and SecureSQLite modules, generated integration-test exports, and
  development dependencies are excluded from both packages.
- No concrete license blocker was identified for the final package contents.

## Version and preserved decisions

Toolkit/module/Builder/Manager release identifiers are 1.0.0. Application
versions, cache identities, schemas, and dependency versions were not
changed. The bilingual offline documentation retains the WebUI-based layout
and documents the trusted-local-directory restriction and verified
Windows-only platform scope.

- SB-001 remains **OPEN – RISK ACCEPTED WITH RESTRICTIONS**, only for trusted
  local development and export directories.
- Actual Origin quota exhaustion remains **NOT TESTED** under the approved
  deferral; controlled storage-failure simulations remain PASS.
- The integrated unknown-commit test remains **BLOCKED / NOT TESTED** under
  the approved deferral. This is not a SecureSQLite security clearance.
- Native Linux/macOS checks remain **NOT TESTED** under the approved deferral.
  No native compatibility guarantee is made.
- Git is not a release prerequisite. No repository setup, commit, or tag was
  performed.

## Builds and verification

- PureBasic 6.41 x64 Builder and Manager compiled with `/XP` and `/DPIAWARE`;
  the Builder uses its console build option. The Builder reports
  `PWA-Builder 1.0.0`, and the Manager contains its 1.0.0 window title.
- The final user and Source ZIPs passed independent package checks for exact
  layout, required content, exclusions, internal SHA-256 manifests, embedded
  versions, and independent recompilation.
- The Source-package check compiled and ran the module example and SaveGuard
  probe, compiled SpiderBasic examples, and built real PWA exports for
  application versions 1.0.0, 1.0.1, and 1.0.2. Exported Toolkit/Builder
  markers and PWA resources were verified.
- A fresh 1.0.0 SpiderBasic export passed a browser smoke test: the service
  worker controlled the page, the offline cache became ready, an uncached
  request was blocked while browser offline mode was active, and the cached
  application reloaded successfully. The test harness's online indicator was
  not used as evidence.
- The user and Source packages contain identical product files and all 243
  generated documentation files. `Release-Documentation.py` passed.
- Release archive SHA-256 values are recorded in the adjacent external
  `SHA256SUMS.txt`; each archive also contains its internal file checksum
  manifest.

## Local release deliverables

Directory: `SpiderBasic-PWA-Toolkit-Release-1.0.0-Phase84`

- `SpiderBasic-PWA-1.0.0.zip` – user package.
- `SpiderBasic-PWA-1.0.0-Source.zip` – Source package.
- `RELEASE-NOTES-1.0.0.md` and `RELEASE-NOTES-1.0.0.en.md`.
- `SHA256SUMS.txt` – external SHA-256 values for both archives.

No files were published online. The final package tests do not alter any of
the preserved risk decisions or approved deferrals.

## Final assessment

Phase 8.4 is **PASS** for the authorized local Windows-x64 package scope.
Both final ZIPs were independently verified after the release documentation
and license notices were updated. The release remains limited to the approved
scope and is not an internet-publication approval.
