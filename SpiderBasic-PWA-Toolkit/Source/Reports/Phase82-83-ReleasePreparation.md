# Phase 8.2/8.3 – Licensing and release candidates

Toolkit version: **0.7.0**  
Status: **PARTIAL – publication is not approved**

This internal report records the rights review, approved scope decisions,
project cleanup, and validation of replacement release candidates. It is not
legal advice or publication approval.

The original Phase 8.2/8.3 assessment is supplemented and superseded on the
two license findings by the targeted Phase 8.3.1 results below.

## User-approved decisions

- WebUI and SecureSQLite remain separate projects. Their module files and
  generated test exports are excluded from both packages.
- Native Linux and macOS checks are deferred for version 1.0.0. PureBasic
  sources are supplied without a native compatibility guarantee.
- Git setup is not a publication prerequisite.
- Missing historical 0.7.0 candidates are replaced by newly built candidates;
  the old candidate path was not searched again.
- Version 0.7.0 and previous risk decisions remain unchanged.

## Redistribution review

### PureBasic executables

The Builder and Manager were compiled with PureBasic 6.41 x64. Their PE imports
are Windows system DLLs; neither a PureBasic runtime DLL nor a separate
third-party DLL is bundled. The binaries use PureBasic PNG encoder/decoder and
SHA-2 fingerprint plugins. The applicable libpng/zlib notices are included.
The installed compiler does not identify the exact embedded libpng/zlib
versions.

The initial review could not identify the SHA-2 origin from the online
PureBasic documentation alone. The targeted Phase 8.3.1 archive/source review
below traces the linked code to RHash-derived routines and identifies the
applicable 0BSD permission. The exact upstream revision remains unpinned.

### WebUI-derived documentation

The packages include generated documentation based on WebUI 1.0.1,
`Documentation/assets/style.css`, adapted `documentation.js`, the WFUL
license text, and the Source package's two WebUI-based command templates.
SBML is not applied to these materials. Their provenance, WFUL grant scope,
and package contents are analyzed in the targeted Phase 8.3.1 section below.

SpiderBasic compiler/runtime files, WebUI and SecureSQLite modules, and
generated WebUI/SecureSQLite test exports are not included. The modules remain
separate projects; no rights are inferred for them.

## Package and project changes

- The release builder now uses the required `Demo/` directory, copies a
  bounded Source tree, excludes generated exports and local test state, and
  emits an external candidate-status notice.
- The independent package verifier checks exact package layout, required
  files, checksums, forbidden generated/runtime payloads, personal absolute
  paths, SBML headers, UTF-8 BOMs, binary versions, and required notice/status
  text.
- Added the missing SBML header and restored UTF-8 BOM encoding in the
  internal `SaveGuardProbe.pb` source after the independent verifier exposed
  the omissions.
- Removed six verified generated test artifacts from the project root:
  `--build`, `--diagnose`, `--help`, `--validate`, `--version`, and
  `spiderbasic.html`. They were untracked test residue, had no source
  references, and the HTML contained a stale temporary export path.
- No product feature, public interface, toolkit version, browser profile,
  system configuration, or retained test application/export was changed.
- No Git repository setup, commit, or tag was performed.

## Validation evidence

The release scripts built both archives and their independent checks passed
against validation candidates from the current source:

| Check | Result |
|---|---|
| PureBasic 6.41 x64 release build | PASS |
| Archive structure, exclusions, personal-path scan, and SHA-256 lists | PASS |
| Shipped and independently rebuilt Builder version | PASS, 0.7.0 |
| Independent Builder and Manager compilation | PASS |
| PureBasic module example and SaveGuard probe | PASS |
| SpiderBasic examples in the Source package | PASS |
| Generated user documentation package checks | PASS |

Replacement candidates were built and independently checked against the
earlier Phase 8.2/8.3 source snapshot; their external `SHA256SUMS.txt` records
their hashes. They do not include the Phase 8.3.1 report/notice updates and
must be rebuilt and reverified before any future distribution to include the
current license notices and status. Browser
execution, PWA installation,
native Linux/macOS checks, real Origin quota exhaustion, and the approved
integrated unknown-commit deferral were not repeated as part of this package
task. They are not represented as passing evidence here.

