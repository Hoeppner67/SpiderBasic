param(
    [string]$CompilerPath = 'C:\Program Files (x86)\SpiderBasic\Compilers\sbcompiler.exe',
    [string]$RuntimePath = 'C:\Program Files (x86)\SpiderBasic\Libraries\javascript'
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$projectRoot = Split-Path -Parent $root
$releaseRoot = Join-Path $root 'dist\phase100\rc5'
$notesSource = Join-Path $projectRoot 'Demo\SecureSQLite_Notes'
$notesStage = Join-Path $releaseRoot 'notes-project'
$stagedWebsite = Join-Path $notesStage 'Website'
$packageSource = Join-Path $root 'dist\phase051\package'
$testModuleTree = Join-Path $root 'dist\phase051\test\secure-sqlite'
$testLibraries = Join-Path $root 'dist\phase051\test\flat\Libraries'
$testSite = Join-Path $releaseRoot 'notes-test'
$compatibilityHtml = Join-Path $root 'dist\phase051\test\secure-sqlite-compatibility.html'
$compatibilityJavaScript = Join-Path $root 'dist\phase051\test\secure-sqlite-compatibility.js'
$node = (Get-Command node -ErrorAction Stop).Source

if (Test-Path -LiteralPath $releaseRoot) {
    throw "Refusing to overwrite existing release workspace: $releaseRoot"
}
foreach ($required in @(
    $notesSource,
    (Join-Path $notesSource 'SecureSQLite_Notes.sb'),
    (Join-Path $PSScriptRoot 'Build-Website.ps1'),
    $CompilerPath,
    $RuntimePath
)) {
    if (-not (Test-Path -LiteralPath $required)) { throw "Required input is missing: $required" }
}

& (Join-Path $PSScriptRoot 'Build-Phase051.ps1')
if ($LASTEXITCODE -ne 0) { throw 'The Phase 1.0 package and SpiderBasic build failed.' }
foreach ($required in @($packageSource, $testModuleTree, $testLibraries)) {
    if (-not (Test-Path -LiteralPath $required)) { throw "Required build output is missing: $required" }
}
foreach ($required in @($compatibilityHtml, $compatibilityJavaScript)) {
    if (-not (Test-Path -LiteralPath $required)) { throw "The compatibility example output is missing: $required" }
}

New-Item -ItemType Directory -Path $releaseRoot -Force | Out-Null
# The compiled Notes test website is built below Source only; the Demo itself stays source-only.
& (Join-Path $PSScriptRoot 'Build-Website.ps1') -CompilerPath $CompilerPath -RuntimePath $RuntimePath -WebsitePath $stagedWebsite
if ($LASTEXITCODE -ne 0) { throw 'The staged Notes application did not compile with SpiderBasic 4.00.' }

New-Item -ItemType Directory -Path $testSite -Force | Out-Null
$website = $stagedWebsite
Get-ChildItem -LiteralPath $website | Where-Object { $_.Name -ne 'Libraries' } |
    Copy-Item -Destination $testSite -Recurse -Force
Copy-Item -LiteralPath $testModuleTree -Destination (Join-Path $testSite 'secure-sqlite') -Recurse -Force
New-Item -ItemType Directory -Path (Join-Path $testSite 'Libraries') -Force | Out-Null
Copy-Item -Path (Join-Path $testLibraries '*') -Destination (Join-Path $testSite 'Libraries') -Recurse -Force
Copy-Item -LiteralPath $compatibilityHtml -Destination $testSite -Force
Copy-Item -LiteralPath $compatibilityJavaScript -Destination $testSite -Force

Push-Location $root
$previousStage = $env:PHASE060_STAGE
$previousVersion = $env:PHASE060_VERSION
$previousWebsite = $env:PHASE060_WEBSITE
try {
    & npm.cmd test
    if ($LASTEXITCODE -ne 0) { throw "The complete Node regression suite failed: $LASTEXITCODE" }
    & $node (Join-Path $root 'tests\phase100-docs-edge.mjs') (Join-Path $packageSource 'Documentation') (Join-Path $releaseRoot 'edge-documentation-result.json')
    if ($LASTEXITCODE -ne 0) { throw "The Microsoft Edge documentation checks failed: $LASTEXITCODE" }
    $env:PHASE060_STAGE = $releaseRoot
    $env:PHASE060_VERSION = '1.0.0-rc.5'
    $env:PHASE060_WEBSITE = Join-Path $notesStage 'Website'
    & $node (Join-Path $root 'tests\phase060-notes-runner.mjs')
    if ($LASTEXITCODE -ne 0) { throw "The Microsoft Edge Notes suite failed: $LASTEXITCODE" }
    & $node (Join-Path $root 'tests\phase100-compatibility-edge.mjs') $testSite (Join-Path $releaseRoot 'compatibility-result.json')
    if ($LASTEXITCODE -ne 0) { throw "The Microsoft Edge compatibility checks failed: $LASTEXITCODE" }
} finally {
    if ($null -eq $previousStage) {
        Remove-Item Env:PHASE060_STAGE -ErrorAction SilentlyContinue
    } else {
        $env:PHASE060_STAGE = $previousStage
    }
    if ($null -eq $previousVersion) {
        Remove-Item Env:PHASE060_VERSION -ErrorAction SilentlyContinue
    } else {
        $env:PHASE060_VERSION = $previousVersion
    }
    if ($null -eq $previousWebsite) {
        Remove-Item Env:PHASE060_WEBSITE -ErrorAction SilentlyContinue
    } else {
        $env:PHASE060_WEBSITE = $previousWebsite
    }
    Pop-Location
}

if (Test-Path -LiteralPath (Join-Path $notesSource 'Website')) {
    throw 'A compiled Website directory exists inside the source-only Demo.'
}
Write-Host 'Node regression, SpiderBasic 4.00 compilation, and Microsoft Edge Notes checks passed.'
Write-Host "Release workspace: $releaseRoot"
