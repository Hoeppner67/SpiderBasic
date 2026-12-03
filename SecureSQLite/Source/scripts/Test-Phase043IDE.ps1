param(
    [string]$BaseUrl = 'http://127.0.0.1:19080/'
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$compiler = Join-Path ${env:ProgramFiles(x86)} 'SpiderBasic\Compilers\sbcompiler.exe'
$exampleDir = Join-Path $root 'examples\spiderbasic'
$html = Join-Path $exampleDir 'SQLite043_IDEProbe.html'
$javascript = Join-Path $exampleDir 'SQLite043_IDEProbe.js'
$base = [Uri]$BaseUrl
try {
    $bridgeUrl = [Uri]::new($base, 'phase042-assets/src/spiderbasic-bridge.js')
    $runtimeUrl = [Uri]::new($base, '/spiderbasic/libraries/javascript/platform.js')
    Invoke-WebRequest -UseBasicParsing -Uri $bridgeUrl -TimeoutSec 5 | Out-Null
    Invoke-WebRequest -UseBasicParsing -Uri $runtimeUrl -TimeoutSec 5 | Out-Null
} catch {
    throw "IDE-Webserver oder lokale Ressourcen unter $BaseUrl nicht erreichbar: $($_.Exception.Message)"
}
if ((Test-Path -LiteralPath $html) -or (Test-Path -LiteralPath $javascript)) {
    throw 'IDE-Probe-Dateien existieren bereits und werden nicht überschrieben.'
}
try {
    & $compiler (Join-Path $exampleDir 'SQLite_TestSuite.sb') `
        /OUTPUT $html /JAVASCRIPT 'SQLite043_IDEProbe.js' /LIBRARYPATH '/spiderbasic/libraries/javascript/'
    if ($LASTEXITCODE -ne 0) { throw "IDE-Probe konnte nicht kompiliert werden: $LASTEXITCODE" }
    & node (Join-Path $root 'tests\phase042-edge.mjs') $BaseUrl '--phase043-ide'
    if ($LASTEXITCODE -ne 0) { throw "IDE-Probe fehlgeschlagen: $LASTEXITCODE" }
}
finally {
    foreach ($path in @($html, $javascript)) {
        if (Test-Path -LiteralPath $path) { Remove-Item -LiteralPath $path -Force }
    }
}
