$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$compiler = 'C:\Program Files (x86)\SpiderBasic\Compilers\sbcompiler.exe'
$runtime = 'C:\Program Files (x86)\SpiderBasic\Libraries\javascript'
$dist = Join-Path $root 'dist\phase042'
if (-not (Test-Path -LiteralPath $compiler -PathType Leaf)) { throw "Compiler fehlt: $compiler" }
if (-not (Test-Path -LiteralPath $runtime -PathType Container)) { throw "Laufzeit fehlt: $runtime" }
New-Item -ItemType Directory -Force -Path $dist | Out-Null

$applications = @(
  @{ Name = 'JavaScriptBridge_Test'; Script = 'phase042-bridge-test.js' },
  @{ Name = 'SQLite_MinimalTest'; Script = 'src/spiderbasic-bridge.js' },
  @{ Name = 'SQLite_NativeReference'; Script = $null },
  @{ Name = 'SQLite_TestSuite'; Script = 'src/spiderbasic-bridge.js' },
  @{ Name = 'SQLite_CompatibilityTest'; Script = 'src/spiderbasic-bridge.js' },
  @{ Name = 'SQLite_DataTypesTest'; Script = 'src/spiderbasic-bridge.js' },
  @{ Name = 'SQLite_TransactionTest'; Script = 'src/spiderbasic-bridge.js' },
  @{ Name = 'SQLite_ErrorTest'; Script = 'src/spiderbasic-bridge.js' },
  @{ Name = 'SQLite_SQLTest'; Script = 'src/spiderbasic-bridge.js' },
  @{ Name = 'SQLite_Benchmark'; Script = 'src/spiderbasic-bridge.js' },
  @{ Name = 'SQLite_NativeExportTest'; Script = $null }
)
foreach ($application in $applications) {
    $name = $application.Name
    $html = Join-Path $dist "$name.html"
    & $compiler (Join-Path $root "examples\spiderbasic\$name.sb") `
      /OUTPUT $html /JAVASCRIPT "$name.js" /LIBRARYPATH 'libraries/javascript/'
    if ($LASTEXITCODE -ne 0) { throw "$name konnte nicht kompiliert werden: $LASTEXITCODE" }
    $content = [IO.File]::ReadAllText($html)
    $marker = "<script type=`"text/javascript`" src=`"$name.js?"
    if (-not $content.Contains($marker)) { throw "Einfügepunkt in $name.html fehlt." }
    if ($application.Script) {
        $script = $application.Script
        $content = $content.Replace($marker, "<script type=`"text/javascript`" src=`"$script`"></script>`r`n$marker")
    }
    [IO.File]::WriteAllText($html, $content, [Text.UTF8Encoding]::new($false))
}
New-Item -ItemType Directory -Force -Path (Join-Path $dist 'libraries') | Out-Null
Copy-Item -LiteralPath $runtime -Destination (Join-Path $dist 'libraries') -Recurse -Force
Copy-Item -LiteralPath (Join-Path $root 'examples\spiderbasic\phase042-bridge-test.js') -Destination $dist -Force
New-Item -ItemType Directory -Force -Path (Join-Path $dist 'src') | Out-Null
Copy-Item -LiteralPath (Join-Path $root 'src\spiderbasic-bridge.js'),(Join-Path $root 'src\sqlcipher-adapter.mjs') -Destination (Join-Path $dist 'src') -Force
$vendor = Join-Path $dist 'vendor\sqlcipher-wasm'
New-Item -ItemType Directory -Force -Path (Join-Path $vendor 'lib'),(Join-Path $vendor 'dist') | Out-Null
Copy-Item -LiteralPath (Join-Path $root 'vendor\sqlcipher-wasm\lib\sqlite-api.mjs') -Destination (Join-Path $vendor 'lib') -Force
Copy-Item -LiteralPath (Join-Path $root 'vendor\sqlcipher-wasm\dist\sqlcipher.mjs') -Destination (Join-Path $vendor 'dist') -Force

$ideAssets = Join-Path $root 'examples\spiderbasic\phase042-assets'
New-Item -ItemType Directory -Force -Path (Join-Path $ideAssets 'src'),(Join-Path $ideAssets 'vendor\sqlcipher-wasm\lib'),(Join-Path $ideAssets 'vendor\sqlcipher-wasm\dist') | Out-Null
function Write-IDEImportCopy($source, $destination, $oldImport, $newImport) {
    $content = [IO.File]::ReadAllText($source)
    if ($content.IndexOf($oldImport, [StringComparison]::Ordinal) -lt 0 -or
        $content.IndexOf($oldImport, [StringComparison]::Ordinal) -ne $content.LastIndexOf($oldImport, [StringComparison]::Ordinal)) {
        throw "Erwarteter Import in $source fehlt oder ist nicht eindeutig: $oldImport"
    }
    [IO.File]::WriteAllText($destination, $content.Replace($oldImport, $newImport), [Text.UTF8Encoding]::new($false))
}
Write-IDEImportCopy (Join-Path $dist 'src\spiderbasic-bridge.js') (Join-Path $ideAssets 'src\spiderbasic-bridge.js') 'sqlcipher-adapter.mjs' 'sqlcipher-adapter.js'
Write-IDEImportCopy (Join-Path $dist 'src\sqlcipher-adapter.mjs') (Join-Path $ideAssets 'src\sqlcipher-adapter.js') '../vendor/sqlcipher-wasm/lib/sqlite-api.mjs' '../vendor/sqlcipher-wasm/lib/sqlite-api.js'
Write-IDEImportCopy (Join-Path $vendor 'lib\sqlite-api.mjs') (Join-Path $ideAssets 'vendor\sqlcipher-wasm\lib\sqlite-api.js') '../dist/sqlcipher.mjs' '../dist/sqlcipher.js'
Copy-Item -LiteralPath (Join-Path $vendor 'dist\sqlcipher.mjs') -Destination (Join-Path $ideAssets 'vendor\sqlcipher-wasm\dist\sqlcipher.js') -Force
Copy-Item -LiteralPath (Join-Path $root 'examples\spiderbasic\phase042-bridge-test.js') -Destination $ideAssets -Force
& $compiler (Join-Path $root 'examples\spiderbasic\JavaScriptBridge_Test.sb') `
  /OUTPUT (Join-Path $ideAssets 'JavaScriptBridge_Test.html') /JAVASCRIPT 'JavaScriptBridge_Test.js' /LIBRARYPATH '/spiderbasic/libraries/javascript/'
if ($LASTEXITCODE -ne 0) { throw "IDE-Bridge-Test konnte nicht kompiliert werden: $LASTEXITCODE" }
Write-Host "Phase-0.4.2-Build: $dist"
