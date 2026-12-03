# Phase 1.0.0 RC2/RC3/RC4 Test Report

## Scope and status

This report records the isolated `1.0.0-rc.2` candidate after the final public
directory consolidation, the `1.0.0-rc.3` candidate after the Demo directory
cleanup and, in the last section, the current `1.0.0-rc.4` candidate (Notes demo
as source only). The RC2 sections describe the superseded
candidate in `Source/dist/phase100/rc2/`; the current candidate is RC4 in
`Source/dist/phase100/rc4/`. It is not production approval. The existing reduced
verification scope was used; no broad stress or security audit was added.
Browser storage-failure checks are simulations, not claims of actual quota
failures.

## Results

| Check | Result |
|---|---|
| Complete Node regression | 107/107 PASS |
| SpiderBasic 4.00 | All four public examples and the Notes demo compiled. |
| Microsoft Edge Notes suite | 29/29 PASS in the project and 29/29 PASS from the freshly extracted archive. |
| Microsoft Edge documentation checks | 5/5 PASS. |
| Documentation/API/link validation | 153 UTF-8 HTML pages PASS. |
| Fresh extracted archive smoke | PASS; packaged example compiled and ran on Microsoft Edge. |
| Fresh extracted Notes website rebuild | PASS without `Source/` or Node.js; copied runtime matched root `Libraries/`. |
| SQLCipher JavaScript SHA-256 | `57522152F9C1A0094346599F4301A4A16197B82551068F59A3949FC658B5013F` |
| Embedded WASM SHA-256 | `29F23A15901BE98F9A42731EA42D9D903A89DA9FFE8858C5A27F4311E9801A44` |

The Notes Edge suite covered password-protected reload/bootstrap, browser
restart, ownership/multi-window behavior, locking, backup import/export,
persistence, and commit-resolution flows. The storage-failure test is
explicitly simulated. Documentation validation covered local bilingual
navigation and links; the Edge checks verified offline use.

## Structure and path checks

- `SecureSQLite.pbi` is at the project root and initializes the bridge at
  `Libraries/secure-sqlite-bridge.js`, relative to the generated HTML page.
- `Libraries/` contains the production runtime closure; its bridge imports
  modules relative to itself. SQLCipher JavaScript and embedded WASM hashes
  were verified after extraction.
- The Notes demo includes the current root PBI by relative path. Its build
  copies the current `Libraries/` tree exactly into `Website/Libraries/`.
  Recursive verification found 18/18 identical relative paths and SHA-256
  values, with no extra directories or files.
- The previous `Website/Libraries/javascript/` was explicitly created by
  `Build-Website.ps1`, which copied SpiderBasic's 189 installed browser
  support assets there before overlaying the SecureSQLite files. The compiler
  only emitted references according to `/LIBRARYPATH`; it did not create or
  populate that directory. The build now keeps compiler resources under
  `Website/SpiderBasic/javascript/` and the SecureSQLite runtime in its own
  exact copy of root `Libraries/`.
- Repeated builds replace the managed runtime trees and do not leave stale
  `Libraries/javascript/` or former `SpiderBasicRuntime/` paths. The shortened
  `SpiderBasic/` output path also keeps the deepest user-ZIP extraction path
  below 260 characters on Windows.
- Microsoft Edge completed the existing 29 checks against the rebuilt
  website and the fresh-ZIP website; both runs reported no missing resources
  and no HTTP 404 responses. The package script rebuilt the extracted demo
  with SpiderBasic 4.00 and verified the runtime tree again.
- Root legacy `secure-sqlite/`, root bridge, and `spiderbasic/` copies were
  removed after the archive, extracted Demo rebuild, and Edge checks passed.
  Empty root `docs/` and `examples/` directories were also removed.
- The removed legacy runtime, bridge, and module copy occupied 4,017,555
  bytes. No personal database or backup files were found in the removed
  paths or published archive.
- Four unreferenced RC2 build/package-attempt workspaces were removed after
  confirming they contained only generated HTML/JavaScript, browser results,
  images, and package outputs; no database or backup files were present.
  Their 1,477 files occupied 125,134,472 bytes. The final RC2 candidate and
  its verification artifacts remain intact.
- The superseded RC1 archive copy and five adjacent metadata/result files
  were removed after the RC2 package passed. These six files occupied
  7,687,332 bytes; historical RC1 test evidence remains in the reports.
- Total measured size reduction from the legacy root copies and superseded
  build/release outputs was 136,839,359 bytes (about 130.5 MiB).

## Release archive (RC2, superseded by RC3)

The user archive is
`Source/dist/phase100/rc2/SecureSQLite-1.0.0-rc.2.zip`. It includes the root
PBI, complete `Libraries/`, `Demo/`, `Documentation/`, `Licenses/`, README,
version, and internal checksums. `Source/`, tests, development dependencies,
diagnostics, reports, test hooks, and personal data are excluded. The Notes
demo uses synthetic data only.

| Artifact check | Result |
|---|---|
| Internal package SHA-256 entries | 401 verified. |
| External checksum entries | 2 verified. |
| Release ZIP SHA-256 | `47690351b2c7b279be69eafb57cfe2584588dc8ba3696c1d678d2016b1a4d84a` |
| External package-manifest SHA-256 | `c62b149f04c7a947bb77eba397614affa54ade5693cd336a8e69734f00577e14` |
| Fresh archive content audit | PASS; no `Source/`, test hooks, manifests, databases, or backups. |

The candidate status remains “isolated release candidate; not
production-approved.” No commit, tag, or publication was created.

