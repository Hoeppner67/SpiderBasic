# Development sources

The published product sources are in the project-root `Builder/`, `Demo/`, and
`Documentation/` directories. This tree contains the documentation inputs,
required source assets, build scripts, canonical templates, tests, and
development records. It deliberately contains no duplicate product source,
historical release package, or compiled release binary.

## Requirements

- Windows x64 and PowerShell.
- PureBasic 6.41 x64 for Builder, Manager, and module-probe compilation.
- SpiderBasic 4.00 for SpiderBasic example compilation.
- Python 3 for documentation generation and validation.
- Node.js, `playwright-core`, and Microsoft Edge for browser tests.

## Build a release

Choose a new output directory outside this project. The build script compiles
the release programs from the project-root sources and creates both archives
and their SHA-256 lists:

```powershell
$pb = 'C:\Path\to\PureBasic\Compilers\pbcompiler.exe'
$release = Join-Path $env:TEMP ('PWA-Release-' + [guid]::NewGuid().ToString('N'))
& '.\Source\Scripts\Build-Release.ps1' -Compiler $pb -OutputDirectory $release
```

See [BUILDING.md](BUILDING.md) for focused checks and independent package
verification. Historical test reports, acceptance evidence, architecture
notes, and open items are in [Reports](Reports/); the current status is in
[PROJECT_STATUS.md](PROJECT_STATUS.md).
