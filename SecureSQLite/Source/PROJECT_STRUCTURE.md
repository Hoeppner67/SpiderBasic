# SecureSQLite project structure

## Final project root

The root contains the public module, files needed to understand or install the
release, and the five user-facing directories:

| Path | Purpose |
|---|---|
| `SecureSQLite.pbi` | Public SpiderBasic module and API. |
| `Libraries/` | Complete production JavaScript, SQLCipher, and embedded-WASM runtime closure. Required beside the generated application HTML. |
| `Demo/` | Four command-oriented SpiderBasic examples (`SecureSQLite_Basic/Password/Backup/Inactivity.sb`) and the Notes demo as source only (`SecureSQLite_Notes/`: `SecureSQLite_Notes.sb`, `README.md`, `Libraries/`). No precompiled website. Regular SpiderBasic code; no hand-written JavaScript except three one-line helpers in Notes (see `docs/Phase100_TestReport.md`). |
| `Documentation/` | Bilingual, offline HTML user documentation. |
| `Licenses/` | Third-party license texts and notices. |
| `Source/` | Development sources, scripts, tests, dependencies, reports, and build artifacts. Not needed to use the module or demo. |
| `README.md`, `VERSION` | Installation overview and release-candidate version. |
| `.gitignore` | Repository-local development-output exclusions. |

No public `spiderbasic/`, `secure-sqlite/`, `Runtime/`, `examples/`, or
`docs/` directory remains at the root. The retired `spiderbasic` module copy
and root bridge were not byte-identical to their current counterparts; all
consumer paths were checked and the final module, runtime, builds, and archive
use `SecureSQLite.pbi` and `Libraries/` directly. No compatibility copies are
maintained.

## Published runtime and path resolution

`SecureSQLite.pbi` injects the bridge URL
`Libraries/secure-sqlite-bridge.js` relative to the generated HTML document.
The bridge imports the runtime modules relative to itself; the import closure
loads SQLCipher and its embedded WASM from `Libraries/`. Deploy the complete
`Libraries/` directory alongside the HTML file without changing its internal
layout. The Notes demo ships its own unchanged copy of this directory.

The Notes demo `Demo/SecureSQLite_Notes/` is delivered as SpiderBasic source
only (RC4): `SecureSQLite_Notes.sb`, `README.md` and `Libraries/` (an unchanged
copy of the root `Libraries/`, 18 files; the root directory stays the only
authoritative source). Its source includes the root PBI by relative path
(`..\..\SecureSQLite.pbi`); there is no module copy in the Demo. There is no
precompiled website, no generated HTML/JavaScript/CSS, no SpiderBasic runtime
copy and no build or server script in `Demo/`. The SpiderBasic compiler does not
copy `Libraries/` (verified with `/COPYLIBRARIES`, which only copies the
SpiderBasic runtime); for a web export it must be copied next to the generated
HTML. Running through the IDE web server (F5) is not verified.

History of the former compiled test website (not shipped any more): the earlier
`Website/Libraries/javascript/` tree
came from the Notes
build script: it explicitly copied the SpiderBasic installation runtime to
`Website/Libraries/javascript/`, then copied the SecureSQLite runtime into
`Website/Libraries/`. That was replaced by `Website/SpiderBasic/javascript/`
(only the files the compiled program needs) and an exact separate
`Website/Libraries/` copy.

### Compiled test website (RC4: development only, below `Source`)

`Source/scripts/Build-Website.ps1` (moved from the Demo; parameters
`-ProjectRoot`, `-WebsitePath`) builds the compiled Notes website for the
automated Edge tests; `Source/scripts/Start-Server.ps1` serves it. The output
goes to a build directory below `Source` (`Source/dist/notes/Website` by default,
`Source/dist/phase100/rc4/notes-project/Website` and `…/fresh-website/Website`
in the release scripts); the script refuses any output path inside `Demo/`.
`Website/` is wholly managed by the script. A build compiles into a new
temporary staging directory, derives the SpiderBasic runtime files from the
compiled output (files named in the generated HTML, in `require([...])` calls of
the generated JavaScript and of `main.js`, plus the on-demand `dojo/`, `themes/`
and `media/` directories), copies the root `Libraries/` and compares paths and
SHA-256 values (also against `Demo/SecureSQLite_Notes/Libraries`), rejects
unexpected files and unresolved HTML references, and only then swaps the staged
tree in. Nothing is merged with earlier output, so retired files cannot return.
Deletions are limited to the `Website` directory and the temporary staging
directory after path checks; a `Website` containing database or backup files
(`.db`, `.sqlite`, `.sbsnap`, `.ssbackup` …) stops the build before any change.
`Build-Phase051.ps1` keeps `Demo/SecureSQLite_Notes/Libraries` in sync with the
root `Libraries/`; `Package-Phase100.ps1` refuses a Demo with any content other
than the three allowed entries, with web files outside `Libraries/`, or with a
`Website` directory. See `docs/Phase100_TestReport.md` for the inventories.

## Development contents under `Source`

| Path | Purpose |
|---|---|
| `src/` | Canonical development implementation used to assemble `Libraries/`. |
| `scripts/` | Build, test, hash, documentation, and packaging scripts. |
| `tests/`, `examples/`, `benchmarks/` | Automated tests, fixtures, probes, and measurements. |
| `Documentation/` | Bilingual HTML documentation generator and local template assets. |
| `docs/` | Historical phase reports, test/security reviews, and architecture documents. |
| `custom-build/` | SQLCipher/OpenSSL/WASM build sources, patches, licenses, and reproducibility records. |
| `vendor/` | Pinned SQLCipher-WASM dependency sources and verification data. |
| `node_modules/`, `package.json`, `package-lock.json` | `node_modules/` is reproducibly omitted after cleanup; dependencies restore with `npm ci`. |
| `dist/` | Minimal current release evidence and the 1.0.0 ZIP; superseded workspaces are removed or externally archived. |
| `README.md`, `CLEANUP*.md`, `PROJECT_STRUCTURE.md` | Developer setup and project-maintenance notes. |
| `Start-*.ps1` | Local development/test launchers. |