## Native SpiderBasic demo conversion (JavaScript reduction)

The demonstration programs were converted from hand-written JavaScript to
regular SpiderBasic 4.00 code, SQL and the public SecureSQLite API. The module,
the runtime in `Libraries/`, the public API, the security architecture and the
data format were not changed (root `Libraries/` is byte-identical to the
previous RC2: 18/18 SHA-256 values). Compiler-generated JavaScript is not
counted; only `!`-prefixed inline blocks written by hand are.

### Hand-written JavaScript before and after

| Source | Blocks before | Lines before | Blocks after | Lines after |
|---|---|---|---|---|
| `SecureSQLite_Notes.sb` | 15 | 60 | 3 | 3 |
| `SecureSQLite_Basic.sb` | 6 | 6 | 0 | 0 |
| `SecureSQLite_Password.sb` | 0 | 0 | 0 | 0 |
| `SecureSQLite_Backup.sb` | 5 | 31 | 0 | 0 |
| `SecureSQLite_Inactivity.sb` | 4 | 31 | 0 | 0 |
| `SecureSQLite.pbi` integrated demo (after `EndModule`) | 1 | 6 | 0 | 0 |
| **Total** | **31** | **134** | **3** | **3** |

### Notes demo: replaced blocks

| Former block (browser APIs) | Now |
|---|---|
| `UrlParameter` (`URLSearchParams`) | `CountProgramParameters()`, `ProgramParameter()`, `StringField()` |
| `SetBodyAttribute` (`document.body.setAttribute`, test hooks) | removed; visible state labels incl. new “⏳ Bitte warten …”; test runner derives state from the UI |
| `IdleSeconds`, `TouchActivity` (window listeners, `performance.now`) | gadget events (`BindEvent(#PB_Event_Gadget)`) and idle time accumulated from timer steps with `ElapsedMilliseconds()` |
| `LocalDate` (`toLocaleString`) | SQL `strftime(…, 'localtime')` |
| `BackupFileName` (`Date`) | `FormatDate()`, `Date()` |
| `SaveBackupFile` (Blob, anchor download) | `CreateFile()`, `WriteData()`, `ExportFile()` |
| `OpenBackupPicker`, `BackupSelected`, `SelectedBackupName`, `SelectedBackupMemory`, `ClearSelectedBackup` (file input, `arrayBuffer`) | `OpenFileRequester()`, `ReadFile()`, `Lof()`, `ReadData()`, `GetFilePart()` |

The other examples were converted analogously (download/picker with the file
commands, password input with gadgets, activity with gadget events, results as
a visible `Result: PASSED/FAILED` log line). The integrated demo's favicon block
was removed; an IDE (F5) run therefore requests `/favicon.ico` once, a harmless
404 of the IDE web server.

### Remaining JavaScript (Notes demo, 3 one-line blocks, marked `JAVASCRIPT REQUIRED`)

| Procedure | Reason |
|---|---|
| `BrowserSupported()` | No public capability query; `StartInspect()` works without Web Crypto/Web Locks. Keeps the early “browser not supported” notice. |
| `SetDirtyGuard()` | No SpiderBasic command for `beforeunload`. |
| `ReloadPage()` | No SpiderBasic command to reload the page. |

### Missing module function (proposal only, not implemented)

A public capability check (Web Crypto, Web Locks, IndexedDB, WebAssembly), or
`StartInspect()`/`StartInitialize()` failing with `ERR_STORAGE_LOCK_UNAVAILABLE`
/ `ERR_CRYPTO_UNAVAILABLE` when they are missing, would remove
`BrowserSupported()`.

### Test results of this conversion

| Check | Result |
|---|---|
| SpiderBasic 4.00 | Notes demo, four examples, standalone `SecureSQLite.pbi` compile. |
| Complete Node regression | 107/107 PASS (no module/runtime change). |
| Microsoft Edge Notes suite | 29/29 PASS in the project and from the freshly extracted archive (no console/page errors, no HTTP 404). |
| Four examples in Edge | Basic, Password, Backup (download, file chooser, import) and Inactivity (lock, wrong and correct password; run with a 0-minute variant) PASS. |
| Microsoft Edge documentation checks | 5/5 PASS; documentation validation PASS. |
| Libraries structure | Root `Libraries/` = `Website/Libraries/` = previous RC2 (18/18 identical). |
| SQLCipher JavaScript SHA-256 | `57522152F9C1A0094346599F4301A4A16197B82551068F59A3949FC658B5013F` |
| Embedded WASM SHA-256 | `29F23A15901BE98F9A42731EA42D9D903A89DA9FFE8858C5A27F4311E9801A44` |
| Release ZIP SHA-256 | `47690351b2c7b279be69eafb57cfe2584588dc8ba3696c1d678d2016b1a4d84a` |
| Package manifest SHA-256 | `c62b149f04c7a947bb77eba397614affa54ade5693cd336a8e69734f00577e14` |

### Behavior differences and fixes

- Inactivity: mouse movement and scrolling without a click no longer count
  (the former wheel listener is gone); the lock therefore never comes later than
  before. Idle time is accumulated from timer steps; a backwards clock change is
  ignored, a forward jump counts as idle.
- Dates use `TT.MM.JJJJ HH:MM:SS` (local time) instead of the browser locale.
- Fixed the Inactivity example, which finished jobs before reading their results
  (`ERR_BRIDGE_HANDLE` at startup) and showed a never-hidden DOM prompt.
- Development tooling: the Edge runners read the UI instead of `data-*`
  attributes; `Test-Phase100Documentation.py` limits the procedure-comment check
  to the module body; `Build-Phase100.ps1` creates `notes-test\Libraries`
  before copying.

