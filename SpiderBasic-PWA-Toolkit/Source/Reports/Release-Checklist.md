# Release checklist – Phase 7.1 closure

Status: Phase 7.1 **PASS** for toolkit 0.7.0 and manual app candidate 1.0.0.
This checklist is internal development documentation, not a release approval.

## Phase 7.1 acceptance

- [x] Automated SpiderBasic 4.00 export and PWA Builder 0.7.0 build verified.
- [x] Corrected relative asset URLs; full app rendered in isolated Edge.
- [x] Test server served all four candidate variants on the same origin.
- [x] User-confirmed manual browser acceptance: A–G, **7/7 PASS**.
- [x] Controlled storage-failure simulations: **PASS**.
- [x] Actual Origin quota exhaustion: **NOT TESTED**.
- [x] Deferral for version 1.0.0: **USER APPROVED**.
- [x] Phase-7.1 quota release blocker: **RESOLVED BY APPROVED DEFERRAL**.

The actual quota test is not a PASS. The approval is limited to deferring this
test for version 1.0.0 after the controlled simulations passed.

## Data-persistence evidence

- [x] The manual acceptance app uses LocalStorage for synthetic test data;
  the user's A–G results include reload, offline restart, and update scenarios.
- [x] Earlier automated IndexedDB results remain separately documented in the
  Phase-6 and Phase-7.1c reports.
- [x] No LocalStorage result is represented as an IndexedDB result.

## Security and remaining release conditions

- [ ] SB-001 remains **OPEN – RISK ACCEPTED WITH RESTRICTIONS**. The acceptance
  applies only to trusted local development directories. It is not fixed or
  closed and does not approve general publication.
- [ ] Confirm the redistribution notices/rights for components in the PureBasic
  executables.
- [x] Confirm the toolkit's adapted WebUI documentation assets retain the
  WFUL license and attribution; no separate remote font/image runtime was
  identified in `Documentation/assets/`.
- [ ] Native Linux/macOS coverage remains NOT TESTED; decide and document
  supported-platform scope before claiming such support.
- [ ] Check dynamic resources for each target application.

These remaining items are outside the completed Phase 7.1 browser acceptance.
The overall 1.0.0 publication status is **NOT APPROVED** by this checklist.

## Phase 7.2 – Manager and IDE acceptance

Status: **PASS**. The internal test project, 0.7.0 test binaries, complete
PWA export, manual A–G instructions, and reuse of the existing control server
are prepared.

- [x] PureBasic 6.41 x64 Builder and Manager compiled with `/XP`.
- [x] SpiderBasic 4.00 app export and PWA Builder 0.7.0 full build passed.
- [x] Builder CLI validate, dry-run, diagnose, and build passed.
- [x] Phase 1 smoke and Phase 6.5 SaveGuard regressions passed against current
  sources.
- [x] Bilingual WebUI documentation generated from updated source data.
- [x] User-confirmed Manager GUI manual acceptance A–E and G.
- [x] User-confirmed SpiderBasic IDE external-tool acceptance F.
  user's IDE settings. A disposable IDE settings environment must be approved
  and supplied first. This public checkbox records only the user's confirmation;
  no active IDE settings were changed.
- [x] Manual browser launch of the Phase 7.2 export by the user.

The four server path aliases point to the same Phase 7.2 export and are not
distinct version candidates. Do not treat Phase 7.1's user-confirmed browser
results as Phase 7.2 results. No GUI, native dialog, or IDE automation was
performed.

SB-001 remains **OPEN – RISK ACCEPTED WITH RESTRICTIONS**, limited to trusted
local development directories. No general publication approval is implied.
The 0.7.0 candidate package check is recorded separately from these pending
manual acceptance items.

## Existing packages and cleanup

- [x] Existing 0.6.0 user and Source packages were left unchanged.
- [x] Their existing SHA-256 values were checked against `SHA256SUMS.txt`:
  - `SpiderBasic-PWA-0.6.0.zip`:
    `2B46BB6C79DE7EF59673CB7017109FEE142924C7E1896DFE9D2544E7E7419727`
  - `SpiderBasic-PWA-0.6.0-Source.zip`:
    `82DF2BEA1FDF3DC9D3CEFB0E42345BBC9B7EBB6EAF0960C421021D221574166B`
- [x] Phase 7.1 closure itself created no package, commit, or tag.
- [x] The owned Phase 7.1 test server was stopped through its control script.
- [x] Test exports and the isolated Edge profile were retained; no browser
  profile, test data, or installed PWA was deleted automatically.

## Phase 7.2 candidate packages

The current 0.7.0 source and generated user documentation changed during Phase
7.2. Separate candidate packages were built outside the project tree and
independently checked. They are technical candidates only, not a release
approval.

