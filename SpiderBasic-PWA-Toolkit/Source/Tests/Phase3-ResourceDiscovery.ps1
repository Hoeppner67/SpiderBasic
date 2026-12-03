# Phase3-ResourceDiscovery.ps1
# Copyright (c) 2026 Thorsten Hoeppner
# SpiderBasic Module License (SBML) 1.0
# SPDX-License-Identifier: LicenseRef-SBML-1.0
# Commercial and non-commercial use permitted; standalone resale prohibited.
# See LICENSE for full terms. Contact: Thorsten.Hoeppner@mailbox.org

param(
    [Parameter(Mandatory = $true)][string]$BridgeExportDirectory,
    [Parameter(Mandatory = $true)][string]$SQLiteExportDirectory,
    [Parameter(Mandatory = $true)][string]$WorkDirectory,
    [Parameter(Mandatory = $true)][string]$Builder
)

$ErrorActionPreference = 'Stop'
foreach ($export in $BridgeExportDirectory, $SQLiteExportDirectory) {
    if (-not (Test-Path -LiteralPath (Join-Path $export 'index.html')) -or
        -not (Test-Path -LiteralPath (Join-Path $export 'app.js')) -or
        -not (Test-Path -LiteralPath (Join-Path $export 'spiderbasic') -PathType Container)) {
        throw "Export muss index.html, app.js und spiderbasic enthalten: $export"
    }
    foreach ($generated in 'manifest.webmanifest', 'pwa-register.js', 'sw.js') {
        if (Test-Path -LiteralPath (Join-Path $export $generated)) {
            throw "Test verlangt einen unveraenderten SpiderBasic-Export ohne ${generated}: $export"
        }
    }
}
if (Test-Path -LiteralPath $WorkDirectory) {
    throw 'WorkDirectory muss ein noch nicht vorhandener Testordner sein.'
}

$Builder = (Resolve-Path -LiteralPath $Builder).Path
$BridgeExportDirectory = (Resolve-Path -LiteralPath $BridgeExportDirectory).Path
$SQLiteExportDirectory = (Resolve-Path -LiteralPath $SQLiteExportDirectory).Path
New-Item -ItemType Directory -Path $WorkDirectory | Out-Null
$WorkDirectory = (Resolve-Path -LiteralPath $WorkDirectory).Path
$exports = Join-Path $WorkDirectory 'Exports'
$bridge = Join-Path $exports 'Bridge App Grüße'
$sqlite = Join-Path $exports 'SQLite App'
$bridgeProject = Join-Path $WorkDirectory 'Bridge Project'
$sqliteProject = Join-Path $WorkDirectory 'SQLite Project'
$reports = Join-Path $WorkDirectory 'Reports'
New-Item -ItemType Directory -Path $exports, $bridgeProject, $sqliteProject, $reports | Out-Null
Copy-Item -LiteralPath $BridgeExportDirectory -Destination $bridge -Recurse
Copy-Item -LiteralPath $SQLiteExportDirectory -Destination $sqlite -Recurse

function Assert([bool]$Condition, [string]$Message) {
    if (-not $Condition) {
        throw $Message
    }
}

function New-Icons([string]$Directory) {
    Add-Type -AssemblyName System.Drawing
    $icons = Join-Path $Directory 'icons'
    New-Item -ItemType Directory -Path $icons -Force | Out-Null
    foreach ($size in 192, 512) {
        $iconPath = Join-Path $icons "phase3-test-icon-$size.png"
        Assert (-not (Test-Path -LiteralPath $iconPath)) "Test-Icon existiert bereits: $iconPath"
        $image = [System.Drawing.Bitmap]::new($size, $size)
        try {
            $image.Save($iconPath, [System.Drawing.Imaging.ImageFormat]::Png)
        } finally {
            $image.Dispose()
        }
    }
}

function Write-Config([string]$Path, $Value) {
    $json = $Value | ConvertTo-Json -Depth 10
    [System.IO.File]::WriteAllText($Path, $json, [System.Text.UTF8Encoding]::new($false))
}

function Invoke-Builder([int]$Expected, [string[]]$Arguments) {
    $previous = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    try {
        $output = & $Builder @Arguments 2>&1
        $code = $LASTEXITCODE
    } finally {
        $ErrorActionPreference = $previous
    }
    if ($code -ne $Expected) {
        $output | ForEach-Object { Write-Host $_ }
        throw "Exit-Code $code statt $Expected bei $($Arguments -join ' ')"
    }
}