### Remaining limitations

No actual quota failure was triggered (simulated only). Mouse-only activity is not
recognised. The integrated demo shows an IDE favicon 404. No production approval,
commit, tag or publication.

## RC5: command-specific constant documentation

The RC5 documentation change is documentation-only. `DeclareModule
SecureSQLite` remains the sole source for the public constant inventory; no
constant name or value was changed.

| Check | Result |
|---|---|
| Public constants discovered | 11 |
| Documented constants | 11/11, German and English |
| Command pages with constants section | 24 per language; no empty sections |
| Central constants overview | PASS; all names are qualified as `SecureSQLite::#...` |
| Constant manifest/API comparison | PASS; exact names and numeric values match `DeclareModule` |
| Command mapping and cross-references | PASS |
| Documentation validator | PASS: 153 UTF-8 HTML pages, 40 commands, 11 constants |
| Python syntax validation | PASS for generator and validator |
| Executable examples | Existing symbolic constant usage preserved; no numeric constant replacements required |

Error identifiers remain in the separate bilingual error reference. Immediate
start return values and later asynchronous `SecureSQLite::#Job...` states are
documented separately. No internal constants, public API, security
architecture, cryptographic component, or data format was changed.

### RC5 release candidate artifact

| Artifact | Result |
|---|---|
| Release archive | `Source/dist/phase100/rc5/SecureSQLite-1.0.0-rc.5.zip` |
| Release ZIP SHA-256 | `8a070a1abe962bbd46366f637261ee4cc977eac3e45c4ecb263546154fc05610` |
| Release package-manifest SHA-256 | `9137761fb331af7d034f8aeb6922d03303d4eb2ca91261c4f8e7bf3fc07dd4e1` |
| Fresh archive smoke | PASS; packaged example compiled and passed on Edge |
| Fresh extracted Notes demo | PASS; 29/29 Edge checks |
| Libraries and runtime hashes | PASS; SQLCipher `57522152F9C1A0094346599F4301A4A16197B82551068F59A3949FC658B5013F`, embedded WASM `29F23A15901BE98F9A42731EA42D9D903A89DA9FFE8858C5A27F4311E9801A44` |
| Demo tree after build | 24 files, 4,097,786 bytes, no Website directory, no generated web files outside `Libraries` |

## RC5: concise command-reference examples

| Check | Result |
|---|---|
| Bilingual command pages with focused examples | 80/80 |
| Distinct procedure examples | 40, shared identically between German and English |
| Example size | 168 lines total; 2–8 lines per example; maximum 10 enforced by validator |
| Example output | Uses SpiderBasic `Debug`; no window or gadget code |
| Public SpiderBasic examples | 4/4 compiled with SpiderBasic 4.00 by `Build-Phase051.ps1` |
| Async handling | Start examples distinguish immediate acceptance/errors; each page documents polling, result/error access, and `FinishJob()` |
| Blocking waits | None; validator rejects `While` loops |
| Notes workflow source | Removed; the 1,929-line application workflow was not suitable as a repeated per-command example |
| Documentation validator | PASS; 153 pages, local links, anchors, offline assets, sections, and focused examples |
| Edge documentation checks | 5/5 PASS; includes syntax copy and offline `file://` operation |

These are concise command-focused API snippets, not complete programs. The
standalone Basic, Password, Backup, and Inactivity examples remain the
compilable end-to-end workflows.
| Documentation Edge checks | 5/5 PASS |

The existing 29/29 Notes Edge suite remains the representative browser
verification for database creation/opening, SQL, binding, persistence,
password changes, locking, commit resolution, inactivity locking, and backup
flows. The documentation workflow source compiles independently; its appended
coverage procedure is compile-only and is not executed during the browser run.

## Standalone documentation example verification

| Check | Result |
|---|---|
| Documentation HTML pages | 157/157 PASS |
| Public command pages | 84/84 |
| Public procedures | 42/42 |
| Complete `.sb` downloads | 42/42 |
| Identical German/English source | 42/42 |
| UTF-8 `.sb` source with BOM | 42/42 |
| Uniform `XIncludeFile "SecureSQLite.pbi"` include | 42/42 |
| Python documentation validator | PASS |
| Average example size | 49.5 lines |
| Maximum example size | 92 lines |
| Blocking `While` loops | 0 |

The runtime execution result for every command page is not claimed: no broad
browser matrix was executed. The existing Edge suites and complete workflow
examples remain the representative runtime evidence. Every downloaded example
must be saved next to `SecureSQLite.pbi` and the complete `Libraries` directory
must be beside the generated HTML.

## ASync event API test status

| Check | Result |
|---|---|
| SpiderBasic PBI syntax | PASS |
| Core JavaScript syntax | PASS |
| Bridge JavaScript syntax | PASS |
| Documentation pages | 205/205 PASS |
| Node regression | 107/107 PASS |
| ASync example syntax | BindASync, UnBindASync, compatibility example PASS |
| Edge runtime completion event | Not yet run against the rebuilt SecureSQLite browser build |

No successful browser completion event is claimed until the rebuilt runtime is
served and Edge verifies registration, exactly one completion, Busy, and
result/error access.

## RC3: Demo directory cleanup (`1.0.0-rc.3`)

Scope: the whole `Demo/` tree. No module, runtime (`Libraries/`), public API,
security or data-format change; no new feature or phase.

### Inventory before and after