## Phase 8.3.1 – Targeted license clarification

### License finding 1 – PureBasic SHA-2

- **Component:** PureBasic's `PB_UseSHA2Fingerprint` compiler plugin, supplied
  in the standard `PureLibraries\CipherSHA2` archive. It is selected by
  `UseSHA2Fingerprint()` and linked into Builder/Manager; no plugin archive,
  object file, or separate third-party DLL is included in the packages.
- **Provenance evidence:** The installed 26,326-byte archive has SHA-256
  `134B8C0510F7C293AEE773DD74D51AAAFF6B80A8431DE66B94459E4043DCF4B6`.
  Archive metadata records `sha256.obj`, `sha512.obj`, `byte_order.obj`, and
  `CipherSHA2.obj` under PureBasic's `v6.40\build\x64\ciphersha2\Sources`;
  symbols include `rhash_ctz` and `rhash_swap_copy_str_to_u32`. These source
  paths/symbols and SHA-2 implementation match RHash sources by Aleksey
  Kravchenko. Exact upstream revision is not recorded.
- **License and distribution:** RHash v1.4.3 and current upstream source use
  BSD Zero Clause License (0BSD); upstream history dates the change to 2019.
  0BSD expressly permits use, copying, modification and distribution with or
  without fee; it requires no attribution. PureBasic's official terms govern
  its compiler-provided wrapper and permit independent compiled applications;
  the compiler libraries themselves are not redistributed. The official
  PureBasic application-license page separately identifies an SHA-256
  implementation in the LZMA SDK as Wei Dai (Crypto++). That entry does not
  identify this plugin: installed `CipherSHA2` metadata/symbols match RHash,
  and no LZMA API use was found in Builder/Manager sources.
- **Required notices:** None under 0BSD. A voluntary attribution and license
  reference were added to `THIRD-PARTY-NOTICES.md`.
- **Remaining uncertainty:** The exact RHash commit/version incorporated
  into the vendor object file is unavailable. It does not change the
  applicable 0BSD binary permission on the evidence reviewed; no vendor
  confirmation is claimed.
- **Alternative:** None recommended. Replacing the implementation would
  change a stable hash primitive and is unnecessary on this evidence.
- **Status: PASS** for redistribution rights of the compiled program;
  this does not authorize redistribution of the PureBasic compiler plugin
  archive separately.

### License finding 2 – WebUI documentation resources