Historically recorded directory:
`C:\Users\Thors\Documents\Entwicklung\SpiderBasic-PWA-Toolkit-Release-0.7.0-Phase72-2026-12-02\`

| Candidate | SHA-256 | Independent check |
|---|---|---|
| `SpiderBasic-PWA-0.7.0.zip` | Historical value was recorded in adjacent external `SHA256SUMS.txt`; archive is currently unavailable at this path | Historical PASS; no current hash/content recheck |
| `SpiderBasic-PWA-0.7.0-Source.zip` | Historical value was recorded in adjacent external `SHA256SUMS.txt`; archive is currently unavailable at this path | Historical PASS; no current hash/content recheck |

`Release-Documentation.py` confirmed 243 identical user/source documentation
files and separation of development materials during the earlier check. The
candidate directory, archives, and adjacent checksum file were not present at
the recorded path during Phase 8.1, so their current file sizes, hashes,
contents, and correspondence to the current source cannot be established.
Phase 7.2's 7/7 manual acceptance remains PASS. SB-001, PureBasic-linked
binary redistribution evidence, native-platform scope, and other listed
publication conditions remain open.

If the test PWA remains installed in the isolated Edge profile, uninstall it
manually only if desired. No automatic cleanup is required for Phase 7.1
closure.

## Phase 7.3 – Integrated module testing

Status: **PASS for the integrated test scope**, with explicitly approved
deferrals. Automated integrated evidence and manual results are recorded in
`Phase73-IntegratedApplication-TestReport.md`; manual actions and copyable
server/browser commands are in `Phase73-Manual-Integrated-Acceptance.md`.

- [x] SpiderBasic 4.00 export and PWA Builder 0.7.0 build for candidates 1.0.0,
  1.0.1, failed 1.0.2 and recovery 1.0.2.
- [x] CRUD, repeated persistent commits, DirtyGuard edit/commit, wrong-password
  rejection/recovery and failed-update preservation on the corrected test app.
- [x] Failed candidate rejected; prior app/cache and synthetic record retained
  after reload.
- [x] Recovery candidate activated; database reads/writes and public reload
  passed.
- [x] Controlled Origin outage and separately emulated full browser
  network-offline CRUD/reload passed.
- [x] Multi-tab update attempt visibly refused until other app tabs are closed.
- [x] SecureSQLite cross-instance lock and sequential write/read passed.
- [x] Limited synthetic storage-marker scan passed; see report for scope.
- [x] User-confirmed manual browser acceptance A–F: **6/6 PASS**.
- [ ] Integrated ambiguous commit plus `ResolveCommit()` controlled scenario:
  **BLOCKED / NOT TESTED**, user-approved deferral for PWA Toolkit 1.0.0;
  blocker resolved by approved deferral for that scope only.
- [ ] Actual Origin quota exhaustion: **NOT TESTED**, user-approved deferral
  for version 1.0.0; controlled storage-failure simulations: **PASS**.

The separate historical Phase060 SecureSQLite test-tree simulations do not
count as integrated unknown-commit evidence. A supplementary SecureSQLite
`npm.cmd test` attempt reported 65/73 PASS; eight test files were blocked by
missing generated `dist` artifacts. No source or artifact was changed for this
attempt. No product module, public interface, release binary or release
package was changed for Phase 7.3. The toolkit remains version 0.7.0. The
user-reported manual results are limited to the six block descriptions; no
extra observations are inferred. Phase 7.3 PASS is not a SecureSQLite
security clearance or publication approval.

SB-001 remains **OPEN – RISK ACCEPTED WITH RESTRICTIONS**, limited to trusted
local development directories. No new security review was performed. No
commit or tag was created.

## Phase 8.1 – Release readiness

Status: **PARTIAL; no publication approval**. See
`Phase81-ReleaseReadiness.md` for the detailed component inventory, evidence,
package observations, cleanup list, and required user decisions.

The checklist below records the Phase 8.1 review snapshot. Its open package
layout and candidate-verification items were addressed in Phase 8.2/8.3;
licensing remains unresolved as recorded below.

- [x] Phase 7.3 closed for its integrated test scope; manual A–F: 6/6
  user-confirmed PASS.
- [x] Controlled storage-failure simulations: PASS.
- [x] Actual Origin quota exhaustion: NOT TESTED; approved deferral for
  version 1.0.0; blocker resolved by approved deferral.
- [x] Integrated unknown-commit test: BLOCKED / NOT TESTED; approved
  deferral for PWA Toolkit 1.0.0; not a SecureSQLite security clearance.
- [ ] Confirm PureBasic executable redistribution obligations and applicable
  linked-component notices against the actual release binaries.
- [ ] Decide whether to exclude generated Phase 7.3 exports, their
  unlicensed SecureSQLite runtime, Playwright dependencies, and local logs
  from the future Source package; do not delete the retained internal tests.
- [ ] Align the package root with the required `Demo/` layout; current builder
  emits `Examples/` and `Templates/`.
- [ ] Restore the historical 0.7.0 candidate archives/checksum file or
  independently inspect a future candidate; no new package was created here.
- [ ] Resolve the project Git provenance (the project is currently untracked
  in a repository with no commits or tags).
- [ ] Decide supported non-Windows platforms; Linux/macOS native builds and
  runtime checks remain NOT TESTED.
- [ ] Keep SB-001 **OPEN – RISK ACCEPTED WITH RESTRICTIONS**; this is not a
  release or SecureSQLite security approval.

## Phase 8.2/8.3 – Licensing and release candidates

Status: **PARTIAL; publication is not approved**. See
`Phase82-83-ReleasePreparation.md`.

- [x] Apply user-approved exclusions for WebUI/SecureSQLite modules and
  generated test exports.
- [x] Apply user-approved Linux/macOS deferral for version 1.0.0; source
  files carry no native compatibility guarantee.
- [x] Treat Git as not required for publication.
- [x] Replace missing 0.7.0 candidates with newly built candidates; the old
  candidate path was not searched.
- [x] Correct package root to `Demo/` and use bounded Source-package
  inclusion.
- [x] Build and independently validate user and Source candidate archives,
  including checksums, binaries, examples, encoding, and excluded payloads.
- [x] Remove six inspected, untracked generated test artifacts from the
  project root; retained tests and exports remain untouched.
- [x] Trace `PB_UseSHA2Fingerprint` to RHash-derived SHA-2/byte-order
  objects; identified sources use 0BSD, permitting compiled binary
  redistribution. The exact upstream revision remains unpinned; see
  Phase 8.3.1.
- [x] Distribute inventoried WebUI-owned documentation resources under the
  included WFUL 1.0 terms, retaining required license, attribution and change
  information. The supplied terms require no additional project-specific
  rights confirmation.
- [x] Keep the real Origin quota test **NOT TESTED** and its deferral
  **USER APPROVED**; do not report a PASS.
- [x] Keep the integrated unknown-commit test **BLOCKED / NOT TESTED** under
  its approved deferral; this is not a SecureSQLite security clearance.
- [x] Preserve SB-001 as **OPEN – RISK ACCEPTED WITH RESTRICTIONS**, limited
  to trusted local development directories.

The SHA-2 and inventoried WebUI-documentation licensing reviews found no
concrete remaining license blocker under the supplied terms. Existing
candidate archives were not rebuilt and retain earlier
**NOT FOR PUBLIC REDISTRIBUTION** status text. Their status/notice metadata
must be refreshed only in a separately authorized packaging step. This
checklist is not a general publication approval.

## Phase 8.4 – Version 1.0.0 local release

Status: **PASS for the approved Windows-x64 package scope; not published online.**
The historical Phase 7/8.1/8.2/8.3 entries above remain snapshots of their
original scopes. The final Phase 8.4 results below supersede their earlier
release-readiness and candidate-currency statements for version 1.0.0.

- [x] Set toolkit/module/Builder/Manager release identifiers to 1.0.0;
  preserve application versions, cache identities, schemas, and dependency
  versions.
- [x] Build both programs with PureBasic 6.41 x64 using `/XP` and `/DPIAWARE`.
- [x] Build the user and Source archives outside the project tree.
- [x] Independently verify both final archives, their internal SHA-256
  manifests, required layout, exclusions, embedded versions, and rebuilt
  programs.
- [x] Independently compile the module example, SaveGuard probe, and
  SpiderBasic examples; build real PWA exports for versions 1.0.0, 1.0.1,
  and 1.0.2 from the Source package.
- [x] Confirm the final archives contain identical product files and all 243
  generated documentation files.
- [x] Browser-smoke-test a fresh 1.0.0 export: service worker controls the
  page, offline cache is ready, an uncached request is blocked while offline,
  and the cached app reloads successfully. The browser online indicator is
  not used as evidence.
- [x] Retain German and English release notes and external archive checksums
  alongside the two ZIP files in the local Phase 8.4 release directory.
- [x] Exclude WebUI/SecureSQLite modules, generated integration-test exports,
  and test dependencies from both packages.
- [x] Preserve SB-001, approved quota/unknown-commit deferrals, and the
  Linux/macOS test deferral unchanged.
- [x] Keep publication local; no internet upload, commit, or tag.

The actual Origin quota test remains **NOT TESTED**; the integrated
unknown-commit test remains **BLOCKED / NOT TESTED**; Linux/macOS native
checks remain **NOT TESTED**. These are the previously approved scope
decisions, not new PASS results. SB-001 remains **OPEN – RISK ACCEPTED WITH
RESTRICTIONS**, only for trusted local development/export directories.
See `Phase84-Release100.md` for the detailed test results and artifact names.