| Metric (`Demo/`, project) | Before | After |
|---|---|---|
| Files | 217 | 149 |
| Directories | 46 | 34 |
| Size | 16,192,044 bytes (15.4 MiB) | 6,654,867 bytes (6.3 MiB) |
| JavaScript files | 95 | 68 |
| Empty directories / database or backup files | 0 / 0 | 0 / 0 |
| Release ZIP | 7,632,503 bytes (RC2) | 4,441,272 bytes (RC3) |

The Demo contained no historical phase directories, build leftovers, backups or
temporary files, and no hand-written JavaScript file: the only JavaScript files
were the compiler output `SecureSQLite_Notes.js`, the 18 `Libraries/` runtime
files and the SpiderBasic runtime copied by the build. The cleanup therefore
concerned the SpiderBasic runtime copy in `Website/`.

### Classification of the 217 former files

| Group | Files | Category |
|---|---|---|
| `Demo/*.sb` (four examples) | 4 | Current application / compilation |
| `SecureSQLite_Notes.sb`, `Build-Website.ps1`, `Start-Server.ps1` | 3 | Current application / build / execution |
| `SecureSQLite_Notes_README.md` (now `README.md`) | 1 | User documentation |
| `Website/SecureSQLite_Notes.html`, `.js` | 2 | Execution (compiler output) |
| `Website/Libraries/` | 18 | Execution (exact root `Libraries/` copy, unchanged) |
| `Website/SpiderBasic/javascript/` needed part | 121 | Execution (compiler runtime) |
| `Website/SpiderBasic/javascript/` not needed | 68 | Not needed (removed) |

### Removed (68 files, 12 directories, all in `Website/SpiderBasic/javascript/`)

| Removed | Files | Reason |
|---|---|---|
| `onsenui-css/` (incl. fonts, icons, CSS) | 41 | Mobile UI library for `…Mobile` commands; not referenced by the compiled HTML or JavaScript. |
| `forge/` | 10 | Library of the Cipher/HTTP commands; not referenced. |
| `cipher/` | 3 | Hash/CRC helpers; not referenced. |
| `onsenui.min.js`, `jspdf.js`, `sql.min.js`, `pixi.min.js`, `pixi-filters.js`, `paper-full.min.js`, `soundjs.min.js`, `preloadjs.min.js`, `pako.min.js`, `bcrypt.min.js`, `canvas2svg.js`, `xregexp.min.js`, `wgxpath.min.js`, `debug.js` | 14 | Libraries of unused SpiderBasic command groups (mobile, PDF, SQL, sprites, vector, sound, packer, bcrypt, SVG, regex, XPath) or of the debugger. They are loaded only when the compiler lists them in the generated HTML or `require([...])` calls; this program's output lists none of them. |

Not removed by extension alone: the compiled output names `xdate.min.js`,
`filesaver.min.js`, `canvas-toBlob.min.js`, `jdataview.min.js`,
`localforage.min.js`, `interact.min.js`, `mousetrap.min.js`,
`mousetrap-global-bind.min.js`, `seedrandom.min.js`; `main.js` names `put.min.js`,
`jquery.min.js`, `jquery-ui.custom.min.js`, `jquery.injectCSS.js`,
`jquery.blockUI.min.js`; plus the loaders `init.js`, `main.js`, `platform.js`.
These stay. `dojo/` (99), `themes/` (4) and `media/` (1) stay completely because
dojo loads gadget modules, locale bundles and images on demand. Evidence: in the
29 Edge checks the server delivered 26 of the 121 SpiderBasic files, 18 of 18
`Libraries/` files and the two compiled files (46 of 141); all other kept files
are lazily or browser-dependently loaded (31 locales, themes) and were kept
deliberately because one browser run cannot prove they are unused. Nothing
requested was missing (0 missing resources, 0 diagnostics).

Also changed: `SecureSQLite_Notes_README.md` was renamed to `README.md` (all
references updated). Retained JavaScript files after cleanup: `SecureSQLite_Notes.js`
(compiler output, 1), `Libraries/` (SecureSQLite runtime, 18, required), and the
SpiderBasic runtime (49 JavaScript files of the 121 runtime files, required by
the compiled program and dojo).

### Build script

`Build-Website.ps1` was rewritten as a clean build (see `PROJECT_STRUCTURE.md`):
staging in a new temporary directory, runtime closure derived from the compiled
output, exact `Libraries/` copy with SHA-256 comparison, allowlist check of the
staged files, check that every HTML reference exists, swap only after success,
rollback on failure, deletions limited to `Website` and the staging directory
after path checks, and an abort before any change when the old `Website`
contains database or backup files. Removed from the script: merging with old
output, preserving unmanaged Website files, the `secure-sqlite/` and
`SpiderBasicRuntime/` legacy removal, and the lowercase-path replacement.
Guards were tested: a `.ssbackup` in the old Website stops the build and leaves
it untouched; an output directory not named `Website` is refused; no staging
directory remained.

### Compiler resources still required

The 121 files listed above (`Website/SpiderBasic/javascript/`: loaders, the nine
and five libraries named by the compiled program, `dojo/`, `themes/`, `media/`),
produced from the SpiderBasic 4.00 installation (`Libraries\javascript`). The
compiler's own `/COPYLIBRARIES` would copy all 189 files; the build deliberately
copies only the derived closure.

### Test results