$bridgeScript = Join-Path $PSScriptRoot 'Fixtures\Phase00\bridge.js'
Copy-Item -LiteralPath $bridgeScript -Destination $bridge
$bridgeHtmlPath = Join-Path $bridge 'index.html'
$bridgeHtml = [System.IO.File]::ReadAllText($bridgeHtmlPath)
if ($bridgeHtml -notmatch '(?i)<script[^>]+src=["'']bridge\.js["'']') {
    $head = [regex]::Match($bridgeHtml, '(?i)<head[^>]*>')
    Assert $head.Success 'SpiderBasic-HTML ohne <head> kann nicht vorbereitet werden.'
    $bridgeHtml = $bridgeHtml.Insert($head.Index + $head.Length, '<script src="bridge.js"></script>')
    [System.IO.File]::WriteAllText($bridgeHtmlPath, $bridgeHtml, [System.Text.UTF8Encoding]::new($false))
}

$urlAssetDirectory = Join-Path $bridge 'Assets'
New-Item -ItemType Directory -Path $urlAssetDirectory -Force | Out-Null
[System.IO.File]::WriteAllText((Join-Path $urlAssetDirectory 'Grüße + script.js'), 'window.phase61Encoded = true;', [System.Text.UTF8Encoding]::new($false))
[System.IO.File]::WriteAllText((Join-Path $urlAssetDirectory 'probe.js'), 'window.phase61Separator = true;', [System.Text.UTF8Encoding]::new($false))
[System.IO.File]::WriteAllText((Join-Path $bridge 'A+B.js'), 'window.phase61Plus = true;', [System.Text.UTF8Encoding]::new($false))
[System.IO.File]::WriteAllText((Join-Path $bridge 'A B.js'), 'window.phase61Space = true;', [System.Text.UTF8Encoding]::new($false))
$bridgeHtml = [System.IO.File]::ReadAllText($bridgeHtmlPath)
$head = [regex]::Match($bridgeHtml, '(?i)<head[^>]*>')
Assert $head.Success 'SpiderBasic-HTML ohne <head> kann nicht fuer URL-Tests erweitert werden.'
$urlReferences = @'
<script src="app.js?phase61=one#ignored"></script>
<script src="app.js?phase61=two"></script>
<script src="app.js?phase61=one#ignored"></script>
<script src="A+B.js?phase61=plus"></script>
<script src="Assets/Gr%C3%BC%C3%9Fe%20%2B%20script.js?phase61=encoded#client"></script>
<script src="../outside.js?phase61=traversal"></script>
<script src="%2e%2e/outside.js?phase61=encoded-traversal"></script>
<script src="Assets%2Fprobe.js?phase61=encoded-separator"></script>
'@
$bridgeHtml = $bridgeHtml.Insert($head.Index + $head.Length, "`n$urlReferences`n")
[System.IO.File]::WriteAllText($bridgeHtmlPath, $bridgeHtml, [System.Text.UTF8Encoding]::new($false))

foreach ($directory in $bridge, $sqlite) {
    New-Icons $directory
}
$publicDirectory = Join-Path $bridge 'runtime\public'
New-Item -ItemType Directory -Path $publicDirectory -Force | Out-Null
[System.IO.File]::WriteAllText((Join-Path $publicDirectory 'probe.json'), '{"value":"public"}', [System.Text.UTF8Encoding]::new($false))
[System.IO.File]::WriteAllText((Join-Path $publicDirectory 'excluded.json'), '{}', [System.Text.UTF8Encoding]::new($false))

