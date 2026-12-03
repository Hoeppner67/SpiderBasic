# Building and testing the source package

The project-root `Builder/`, `Demo/`, and `Documentation/` directories are the
release sources. The source archive contains the same package-root files as the
user archive, plus this `Source/` directory. release version is 1.0.0.

## Requirements

- Windows x64 and PowerShell.
- PureBasic 6.41 x64 to compile the Builder, Manager, and PureBasic probe.
- SpiderBasic 4.00 to compile the SpiderBasic examples.
- Python 3 to rebuild or verify offline HTML documentation.
- Node.js, `playwright-core`, and Microsoft Edge for optional browser tests.
- WebUI 1.0.1 and SecureSQLite 1.0.0 local project directories only for the
  Phase 7.3 integrated test. Neither project nor generated SpiderBasic exports
  are included in these archives.

Linux and macOS native compilation/testing are USER APPROVED deferrals for
version 1.0.0. PureBasic sources are provided without a native Linux/macOS
compatibility guarantee. A Git repository is not required for release.

## Compile the programs

Set compiler paths and use a new output directory outside the extracted source:

```powershell
$root = 'C:\Path\to\SpiderBasic-PWA-1.0.0-Source'
$source = Join-Path $root 'Source'
$pb = 'C:\Path\to\PureBasic\Compilers\pbcompiler.exe'
$out = Join-Path $env:TEMP ('SpiderBasic-PWA-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $out
& $pb (Join-Path $root 'Builder\PWA-Builder.pb') /XP /DPIAWARE --console --output (Join-Path $out 'PWA-Builder.exe')
& $pb (Join-Path $root 'Builder\PWA-Manager.pb') /XP /DPIAWARE --output (Join-Path $out 'PWA-Manager.exe')
```

Both PureBasic main files retain the `EnableXP` IDE option. The Manager expects
`PWA-Builder.exe` in the same directory at runtime. Canonical JavaScript
templates under `Source\Templates` are embedded in `Builder\PWA-Core.pbi`;
there is no root `Templates/` distribution directory.

## Run focused checks

```powershell
$sb = Join-Path ${env:ProgramFiles(x86)} 'SpiderBasic\Compilers\sbcompiler.exe'
& (Join-Path $source 'Tests\Phase5-Compile.ps1') -Compiler $sb -OutputDirectory (Join-Path $out 'SpiderBasic')
python (Join-Path $source 'Scripts\Build-PWA-Reference.py')
python (Join-Path $source 'Tests\Documentation-Reference.py')
& (Join-Path $source 'Tests\Documentation-Data.ps1')
python (Join-Path $source 'Tests\Embedded-Templates.py')
node (Join-Path $source 'Tests\Phase6-Worker.js')
```

The Phase 7.1 control server requires the prepared four exports and an isolated
Edge profile; pass their paths explicitly with `-TestRoot` and
`-EdgeProfilePath`. The Phase 7.2 builder requires `-PureBasicCompiler`.
The Phase 7.3 test additionally requires the external WebUI and SecureSQLite
directories. Example:

```powershell
$webUiRoot = 'C:\Path\to\WebUI-1.0.1'
$secureSqliteRoot = 'C:\Path\to\SecureSQLite-1.0.0'
& (Join-Path $source 'Tests\Phase73\Build-Phase73-Integrated.ps1') `
  -SpiderBasicCompiler $sb -PureBasicCompiler $pb `
  -WebUIRoot $webUiRoot -SecureSQLiteRoot $secureSqliteRoot
```

The Phase 7.3 build writes only to its internal test directory. Use `-Rebuild`
to move existing generated outputs into a timestamped backup before rebuilding;
stop the controlled test server first. It does not delete prior exports or
reports.

## Create and verify release candidates

Choose a new release output directory outside the project tree:

```powershell
$release = Join-Path $env:TEMP ('PWA-Release-' + [guid]::NewGuid().ToString('N'))
$buildScript = Join-Path $source 'Scripts\Build-Release.ps1'
& $buildScript -Compiler $pb -OutputDirectory $release
$packageCheck = Join-Path $source 'Tests\Release-Package.ps1'
$verifyUser = Join-Path $env:TEMP ('PWA-Verify-User-' + [guid]::NewGuid().ToString('N'))
& $packageCheck -Archive (Join-Path $release 'SpiderBasic-PWA-1.0.0.zip') `
  -Compiler $pb -SpiderBasicCompiler $sb -WorkDirectory $verifyUser
$verifySource = Join-Path $env:TEMP ('PWA-Verify-Source-' + [guid]::NewGuid().ToString('N'))
& $packageCheck -Archive (Join-Path $release 'SpiderBasic-PWA-1.0.0-Source.zip') `
  -Compiler $pb -SpiderBasicCompiler $sb -WorkDirectory $verifySource -SourcePackage
```

The output contains the user and source ZIP archives and their SHA-256 list.
The archives contain exactly
`Builder/`, `Demo/`, and `Documentation/` plus the defined root files; the
source archive adds `Source/`. The Builder is intended only for trusted local
development and export directories. Do not claim native Linux/macOS support.