| Check | Result |
|---|---|
| SpiderBasic 4.00 | Notes demo, four examples (also from the extracted archive) and standalone `SecureSQLite.pbi` compile. |
| PowerShell syntax | All scripts under `Source/scripts`, `Build-Website.ps1`, `Start-Server.ps1`: 0 errors. |
| Two clean website builds | 141 files each; identical file lists; only `SecureSQLite_Notes.html` differs (`?t=` timestamp). No retired file reappeared; 0 staging leftovers. |
| Microsoft Edge Notes suite | 29/29 PASS in the project and from the freshly extracted archive; 0 missing resources, 0 HTTP 404, 0 console/page diagnostics. Includes password, inactivity lock, commit failure handling, backup export/import. |
| Four examples in Edge (from the extracted archive) | Basic, Password, Backup (download, file chooser, import), Inactivity (lock, wrong and correct password; 0-minute variant): PASS; no network/console errors (`/favicon.ico` of the generated example pages ignored). Result: `edge-examples-result.json`. |
| Libraries | 18/18 identical relative paths and SHA-256 values in root, project Website and archive; no extra JavaScript, no extra directories. |
| SQLCipher / WASM SHA-256 | `57522152F9C1A0094346599F4301A4A16197B82551068F59A3949FC658B5013F` / `29F23A15901BE98F9A42731EA42D9D903A89DA9FFE8858C5A27F4311E9801A44` (verified). |
| Fresh archive rebuild | The extracted Demo rebuilt without `Source/` and Node.js; Website file list unchanged; Libraries tree identical. |
| Node regression | 107/107 PASS (no module or runtime change). |
| Documentation | Regenerated and validated; Edge documentation checks 5/5. |
| Archive | `SecureSQLite-1.0.0-rc.3.zip`, 4,441,272 bytes; archive `Demo/` file list equals the project `Demo/` (149 files). |

| Artifact | SHA-256 |
|---|---|
| `SecureSQLite-1.0.0-rc.3.zip` | `ad8b0484bdd6df912a151f64edcc6761a31947566f373c69a71b207b698556f4` |
| `package/SecureSQLite/SHA256SUMS.txt` | `1631e03fea97337feb4dcc1efdc5df0e17a52ac8851baf2f81b8ea80ac3f069e` |

The internal `SHA256SUMS.txt` lists every file of the package.

### Remaining limitations

- Evidence for the runtime closure comes from Microsoft Edge only; other browsers
  may load other kept files (locales, fonts, themes), which are all present.
- Changing the program to use further SpiderBasic command groups changes the
  compiled output; the build then derives and copies the additional runtime
  files automatically (a missing one stops the build).
- Example pages generated by SpiderBasic have no favicon (browser `/favicon.ico` 404).
- Storage failures remain simulated. No production approval, commit, tag or
  publication; RC2 artifacts remain unchanged in `Source/dist/phase100/rc2/`.

Note (RC4): the compiled Notes website, `Build-Website.ps1` and `Start-Server.ps1`
described in this RC3 section no longer belong to the Demo; see the RC4 section.

## RC4: Notes demo as SpiderBasic source only (`1.0.0-rc.4`)

Scope: the Notes demo is delivered as source (`SecureSQLite_Notes.sb`,
`README.md`, `Libraries/`) instead of a precompiled website. No module, runtime
(`Libraries/` content), public API, security or data-format change; no new
feature or phase.

### Final Demo structure

```text
Demo/
  SecureSQLite_Basic.sb
  SecureSQLite_Password.sb
  SecureSQLite_Backup.sb
  SecureSQLite_Inactivity.sb
  SecureSQLite_Notes/
    SecureSQLite_Notes.sb      includes ..\..\SecureSQLite.pbi (no module copy)
    README.md
    Libraries/                 18 files, identical to the root Libraries/
```

### Removed and moved

| Item | Files | Action |
|---|---|---|
| `Demo/SecureSQLite_Notes/Website/` (compiled HTML and JavaScript, `SpiderBasic/javascript/` runtime incl. dojo, themes, media; `Libraries/` copy) | 141 files (6,538,762 bytes), 33 directories | Removed. Checked beforehand: 0 database or backup files. |
| `Demo/SecureSQLite_Notes/Build-Website.ps1` | 1 | Moved to `Source/scripts/Build-Website.ps1`. |
| `Demo/SecureSQLite_Notes/Start-Server.ps1` | 1 | Moved to `Source/scripts/Start-Server.ps1`. |
| `Source/scripts/Build-Phase060.ps1`, `Build-Phase090.ps1` | 2 | Removed: obsolete builders of superseded phases that would have recreated `Demo/SecureSQLite_Notes/Website`. |
| `Demo/SecureSQLite_Notes/Libraries/` | 18 | Added: copy of the root `Libraries/` (root stays the only source). |

### Sizes

| Metric | Original RC2 `Demo/` | RC3 `Demo/` | RC4 `Demo/` |
|---|---|---|---|
| Files | 217 | 149 | 24 |
| Directories | 46 | 34 | 2 |
| Size | 16,192,044 bytes | 6,654,867 bytes | 4,097,786 bytes |
| JavaScript files | 95 | 68 | 18 (all in `Libraries/`) |
| User ZIP | 7,632,503 bytes | 4,441,272 bytes | 3,267,521 bytes |

### Script changes

- `Build-Website.ps1` (now in `Source/scripts`): new parameters `-ProjectRoot` and
  `-WebsitePath`; default output `Source/dist/notes/Website`; refuses any output
  inside `Demo/`; additionally compares `Demo/SecureSQLite_Notes/Libraries` with
  the root `Libraries/`. `Start-Server.ps1`: parameter `-WebsitePath`, same default.