$bridgeValues = @{
    schemaVersion = 1
    app = @{ name = 'Phase 3 Bridge Grüße'; shortName = 'Bridge'; description = 'Discovery regression'; themeColor = '#407e01'; backgroundColor = '#ffffff' }
    build = @{ outputDirectory = '..\Exports\Bridge App Grüße'; htmlFile = 'index.html' }
    icons = @{ icon192 = 'icons\phase3-test-icon-192.png'; icon512 = 'icons\phase3-test-icon-512.png' }
    resources = @('bridge.js', 'runtime\public\excluded.json')
    exclude = @('runtime\public\excluded.json')
    resourceDiscovery = @{ enabled = $true; staticAnalysis = $true; directories = @('spiderbasic'); navigationFallback = $true }
    runtimeCache = @{ enabled = $true; maxEntries = 1; maxBytes = 65536; allowlist = @('runtime\public\') }
}
$sqliteValues = @{
    schemaVersion = 1
    app = @{ name = 'Phase 3 SQLite'; shortName = 'SQLite'; description = 'SQLite discovery regression'; themeColor = '#234567'; backgroundColor = '#ffffff' }
    build = @{ outputDirectory = '..\Exports\SQLite App'; htmlFile = 'index.html' }
    icons = @{ icon192 = 'icons\phase3-test-icon-192.png'; icon512 = 'icons\phase3-test-icon-512.png' }
    resources = @()
    resourceDiscovery = @{ enabled = $true; staticAnalysis = $true; directories = @('spiderbasic'); navigationFallback = $true }
    runtimeCache = @{ enabled = $false; maxEntries = 20; maxBytes = 16777216; allowlist = @() }
}
$bridgeConfig = Join-Path $bridgeProject 'pwa.config.json'
$sqliteConfig = Join-Path $sqliteProject 'pwa.config.json'
Write-Config $bridgeConfig $bridgeValues
Write-Config $sqliteConfig $sqliteValues

$bridgeReport = Join-Path $reports 'bridge.json'
$sqliteReport = Join-Path $reports 'sqlite.json'
Invoke-Builder 0 @('--diagnose', $bridgeConfig, '--report', $bridgeReport)
Invoke-Builder 0 @('--diagnose', $sqliteConfig, '--report', $sqliteReport)
$bridgeDiagnostics = Get-Content -LiteralPath $bridgeReport -Raw | ConvertFrom-Json
$sqliteDiagnostics = Get-Content -LiteralPath $sqliteReport -Raw | ConvertFrom-Json
Assert ($bridgeDiagnostics.missingResources.Count -eq 0) 'Bridge-Diagnose meldet fehlende HTML-Ressourcen.'
Assert ($sqliteDiagnostics.missingResources.Count -eq 0) 'SQLite-Diagnose meldet fehlende HTML-Ressourcen.'
Assert ($bridgeDiagnostics.resources.path -contains 'app.js') 'app.js wurde nicht automatisch aus HTML erkannt.'
Assert ($sqliteDiagnostics.resources.path -contains 'spiderbasic/sql.min.js') 'SQLite-Ressource sql.min.js wurde nicht rekursiv erfasst.'
$bridgeApp = $bridgeDiagnostics.resources | Where-Object path -eq 'app.js'
$appRequests = @($bridgeApp.requestUrls)
Assert ($appRequests -contains './app.js?phase61=one') 'Query-Referenz app.js?phase61=one fehlt im Diagnosebericht.'
Assert ($appRequests -contains './app.js?phase61=two') 'Query-Referenz app.js?phase61=two fehlt im Diagnosebericht.'
Assert (@($appRequests | Where-Object { $_ -eq './app.js?phase61=one' }).Count -eq 1) 'Doppelte URL-Referenz wurde nicht zusammengefasst.'
Assert (@($appRequests | Where-Object { $_ -match '^\.\/app\.js\?t=\d+$' }).Count -eq 1) 'SpiderBasic-Zeitstempel-URL app.js?t=... fehlt.'
Assert ($bridgeDiagnostics.resources.path -contains 'Assets/Grüße + script.js') 'UTF-8- und percent-kodierte Unicode-Ressource fehlt.'
Assert ($bridgeDiagnostics.resources.path -contains 'A+B.js') 'Ein Pluszeichen im URL-Pfad wurde nicht als Plus erhalten.'
Assert ($bridgeDiagnostics.resources.path -notcontains 'A B.js') 'Ein Pluszeichen im URL-Pfad wurde faelschlich als Leerzeichen interpretiert.'
Assert ($bridgeDiagnostics.resources.path -notcontains 'outside.js') 'Ein Pfad ausserhalb des Export-Scope wurde aufgenommen.'
Assert ($bridgeDiagnostics.resources.path -notcontains 'Assets/probe.js') 'Ein percent-kodierter Pfadtrenner wurde akzeptiert.'
Assert (@($bridgeDiagnostics.warnings | Where-Object { $_ -like '*kodierten Pfadtrenner*' }).Count -gt 0) 'Der abgelehnte kodierte Pfadtrenner wurde nicht diagnostiziert.'
$unicodeResource = $bridgeDiagnostics.resources | Where-Object path -eq 'Assets/Grüße + script.js'
Assert (@($unicodeResource.requestUrls) -contains './Assets/Gr%C3%BC%C3%9Fe%20%2B%20script.js?phase61=encoded') 'Kodierter Unicode-Pfad oder Query-Identitaet fehlt.'
$plusResource = $bridgeDiagnostics.resources | Where-Object path -eq 'A+B.js'
Assert (@($plusResource.requestUrls) -contains './A+B.js?phase61=plus') 'Plus-Pfadreferenz wurde nicht als exakte Request-URL erhalten.'

$bridgeHtmlHash = (Get-FileHash -LiteralPath $bridgeHtmlPath -Algorithm SHA256).Hash
Invoke-Builder 0 @('--build', $bridgeConfig, '--dry-run')
Assert ((Get-FileHash -LiteralPath $bridgeHtmlPath -Algorithm SHA256).Hash -eq $bridgeHtmlHash) 'Dry-Run hat HTML veraendert.'
Assert (-not (Test-Path -LiteralPath (Join-Path $bridge 'manifest.webmanifest'))) 'Dry-Run hat Ausgabedateien erstellt.'
Invoke-Builder 0 @('--build', $bridgeConfig)
Invoke-Builder 0 @('--build', $sqliteConfig)

foreach ($item in @(@($bridge, $bridgeValues.app.name, './bridge.js'), @($sqlite, $sqliteValues.app.name, './spiderbasic/sql.min.js'))) {
    $directory = $item[0]
    $manifest = Get-Content -LiteralPath (Join-Path $directory 'manifest.webmanifest') -Raw | ConvertFrom-Json
    Assert ($manifest.name -eq $item[1]) "Manifestwert stimmt nicht fuer $directory."
    $worker = [System.IO.File]::ReadAllText((Join-Path $directory 'sw.js'))
    $filesMatch = [regex]::Match($worker, '(?s)const FILES = (\[.*?\]);')
    Assert $filesMatch.Success "Worker-Dateiliste fehlt fuer $directory."
    $files = $filesMatch.Groups[1].Value | ConvertFrom-Json
    Assert ($files -contains './app.js') "app.js fehlt in der Precache-Liste fuer $directory."
    Assert ($files -contains $item[2]) "Spezifische Ressource fehlt in der Precache-Liste fuer $directory."
    if ($directory -eq $bridge) {
        foreach ($requestUrl in @(
            './app.js?phase61=one',
            './app.js?phase61=two',
            './A+B.js?phase61=plus',
            './Assets/Gr%C3%BC%C3%9Fe%20%2B%20script.js?phase61=encoded'
        )) {
            Assert ($files -contains $requestUrl) "Query- oder URL-kodierte Ressource fehlt im Worker: $requestUrl"
        }
        Assert (@($files | Where-Object { $_ -eq './app.js?phase61=one' }).Count -eq 1) 'Doppelte Request-URL steht mehrfach in der Precache-Liste.'
        Assert (@($files | Where-Object { $_ -like '*#*' }).Count -eq 0) 'Ein Fragment wurde in die Precache-Liste uebernommen.'
    }
    Assert (([regex]::Matches([System.IO.File]::ReadAllText((Join-Path $directory 'index.html')), '<!-- SB-PWA-TOOLKIT START -->')).Count -eq 1) 'HTML-Markierung ist nicht idempotent.'
}

$bridgeWorkerPath = Join-Path $bridge 'sw.js'
$workerBefore = [System.IO.File]::ReadAllText($bridgeWorkerPath)
$versionBefore = [regex]::Match($workerBefore, 'const VERSION = "([0-9a-f]+)"').Groups[1].Value
$filesBefore = [regex]::Match($workerBefore, '(?s)const FILES = (\[.*?\]);').Groups[1].Value | ConvertFrom-Json
$excludedBefore = [regex]::Match($workerBefore, '(?s)const EXCLUDED = (\[.*?\]);').Groups[1].Value | ConvertFrom-Json
Assert ($filesBefore -notcontains './runtime/public/excluded.json') 'Ausgeschlossene Ressource ist in der Precache-Liste.'
Assert ($excludedBefore -contains './runtime/public/excluded.json') 'Expliziter Ausschluss fehlt im Worker.'
Assert ($workerBefore -match 'RUNTIME_CACHE_ENABLED = true' -and $workerBefore -match 'RUNTIME_CACHE_MAX_ENTRIES = 1' -and $workerBefore -match 'RUNTIME_CACHE_MAX_BYTES = 65536') 'Runtime-Cache-Limits fehlen im Worker.'

$queryHtml = [System.IO.File]::ReadAllText((Join-Path $bridge 'index.html'))
$queryHtml = $queryHtml.Replace('app.js?phase61=two', 'app.js?phase61=three')
[System.IO.File]::WriteAllText((Join-Path $bridge 'index.html'), $queryHtml, [System.Text.UTF8Encoding]::new($false))
Invoke-Builder 0 @('--build', $bridgeConfig)
$workerAfterQueryChange = [System.IO.File]::ReadAllText($bridgeWorkerPath)
$versionAfterQueryChange = [regex]::Match($workerAfterQueryChange, 'const VERSION = "([0-9a-f]+)"').Groups[1].Value
$filesAfterQueryChange = [regex]::Match($workerAfterQueryChange, '(?s)const FILES = (\[.*?\]);').Groups[1].Value | ConvertFrom-Json
Assert ($versionAfterQueryChange -ne $versionBefore) 'Aenderung der Query-URL hat die Cache-Version nicht geaendert.'
Assert ($filesAfterQueryChange -contains './app.js?phase61=three' -and $filesAfterQueryChange -notcontains './app.js?phase61=two') 'Die geaenderte Query-Identitaet wurde nicht exakt uebernommen.'
$versionBefore = $versionAfterQueryChange

[System.IO.File]::AppendAllText((Join-Path $bridge 'runtime\public\excluded.json'), ' ', [System.Text.UTF8Encoding]::new($false))
Invoke-Builder 0 @('--build', $bridgeConfig)
$versionAfterExcludedChange = [regex]::Match([System.IO.File]::ReadAllText($bridgeWorkerPath), 'const VERSION = "([0-9a-f]+)"').Groups[1].Value
Assert ($versionAfterExcludedChange -eq $versionBefore) 'Ausschliesslich ausgeschlossene Ressource hat die Cache-Version geaendert.'

[System.IO.File]::AppendAllText((Join-Path $bridge 'app.js'), "`n// phase3 resource version test`n", [System.Text.UTF8Encoding]::new($false))
Invoke-Builder 0 @('--build', $bridgeConfig)
$versionAfter = [regex]::Match([System.IO.File]::ReadAllText($bridgeWorkerPath), 'const VERSION = "([0-9a-f]+)"').Groups[1].Value
Assert ($versionAfter -ne $versionAfterExcludedChange) 'Geaenderte Ressource hat die Cache-Version nicht geaendert.'

$missingExport = Join-Path $WorkDirectory 'Missing Reference Probe'
Copy-Item -LiteralPath $bridge -Destination $missingExport -Recurse
$missingHtml = Join-Path $missingExport 'index.html'
[System.IO.File]::AppendAllText($missingHtml, "`n<script src=""required-but-missing.js?v=phase61""></script>", [System.Text.UTF8Encoding]::new($false))
$missingHtmlHash = (Get-FileHash -LiteralPath $missingHtml -Algorithm SHA256).Hash
$missingReport = Join-Path $reports 'missing.json'
Invoke-Builder 3 @('--diagnose', $bridgeConfig, '--output', $missingExport, '--report', $missingReport)
$missingDiagnostics = Get-Content -LiteralPath $missingReport -Raw | ConvertFrom-Json
Assert ($missingDiagnostics.missingResources -contains 'required-but-missing.js') 'Fehlende HTML-Ressource mit Query-String fehlt im Diagnosebericht.'
Assert ((Get-FileHash -LiteralPath $missingHtml -Algorithm SHA256).Hash -eq $missingHtmlHash) 'Diagnose hat das Export-HTML veraendert.'

$invalidConfig = Join-Path $bridgeProject 'invalid-runtime.json'
$invalidValues = Get-Content -LiteralPath $bridgeConfig -Raw | ConvertFrom-Json
$invalidValues.runtimeCache.maxBytes = 268435457
Write-Config $invalidConfig $invalidValues
Invoke-Builder 3 @('--validate', $invalidConfig)

Write-Host "Phase 3 CLI regression passed: $WorkDirectory"
exit 0