Historical reports and phase scripts may mention their original staging paths.
Current release scripts, the public module, examples, integrated Demo, and
user documentation use the consolidated public paths. The documentation
generator reads the root PBI and writes to the root `Documentation/` directory.

## Relocations and removals

- Consolidated the four supported `.sb` examples directly in `Demo/`; kept
  small command-specific examples separate from the Notes reference app.
- Integrated `SecureSQLite_Notes` at `Demo/SecureSQLite_Notes/`; its website
  contains a generated `Website/Libraries/` copy, refreshed exactly from root
  `Libraries/` on every build. Compiler assets live separately under
  `Website/SpiderBasic/`.
- Moved the user Markdown guides under `Documentation/manual/` and retained
  bilingual generated HTML in `Documentation/`.
- Moved development sources, scripts, tests, fixtures, dependencies, reports,
  and build outputs under `Source/`.
- Removed the obsolete root `secure-sqlite/` tree (18 legacy files,
  3,996,561 bytes), standalone root bridge (3,146 bytes), and old
  `spiderbasic/SecureSQLite.pbi` copy (17,848 bytes). Their public roles are
  provided by the verified current `Libraries/` runtime and root
  `SecureSQLite.pbi`. This reduced the root-level obsolete copies by
  4,017,555 bytes.
- Removed empty root `docs/` and `examples/` directories after moving their
  user-facing content to `Documentation/` and `Demo/`.
- Removed four superseded RC2 staging attempts under `Source/BuildArchive/`
  after confirming they were unreferenced generated outputs, contained no
  database or backup files, and duplicated test/build results. This removed
  1,477 files totaling 125,134,472 bytes (about 119.4 MiB). Historical
  development and security reports remain in `Source/docs/`.
- Removed the superseded `Source/ReleaseArchive/1.0.0-rc.1/` archive copy and
  its five metadata/result files after RC2 validation. Its 6 files totaled
  7,687,332 bytes; RC1 test evidence remains documented in the historical
  reports.
- Kept the last checked release candidate at
  `Source/dist/phase100/rc4/` (`rc2/` and `rc3/` remain as previous candidates).

No public API, cryptographic setting, database format, or security architecture
was intentionally changed by the layout consolidation.

## User archive

`Source/scripts/Package-Phase100.ps1` creates
`Source/dist/phase100/rc4/SecureSQLite-1.0.0-rc.4.zip` from an explicit
allowlisted staging tree. It contains the public PBI, `Libraries/`, `Demo/`,
`Documentation/`, `Licenses/`, README/version files, and an internal
`SHA256SUMS.txt`. It excludes `Source/`, development dependencies, tests,
test hooks, internal reports/manifests, temporary workspaces, build scripts,
precompiled websites, and database or backup files. `Demo/` holds only the four
example sources and `SecureSQLite_Notes/` (source, README, `Libraries/`); the
script fails if any generated JavaScript, HTML or CSS outside
`Demo/SecureSQLite_Notes/Libraries/` or any `Website/` path is present. The Demo
uses synthetic test data only.

The archive was extracted into a fresh directory and validated; the Notes demo
was compiled from the extracted tree (no `Source/` content, no Node.js needed to
compile) into a test website under `Source`, tested in Edge, and built a second
time with an identical file list. The archive is an isolated release candidate;
this is not production approval or publication.

## Verification

The completed RC4 archive run reported (earlier values are kept in
`docs/Phase100_TestReport.md`):

| Check | Result |
|---|---|
| Node regression | 107/107 PASS (run inside the RC4 build) |
| SpiderBasic 4.00 build | Four public examples, Notes demo (project and extracted archive) and standalone `SecureSQLite.pbi` compiled successfully. |
| Microsoft Edge Notes checks | 29/29 PASS from the project build and 29/29 PASS from the website built from the freshly extracted archive; 0 missing resources, 0 diagnostics. |
| Four examples in Edge | Basic, Password, Backup (download, file chooser, import), Inactivity: PASS, no 404/console errors (from the extracted archive). |
| `Libraries/` comparison | 18/18 identical relative paths and SHA-256 values: root, `Demo/SecureSQLite_Notes/Libraries`, archive root, archive Demo, built test website. |
| Demo content | 24 files, 2 directories; no `Website`, no HTML/CSS, no JavaScript outside `Libraries/`. |
| Repeated clean website build | PASS (141 files each time, identical lists). |
| Microsoft Edge documentation checks | 5/5 PASS. |
| Documentation validation | PASS. |
| SQLCipher JavaScript SHA-256 | `57522152F9C1A0094346599F4301A4A16197B82551068F59A3949FC658B5013F` |
| Embedded WASM SHA-256 | `29F23A15901BE98F9A42731EA42D9D903A89DA9FFE8858C5A27F4311E9801A44` |
| Fresh archive demo smoke | PASS; packaged example compiled and ran on Microsoft Edge. |
| Release ZIP SHA-256 | `80037c9a17749d0a0b0007d4cbae4a59d6e6532838cfcf87b9b339114b0c5d45` |

The obsolete root runtime/module copies, temporary RC2 workspaces, and
superseded RC1 archive copy removed 136,839,359 bytes in total (about
130.5 MiB). The RC4 archive, manifest, and checksum files are in
`Source/dist/phase100/rc4/`. See
`Source/docs/Phase100_TestReport.md` for the detailed test and artifact record.
No Git commit, tag, or publication was created.
