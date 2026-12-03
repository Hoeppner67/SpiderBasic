# SecureSQLite development

This directory contains development-only sources and tooling. Run development
commands from `Source` unless a command explicitly takes a project-root path.
The user ZIP is built from an explicit allowlist and does not include `Source`.

## Requirements

- Node.js 20 or newer.
- SpiderBasic 4.00 for module and example compilation.
- Microsoft Edge for the browser checks.
- Python 3 for documentation generation and validation.
- PowerShell on Windows.

## Setup and validation

```powershell
Set-Location Source
npm ci
npm test
.\scripts\Build-Phase051.ps1
.\scripts\Build-Phase100.ps1
.\scripts\Package-Phase100.ps1
```

`Build-Phase051.ps1` compiles the integration application and four public
examples, generates and validates the HTML documentation, and refreshes the
project-root `Libraries` directory from the production runtime closure.
`Build-Phase100.ps1` runs the release-candidate validation, including the
reference application. `Package-Phase100.ps1` writes the RC4 ZIP, manifest,
and checksums under `Source\dist\phase100\rc4`. The compiled Notes test website
is built only below `Source` (`scripts\Build-Website.ps1`, default output
`Source\dist\notes\Website`; serve it with `scripts\Start-Server.ps1`); the Demo
itself is source-only.

Generate or validate the offline documentation separately:

```powershell
python .\Documentation\build_docs.py
python .\scripts\Test-Phase100Documentation.py
```

For a manual local browser test, start the local server with
`.\Start-BrowserTest.ps1 -StartPage 'examples/browser/Phase0452_IndexedDBStorageTest.html'`
and load `Source\examples\browser\Phase0452_IndexedDBStorageTest.html` in
Microsoft Edge. The server binds only to `127.0.0.1`; test pages and build
outputs reside under `Source`.

## Development areas

- `src/`, `examples/`, `vendor/` — runtime implementation, development
  examples, and pinned source dependency.
- `tests/`, `benchmarks/`, `custom-build/` — automated checks, measurements,
  and reproducible native/WASM build inputs.
- `scripts/`, `package.json`, `package-lock.json`, `node_modules/` — build,
  test, and development tooling.
- `docs/` — internal architecture, phase, test, and security reports.
- `dist/` — generated build and release workspaces; never copy this directory
  into the user archive.
- `dist/phase100/rc4/` — current checked release candidate and evidence
  (`rc2/` and `rc3/` are previous candidates).

See [PROJECT_STRUCTURE.md](PROJECT_STRUCTURE.md) for the final file
classification and the archive allowlist.

See [CLEANUP.md](CLEANUP.md) for the archive cleanup and rebuild instructions.
