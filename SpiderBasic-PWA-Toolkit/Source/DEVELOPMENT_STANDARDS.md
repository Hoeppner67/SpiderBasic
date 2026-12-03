# Development standards for the SpiderBasic PWA Toolkit

These rules apply to future changes to the toolkit.

## Documentation and licensing

- The user manual is an independent product document. It contains only
  application-relevant information in neutral, factual, time-independent
  language. Development reports, plans, test evidence, internal decisions,
  and status remain under `Source/`.
- Own SpiderBasic modules and associated development tools use SpiderBasic
  Module License (SBML) 1.0, `LicenseRef-SBML-1.0`, where the rights holder
  has the required licensing rights. The authoritative text is [LICENSE](../LICENSE);
  [LICENSE-DE.md](../LICENSE-DE.md) is informative only.
- Every project-owned source file carries the common English license header.
  Module headers precede the compact command reference. Third-party notices
  and copyright statements remain unchanged.
- Each module reference documents its license, actual declarations,
  parameters, return values, events, and practical examples. German and
  English versions must remain substantively aligned.
- The WebUI Documentation 1.0.1 reference remains unmodified outside the
  active project tree. Only required source assets are retained under
  `Source/Documentation-Sources/Reference-Assets/`; builds and tests must not
  depend on the full reference tree.
- Offline documentation uses local assets, relative links, working language
  switching, search, syntax highlighting, copy controls, responsive
  navigation, light/dark themes, and checked command navigation.
- Public SpiderBasic interfaces are distinct from internal PureBasic
  development interfaces. Documentation sources and generators are versioned;
  generated pages are checked for API accuracy, link integrity, language
  parity, search coverage, reproducibility, and browser behavior.

## Code and validation

- PureBasic programs target PureBasic 6.41 x64 and are compiled with `/XP`;
  retain other required options such as `/DPIAWARE`. IDE entry files contain
  `EnableXP`.
- Use `.pb`/`.pbi` for PureBasic and `.sb`/`.sbi` for SpiderBasic. Preserve
  UTF-8 BOMs in these source files; do not re-encode JSON or JavaScript without
  a technical reason.
- Public declarations, command references, constants, and events must agree.
  Mark internal and public procedure areas consistently and comment
  non-obvious behavior in concise English.
- Compile complete examples and run the focused regression tests with the
  supported compiler versions. Record unavailable checks as open rather than
  implying they passed.

## Project and release layout

- `Builder/` at the project root is the sole authoritative location for
  `PWA-Builder.pb`, `PWA-Manager.pb`, and `PWA-Core.pbi`. The Manager UI stays
  integrated in `PWA-Manager.pb`.
- Root `Documentation/` is the published user manual; root `Demo/` contains
  published examples. Do not retain duplicate product sources or user manuals
  under `Source/`.
- `Source/` contains documentation inputs, the required WebUI source assets,
  build scripts, canonical templates, tests, `BUILDING.md`, development
  standards, project status, and reports. Do not place compiled release
  binaries, ZIPs, checksums, historical releases, or a full WebUI reference
  copy in this tree.
- Keep phase reports, acceptance evidence, architecture notes, and open
  technical findings under `Source/Reports/`. Keep `PROJECT_STATUS.md` and
  `DEVELOPMENT_STANDARDS.md` at the `Source/` root.
- Release packages use explicit allow-lists from the project-root release
  layout. The regular package excludes `Source/` and all development material;
  the source package adds the cleaned `Source/` tree. Both packages contain
  identical user documentation.
- Release output and temporary build/test files are created outside the
  project tree. The release script rejects an output path inside the project,
  stages in the system temporary directory, and removes successful staging.
  Generated Python caches, PWA staging/backups, and compiler output are ignored.
- Preserve the current release version unless a version change is explicitly requested.