- `Build-Phase100.ps1`: builds the test website directly to
  `dist/phase100/rc4/notes-project/Website`; fails if a `Website` directory exists
  inside the Demo. `Build-Phase051.ps1`: syncs `Demo/SecureSQLite_Notes/Libraries`
  from the root `Libraries/` (stale files stop the build).
- `Package-Phase100.ps1`: allows only `Libraries`, `README.md`,
  `SecureSQLite_Notes.sb` in the Notes demo; fails on web files in `Demo/` outside
  `Libraries/`, on any `Website/` path and on `Source/` in the ZIP; compiles the
  Notes demo from the freshly extracted archive into
  `dist/phase100/rc4/fresh-website`, runs the 29 Edge checks against it, rebuilds
  it a second time and compares file lists; checks that no `Website` appeared
  inside the Demo.
- New `Source/tests/phase100-examples-edge.mjs` (functional check of the four
  examples in Edge). Version `1.0.0-rc.4` in scripts, README, `VERSION`.

### Using the Demo and the `Libraries` question

The Demo is used like any SpiderBasic example: open `SecureSQLite_Notes.sb` in the
IDE, compile with SpiderBasic 4.00, start. Verified: `sbcompiler.exe` does **not**
provide `Libraries/` (even `/COPYLIBRARIES` copies only the 189 SpiderBasic
runtime files), so a web export needs `Libraries/` copied next to the generated
HTML; the Notes README states this. **IDE F5 was not verified**: an attempt to
drive the IDE (open file, F5) was interrupted by user input in the IDE window and
could not be completed, so it is not known whether the IDE web server serves
`Libraries/` from the source folder or needs it beside its own output. Verified
instead: direct compilation with `sbcompiler.exe`, `Libraries/` and the
SpiderBasic runtime beside the HTML, HTTP server, Edge (29 checks and four
examples). Without `Libraries/` the application reports `ERR_BRIDGE_MISSING`.

### Test results

| Check | Result |
|---|---|
| SpiderBasic 4.00 | Notes demo (project and extracted archive, compiled directly from the extracted tree without `Source/`), four examples and standalone `SecureSQLite.pbi` compile. |
| Relative include/load paths | `IncludeFile "..\..\SecureSQLite.pbi"` resolves from project and extracted archive; no `SecureSQLite.pbi` copy in `Demo/`; `Libraries/secure-sqlite-bridge.js` loads relative to the HTML (29 Edge checks, 0 missing resources). |
| Microsoft Edge Notes suite | 29/29 PASS from the project build and from the website built from the freshly extracted archive; 0 HTTP 404, 0 console/page diagnostics. |
| Four examples in Edge (extracted archive) | Basic, Password, Backup (download, chooser, import), Inactivity: PASS. |
| Libraries | 18/18 identical paths and SHA-256 values: root, Demo copy, archive root, archive Demo, built website. SQLCipher/WASM SHA-256 verified (`57522152…B5013F`, `29F23A15…801A44`). |
| Node regression | 107/107 PASS (inside the RC4 build). |
| Documentation | Regenerated and validated; Edge documentation checks 5/5. |
| PowerShell syntax | All scripts in `Source/scripts`: 0 errors. |
| No Website in Demo | After build, tests and packaging: no `Website`, HTML, CSS or non-`Libraries` JavaScript under `Demo/`; ZIP contains none, no `Source/`, no `.ps1`. |
| Rebuild | A second website build from the extracted archive produced an identical 141-file list; no Demo `Website` reappeared. |
| Archive | `SecureSQLite-1.0.0-rc.4.zip`, 3,267,521 bytes, 209 entries, 208 internal checksum entries. |

| Artifact | SHA-256 |
|---|---|
| `SecureSQLite-1.0.0-rc.4.zip` | `80037c9a17749d0a0b0007d4cbae4a59d6e6532838cfcf87b9b339114b0c5d45` |
| `package/SecureSQLite/SHA256SUMS.txt` | `d90bc85fcb8e663c2093ded730e1b372be125132d566abf6ff90f0fcca28caad` |

### Remaining limitations

- IDE F5 not verified (see above); the `Libraries/` step for web export is manual.
- The four standalone examples reference the root `Libraries/` the same way; they
  need it beside their generated HTML as well.
- Evidence for the SpiderBasic runtime closure of the test website comes from
  Microsoft Edge only. Storage failures remain simulated.
- No production approval, commit, tag or publication. RC2 and RC3 artifacts
  remain in `Source/dist/phase100/rc2/` and `rc3/`.

## RC5 final: browser compatibility API

The RC5 build validates the public compatibility commands before runtime or
database initialization. `IsSupported()` and `GetMissingFeatures()` use the
same synchronous feature check; controlled Edge fixtures invoke neither
storage methods, locks, random generation, WebAssembly instantiation nor
cryptographic operations. Initialization remains at `#NotStarted` in each
fixture.

| Check | Result |
|---|---|
| Public API and compile | `SecureSQLite.pbi` standalone/integrated demo, four separate SpiderBasic examples, Notes demo, and the compatibility example compile with SpiderBasic 4.00. |
| Supported Edge context | `IsSupported()` returned `#True`; `GetMissingFeatures()` returned an empty string. |
| Controlled missing-feature fixtures | **12/12 PASS**: insecure context; missing Web Crypto API, `crypto.getRandomValues()`, `crypto.subtle`, Web Locks, IndexedDB, WebAssembly, URL, TextEncoder, and TextDecoder; multiple missing features; supported browser. |
| Side effects and consistency | Both return values agreed in all fixtures; initialization stayed `#NotStarted`; instrumentation recorded zero storage open/enumeration calls, lock requests, random generation, crypto operations, or WASM instantiations. |
| Notes startup guard | **29/29 Edge checks PASS**. The missing-Web-Locks case displays the explicit missing-feature message, does not offer database creation, and does not load/initialize the bridge. |
| Node regression | **107/107 PASS**. |
| Documentation | **157 UTF-8 HTML pages**; all 42 command pages and 11 public constants validated; Edge documentation checks **5/5 PASS**. |
| Runtime hashes | SQLCipher JavaScript SHA-256 `57522152F9C1A0094346599F4301A4A16197B82551068F59A3949FC658B5013F`; embedded WASM SHA-256 `29F23A15901BE98F9A42731EA42D9D903A89DA9FFE8858C5A27F4311E9801A44`. |