| Classification / resource | Provenance / rights evidence |
|---|---|
| Unmodified WebUI file: `style.css` (Source reference and `Documentation/assets/style.css`) | 15,792 bytes, SHA-256 `876175FFE3CA0D5019D21AE8BBE999D59034165FF87707AFAE5769715F28BA2E`; byte-identical to `Module\WebUI\Documentation\assets\style.css`. Uses system fonts; no remote assets. |
| Unmodified WebUI file: `documentation.js` (Source reference) | 6,037 bytes, SHA-256 `7FFEF731A27AA9FDE6D19B31D6E0B8719DD960FE6D5B1CCAB34B510D24A7B3BA`; matches the file in the separate WebUI project's `Documentation/assets/`. |
| Toolkit adaptation: `Documentation/assets/documentation.js` | 6,594 bytes, SHA-256 `A9A93DBC6402C781A2B232DDC588E82904A98F7FC2625BBD5644600A98A29F5F`; header identifies WebUI 1.0.1 and WFUL. Provides local navigation, theme, search, copy and safe syntax rendering; no Prism/highlight.js dependency. |
| WebUI-based source templates: bilingual `WebUI-Command-Template.de.html` and `.en.html` | Retained under `Source\Documentation-Sources\Reference-Assets\`; sizes 5,911 / 5,698 bytes. SHA-256 values `1E739D0165CFE7F38F3ED353BF83D319F8989B4D0F88157EC67EDD21F94F2AC3` / `F83ABEA71F286F9D076C8A7178F85712AD5C816EB2D7799637DF04489ADF0E16`. Toolkit-specific page content is generated from toolkit-owned data. |
| Toolkit-generated: `Documentation/assets/search-index.js` | 145,316 bytes, SHA-256 `F3CDE553FF57E5E43DB6A66C2C142B16CBAB0E57A446CDECFFD19D608449ABD7`; generated from toolkit-owned bilingual reference data by `Build-PWA-Reference.py`. |
| Toolkit-authored pages and generator | 239 generated HTML pages; toolkit-specific text and API content assembled using the WebUI page structure/assets. |

No unknown-origin resource was identified in the toolkit documentation
allowlist. No font, image, or icon files are present in the toolkit
documentation tree.
Theme/menu symbols are text characters. The separate WebUI project's
THIRD_PARTY_NOTICES lists Tabler SVGs used in its demo and Acorn used for
development; neither is included in these Toolkit documentation resources or
packages. No embedded external search or syntax-highlighting library was
identified.

WFUL 1.0 is authored in the separate WebUI project and included in the
packages. It permits commercial and non-commercial use and distribution of
project-owned WebUI materials within applications, subject to retaining the
license and applicable copyright/attribution information and honoring
separate third-party terms. The package inputs retain the WFUL copy and notice;
the documentation adaptation identifies its source and changes. The inventory
found no separately licensed third-party documentation resource. Under the
user's supplied licensing terms and clarification, no additional
project-specific rights confirmation is required.

- **Required notices:** Retain WFUL 1.0 and applicable copyright/attribution
  and change information. SBML does not replace WFUL.
- **Replacement:** Not recommended while user-owned resources are available
  under WFUL; no change to the standalone WebUI project or resource files is
  proposed.
- **Status: PASS** for the inventoried WebUI-owned documentation resources,
  subject to continued compliance with WFUL and any applicable third-party
  terms.

### Overall assessment

- SHA-2 redistribution blocker: resolved for compiled applications.
- WebUI documentation rights: PASS for the inventoried resources under WFUL
  1.0, with its license and required notices retained.
- No production functions, public interfaces, or documentation design were
  changed. Only third-party notices and internal status documentation were
  updated.
- The external candidates were neither modified nor rebuilt. The updated
  notice is not reflected in those archives; rebuild and reverify them before
  any future release consideration. Their external
  `CANDIDATE-STATUS.txt` also reflects the earlier Phase 8.2 blocker list and
  needs refresh in a later approved package build.
- **Phase 8.4 is not authorized or started.** No public release is approved.

## Other release conditions (not license blockers)

1. Keep the actual Origin quota test **NOT TESTED**, its version-1.0.0
   deferral **USER APPROVED**, and the integrated unknown-commit test
   **BLOCKED / NOT TESTED** under its approved deferral.
2. Keep SB-001 **OPEN – RISK ACCEPTED WITH RESTRICTIONS**, limited to trusted
   local development directories. No new security review was performed.
3. Linux and macOS remain **NOT TESTED** under the user's approved deferral.

No concrete license blocker remains for the inventoried version 0.7.0
programs and documentation under the supplied terms. The external candidate
archives still contain earlier `NOT FOR PUBLIC REDISTRIBUTION` status text
and were not rebuilt in this task. This licensing conclusion does not
authorize a public release or start Phase 8.4.

## Phase 8.4 addendum – Version 1.0.0 packages

The package-currency and stale-status statements above describe the earlier
0.7.0 candidates and are retained as historical evidence. Under the user's
separate Phase 8.4 authorization, new 1.0.0 user and Source ZIPs were created
in the local Phase 8.4 release directory and independently verified after the
final license notices and reports were included. The final Source package
contains this report and the updated `THIRD-PARTY-NOTICES.md`.

The PureBasic SHA-2 and inventoried WebUI documentation findings remain PASS
under the supplied terms and applicable WFUL notice. No concrete license
blocker was identified for the final package contents. WebUI/SecureSQLite
modules and generated integration-test exports remain excluded. This does
not close SB-001, convert the approved test deferrals into PASS results, or
constitute an internet-publication event.