Compatibility names are stable English labels: `Secure Context`, `Web Crypto
API`, `crypto.getRandomValues()`, `crypto.subtle`, `Web Locks API`, `IndexedDB`,
`WebAssembly`, `URL`, `TextEncoder`, and `TextDecoder`. These checks confirm
feature presence only; they do not prove available storage, successful runtime
loading, cryptographic support for every operation, or successful database
access.

## SQLite 1.0.0 API-unification status

| Check | Result |
|---|---|
| Public module and command names | `DeclareModule SQLite` / `SQLite::` prepared and SpiderBasic syntax checked |
| Documentation | 205 HTML pages; 48 commands; 29 constants; validator PASS |
| Node regression | 107/107 PASS |
| Public SpiderBasic demos | Syntax checks PASS for Basic, Password, Backup, Inactivity and Notes |
| Edge async runtime | PARTIAL/BLOCKED: export loads but the sample UI remained empty; no completion-event success claimed |
| Release candidate | Not created; no checksums or publication |

The final PASS requires confirmed Edge event completion, exactly one terminal
event per job, Busy behavior, SQL/BLOB/backup result ownership, and the existing
Notes suite. No production release or publication was created.

## RC5 final archive

- Archive: `SecureSQLite-1.0.0-rc.5.zip`, **3,301,415 bytes**, 214 entries.
- Archive SHA-256: `3ffd15ac52b23be9f93a59c7139b973d02ba1af29cdbe7f629bf88912ebc6806`.
- Package `SHA256SUMS.txt` SHA-256:
  `1b012d99fa3a4ac301f4601df4c48128e520b29d3b9541966aaa6a050c50a6ea`;
  it contains 213 file checksums.
- The internal checksum inventory was regenerated from the final package;
  root and Notes `Libraries/` each contain 18 files and match by relative path
  and SHA-256.
- The archive contains `CHANGELOG.md` and the generated bilingual
  documentation. The package validator confirms no `Source/` tree, no
  precompiled Notes website, and no generated HTML/JavaScript/CSS outside the
  required `Demo/SecureSQLite_Notes/Libraries/`.

## Documentation example revision

| Metric | Before | After |
|---|---:|---:|
| Independent examples | 49 | 49 |
| Manual job-monitoring examples | 31 | 1 |
| Timer examples | 31 | 0 |
| Window examples | 31 | 0 |
| BindASync examples | 4 | 31 |
| GUI-free examples | 18 | 49 |
| Total lines | 2133 | 515 |
| Average lines | 43.5 | 10.5 |
| Maximum lines | 93 | 20 |
| SpiderBasic `/CHECK` | 49 previously compile-checked | 49/49 PASS |
| Edge executed examples | 0 | 0 |

The only remaining manual example is `JobStatus()` with an invalid job ID,
which is explicitly an exception. Edge runtime execution remains BLOCKED.
- The Notes source compiled from the freshly extracted archive without access
  to `Source/`; the 29 Edge checks and all 12 compatibility fixtures passed.
  The archive's Basic example also passed the isolated Edge smoke test.
- A second Notes build from the extracted archive did not create a
  `Website/` directory under the shipped Demo. The build, package, and
  PowerShell syntax checks passed.

External `SHA256SUMS.txt`:

```text
3ffd15ac52b23be9f93a59c7139b973d02ba1af29cdbe7f629bf88912ebc6806  SecureSQLite-1.0.0-rc.5.zip
1b012d99fa3a4ac301f4601df4c48128e520b29d3b9541966aaa6a050c50a6ea  package/SecureSQLite/SHA256SUMS.txt
```

## Current debug-side-effect and acceptance follow-up

This section supersedes the preceding example and event-runtime status.

| Check | Result |
|---|---|
| Static Debug review | 49 documentation downloads, five public demos and seven source templates checked. Five binding calls plus the already identified UnBindAsync call were corrected. Nested calls are checked; separate statements, quoted text and comments are excluded. |
| Changed examples | BindString, BindLong, BindDouble, BindNull, BindBlob and UnBindAsync: 6/6 SpiderBasic 4.00 `/CHECK` PASS. |
| Documentation | Generator and validator PASS: 205 pages, 48 commands, 29 constants, 128 errors, 19 bilingual guides; HTML/download equality checked. |
| UnBindAsync Edge | PASS without debugger on Microsoft Edge 158.0.4370.45. Initialization callback ran once; after successful removal it did not receive inspection. The remaining callback received inspection once and freed the successful job; no browser errors. |
| Event, Busy and result ownership | PASS on Edge 158.0.4370.45 using the existing BindBlob example without debugger and temporary observation of its generated JavaScript. Initialization, create, query and backup export each emitted one expected event; Busy was 1 after job acceptance and 0 at completion. The query returned one row with BLOB bytes 65, 66; its result became unavailable after FinishJob while the copied BLOB remained valid. Backup transfer succeeded once, the second transfer was refused, and the transferred bytes remained valid after FinishJob. |
| Notes Edge | All 29 individual checks passed on the current code, but the runner's overall result was **FAIL** due to missing `/favicon.ico` in both temporary test sites. After adding the same inline favicon used by the existing build, both sites started without HTTP or page errors. The 29 checks were not repeated and the original aggregate result remains FAIL. |
| Runtime consistency | Notes' two outdated runtime copies were synchronized with the root. The event changes already present in the shipped bridge were brought into the bridge source; the existing production transformations reproduce both the shipped bridge and core exactly. |
| Earlier evidence | The previous 107/107 Node results and 49/49 pre-change syntax checks are retained as historical evidence, not rerun or claimed as new results. Earlier RC5 Edge and security evidence applies to that earlier candidate, not automatically to this changed runtime. |

The existing targeted Phase 0.9 security review found no issues in its stated
scope; it was not a comprehensive or current independent audit. The existing
Notes runner's aggregate FAIL is retained rather than relabelled; the favicon
issue was separately corrected and checked without repeating the 29 passed
cases. The PowerShell build script is unsigned and has an Internet origin
marker under the system's RemoteSigned policy, so the prescribed build remains
blocked. Neither the current-user nor local-machine certificate store contains
a valid code-signing certificate with a private key or a valid trusted
code-signing publisher.
That was the status before the RC6 follow-up below; it is superseded by the
completed release-candidate checks recorded next.

## SecureSQLite 1.0.0-rc.6 completion

**Overall RC status: PASS.** This is an isolated release candidate for
synthetic data only; it is not production approval.

| Item | Result |
|---|---|
| PowerShell environment | PowerShell 7.6.6; effective `RemoteSigned` from `LocalMachine`. `MachinePolicy`, `UserPolicy`, `Process`, and `CurrentUser` were `Undefined`. |
| Build-script origin and unblock | The unsigned local `Source/scripts/Build-Phase051.ps1` had the only `Zone.Identifier` (`ZoneId=3`). Its content hash before the targeted `Unblock-File` was `3421AA67000BDE76258FF988FEC592C96A9D6855DF6EC111B5DAAE620522F03F`; the hash was unchanged by removing the stream. The script was reviewed locally before execution; it contained no signature-enforcement requirement. `Package-Phase100.ps1` and `Build-Website.ps1` had no zone stream. |
| Policy changes | None. The reviewed build ran normally under the existing `RemoteSigned` policy; no process bypass, persistent policy change, signing certificate, or generated key was used. |
| Build | SpiderBasic 4.00 build passed: integration app, standalone PBI, four public demos, compatibility example, and Rows example. The helper now stages standalone documentation examples with their expected PBI and replaces stale documentation staging before packaging. |
| Notes Edge suite | **29/29 PASS** from the freshly extracted RC6 archive on Microsoft Edge 158.0.4370.45; zero failed cases, diagnostics, or missing resources. The generated Notes HTML contains the inline favicon. This was the only Notes full-suite run for RC6. |
| Documentation | **205 UTF-8 HTML pages PASS** after extraction; 48 commands, 29 constants, 128 errors, 19 bilingual guides. The previously verified 5 offline Edge UI checks and 12 compatibility fixtures were reused because those components were unchanged. |
| Runtime consistency | Extracted package root `Libraries/`, the Notes demo `Libraries/`, and the project runtime matched by relative paths and SHA-256. |
| Package smoke | PASS: ZIP structure, 310 internal SHA-256 entries, required runtime libraries, favicon, and SpiderBasic compilation of `Demo/SecureSQLite_Basic.sb` from the extracted archive. No additional browser smoke was run. |
| Reused evidence | Prior 107/107 Node regression, 49/49 example checks, six changed-example SpiderBasic checks, Edge event/UnBindAsync/Busy/result-ownership checks, and 29 Notes individual cases are retained without rerunning. |

### RC6 archive

- Archive: `Source/dist/phase100/rc6/SecureSQLite-1.0.0-rc.6.zip`
- Size: **3,459,961 bytes**
- SHA-256: `274eddf8698cbde1b126a1bbce09f26c02e9b95b2c35897cb9f43843676e346f`
- Package `SHA256SUMS.txt` SHA-256: `89053f1d741ac274c71ffdaf00810204b8c27dcf9fc7c9a10243f9a8bdb06908`
- External checksums: `Source/dist/phase100/rc6/SHA256SUMS.txt`

The package contains only the approved user-facing roots and files; it has no
`Source/`, precompiled Notes website, test runner, or release manifest.

### Security and remaining limits

The scoped dependency review found no known OpenSSL 3.5.10-fixed operation
reachable through the exposed SecureSQLite API. RC6 still contains OpenSSL
3.5.9; updating the provider remains recommended before production and the
linked archive was not subjected to a full symbol-level audit. SQLCipher
4.21.0 includes a rare schema-rollback cache fix absent from the packaged
4.20.0 build; this is a maintenance/integrity limitation, not a reported
security advisory, and a version change would require a separately rebuilt
and verified WASM artifact. The SQLite `.recover` finding is specific to the
command-line shell, which is not included in the package.

The initial package wrapper stopped after the successful Notes run because it
read the RC5 result path when checking the fresh RC6 result. The result was
verified directly from `rc6/edge-notes-result.json`; no second Notes run was
made. The wrapper's result path and absent-directory guard were corrected,
and the remaining smoke checks and release metadata were completed from that
same RC6 output.

No production approval, Git commit, tag, or publication was created.
