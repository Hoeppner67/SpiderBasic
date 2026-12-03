# Phase1-Smoke.ps1
# Copyright (c) 2026 Thorsten Hoeppner
# SpiderBasic Module License (SBML) 1.0
# SPDX-License-Identifier: LicenseRef-SBML-1.0
# Commercial and non-commercial use permitted; standalone resale prohibited.
# See LICENSE for full terms. Contact: Thorsten.Hoeppner@mailbox.org

param(
    [Parameter(Mandatory = $true)][string]$ExportDirectory,
    [Parameter(Mandatory = $true)][string]$WorkDirectory,
    [Parameter(Mandatory = $true)][string]$Builder
)

$ErrorActionPreference = 'Stop'
if (Test-Path -LiteralPath $WorkDirectory) {
    throw 'WorkDirectory muss ein noch nicht vorhandener Testordner sein.'
}
if (-not (Test-Path -LiteralPath (Join-Path $ExportDirectory 'index.html')) -or
    -not (Test-Path -LiteralPath (Join-Path $ExportDirectory 'app.js'))) {
    throw 'ExportDirectory muss einen SpiderBasic-Export mit index.html und app.js enthalten.'
}

$Builder = (Resolve-Path -LiteralPath $Builder).Path
New-Item -ItemType Directory -Path $WorkDirectory | Out-Null
$WorkDirectory = (Resolve-Path -LiteralPath $WorkDirectory).Path

function Copy-TestExport([string]$Destination) {
    New-Item -ItemType Directory -Path $Destination | Out-Null
    Get-ChildItem -LiteralPath $ExportDirectory -Force |
        Where-Object { $_.Name -notlike '.pwa-backup-*' } |
        Copy-Item -Destination $Destination -Recurse
}

$output = Join-Path $WorkDirectory 'Web App'
Copy-TestExport $output
Add-Type -AssemblyName System.Drawing
foreach ($size in 192, 512) {
    $image = [System.Drawing.Bitmap]::new($size, $size)
    try {
        $image.Save((Join-Path $output "phase1-icon-$size.png"), [System.Drawing.Imaging.ImageFormat]::Png)
    } finally {
        $image.Dispose()
    }
}

function Write-Config([string]$Name, $Config) {
    $file = Join-Path $WorkDirectory $Name
    [System.IO.File]::WriteAllText($file, ($Config | ConvertTo-Json -Depth 10), [System.Text.UTF8Encoding]::new($false))
    return $file
}

function Invoke-Builder([int]$Expected, [string[]]$Arguments) {
    $previous = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    try {
        & $Builder @Arguments 2>&1 | ForEach-Object { Write-Host $_ }
        $code = $LASTEXITCODE
    } finally {
        $ErrorActionPreference = $previous
    }
    if ($code -ne $Expected) {
        throw "Exit-Code $code statt $Expected bei $($Arguments -join ' ')"
    }
}

function New-Config {
    return @{
        schemaVersion = 1
        app = @{ name = 'Test Grüße'; shortName = 'Test'; themeColor = '#407e01' }
        build = @{ outputDirectory = './Web App'; htmlFile = 'index.html' }
        icons = @{ icon192 = 'phase1-icon-192.png'; icon512 = 'phase1-icon-512.png' }
        resources = @('app.js')
    }
}

$projectA = Join-Path $WorkDirectory 'Projekt A'
$projectB = Join-Path $WorkDirectory 'Projekt B'
foreach ($project in $projectA, $projectB) {
    Copy-TestExport $project
    foreach ($size in 192, 512) {
        Copy-Item -LiteralPath (Join-Path $output "phase1-icon-$size.png") -Destination $project
    }
}
$configAValues = New-Config
$configAValues.app.name = 'Projekt A'
$configAValues.app.description = 'Eigenstaendige Konfiguration A'
$configAValues.app.backgroundColor = '#102030'
$configAValues.build.outputDirectory = '.\veraltet'
$configAValues.build.htmlFile = 'nicht-vorhanden.html'
$configAValues.resources = @('app.js', 'spiderbasic/init.js')
$configAValues.exclude = @('spiderbasic/init.js')
$configA = Write-Config 'projekt-a.json' $configAValues
$configBValues = New-Config
$configBValues.app.name = 'Projekt B'
$configBValues.app.description = 'Eigenstaendige Konfiguration B'
$configBValues.app.themeColor = '#123456'
$configBValues.build.outputDirectory = '.\Projekt B'
$configB = Write-Config 'projekt-b.json' $configBValues
Invoke-Builder 0 @('--build', $configA, '--output', $projectA, '--html', 'index.html')
Invoke-Builder 0 @('--build', $configB)
$projectAManifest = Get-Content -LiteralPath (Join-Path $projectA 'manifest.webmanifest') -Raw | ConvertFrom-Json
$projectBManifest = Get-Content -LiteralPath (Join-Path $projectB 'manifest.webmanifest') -Raw | ConvertFrom-Json
$projectAWorker = [System.IO.File]::ReadAllText((Join-Path $projectA 'sw.js'))
$projectAFilesMatch = [regex]::Match($projectAWorker, 'const FILES = (\[.*?\]);')
$projectAExcludedMatch = [regex]::Match($projectAWorker, 'const EXCLUDED = (\[.*?\]);')
if (-not $projectAFilesMatch.Success -or -not $projectAExcludedMatch.Success) {
    throw 'Die Worker-Listen konnten nicht gelesen werden.'
}
$projectAFiles = $projectAFilesMatch.Groups[1].Value | ConvertFrom-Json
$projectAExcluded = $projectAExcludedMatch.Groups[1].Value | ConvertFrom-Json
if ($projectAManifest.name -ne 'Projekt A' -or
    $projectAManifest.description -ne 'Eigenstaendige Konfiguration A' -or
    $projectAManifest.background_color -ne '#102030' -or
    $projectBManifest.name -ne 'Projekt B' -or
    $projectBManifest.theme_color -ne '#123456' -or
    $projectAManifest.name -eq $projectBManifest.name -or
    $projectAFiles -contains './spiderbasic/init.js' -or
    $projectAExcluded -notcontains './spiderbasic/init.js' -or
    $projectAWorker -eq [System.IO.File]::ReadAllText((Join-Path $projectB 'sw.js'))) {
    throw 'Projektbezogene Werte, CLI-Overrides oder Ausschlussliste wurden nicht angewendet.'
}
$versionBeforeExcludedChange = [regex]::Match($projectAWorker, 'const VERSION = "([0-9a-f]+)"').Groups[1].Value
[System.IO.File]::AppendAllText((Join-Path $projectA 'spiderbasic\init.js'), "`n// excluded-resource change")
Invoke-Builder 0 @('--build', $configA, '--output', $projectA, '--html', 'index.html')
$projectAWorkerAfterExcludedChange = [System.IO.File]::ReadAllText((Join-Path $projectA 'sw.js'))
$versionAfterExcludedChange = [regex]::Match($projectAWorkerAfterExcludedChange, 'const VERSION = "([0-9a-f]+)"').Groups[1].Value
if ($versionAfterExcludedChange -ne $versionBeforeExcludedChange) {
    throw 'Eine ausgeschlossene Ressource hat die Cache-Version geaendert.'
}

$config = Write-Config 'pwa.config.json' (New-Config)
$entry = Join-Path $output 'index.html'
$initialHtmlHash = (Get-FileHash -LiteralPath $entry -Algorithm SHA256).Hash
Invoke-Builder 0 @('--validate', $config)
Invoke-Builder 0 @('--build', $config)
$backup = Get-ChildItem -LiteralPath $output -Directory -Force -Filter '.pwa-backup-*' |
    Sort-Object LastWriteTime -Descending | Select-Object -First 1
if (-not $backup -or (Get-FileHash -LiteralPath (Join-Path $backup.FullName 'original-0') -Algorithm SHA256).Hash -ne $initialHtmlHash) {
    throw 'Sicherung des urspruenglichen HTML stimmt nicht.'
}
$manifest = Get-Content -LiteralPath (Join-Path $output 'manifest.webmanifest') -Raw | ConvertFrom-Json
if ($manifest.name -ne 'Test Grüße' -or $manifest.icons.Count -ne 2) {
    throw 'Manifest ist ungueltig oder hat falsche Werte.'
}
$worker = Join-Path $output 'sw.js'
$workerHash = (Get-FileHash -LiteralPath $worker -Algorithm SHA256).Hash
$htmlHash = (Get-FileHash -LiteralPath $entry -Algorithm SHA256).Hash
Invoke-Builder 0 @('--build', $config)
if ((Get-FileHash -LiteralPath $worker -Algorithm SHA256).Hash -ne $workerHash -or
    (Get-FileHash -LiteralPath $entry -Algorithm SHA256).Hash -ne $htmlHash -or
    ([regex]::Matches([System.IO.File]::ReadAllText($entry), '<!-- SB-PWA-TOOLKIT START -->')).Count -ne 1) {
    throw 'Wiederholter Build ist nicht idempotent.'
}
Add-Content -LiteralPath (Join-Path $output 'app.js') -Value "`n// phase1 test change" -Encoding UTF8
Invoke-Builder 0 @('--build', $config)
if ((Get-FileHash -LiteralPath $worker -Algorithm SHA256).Hash -eq $workerHash) {
    throw 'Geaenderte Ressource hat die Cache-Version nicht geaendert.'
}

Invoke-Builder 2 @('--unknown')
Invoke-Builder 2 @('--validate', $config, '--html', 'index.html', '--html', 'index.html')
Invoke-Builder 3 @('--build', (Join-Path $WorkDirectory 'missing.json'))
$invalid = Join-Path $WorkDirectory 'invalid.json'
[System.IO.File]::WriteAllText($invalid, '{invalid')
Invoke-Builder 3 @('--build', $invalid)
$wrong = New-Config
$wrong.build.htmlFile = 'missing.html'
Invoke-Builder 3 @('--build', (Write-Config 'missing-html.json' $wrong))
$wrong = New-Config
$wrong.icons.icon192 = 'absent.png'
Invoke-Builder 3 @('--build', (Write-Config 'missing-icon.json' $wrong))
$wrong = New-Config
$wrong.resources = @('..\outside.js')
Invoke-Builder 3 @('--build', (Write-Config 'traversal.json' $wrong))
$outside = Join-Path $WorkDirectory 'outside'
New-Item -ItemType Directory -Path $outside | Out-Null
[System.IO.File]::WriteAllText((Join-Path $outside 'outside.js'), 'protected')
New-Item -ItemType Junction -Path (Join-Path $output 'junction') -Target $outside | Out-Null
$wrong = New-Config
$wrong.resources = @('junction/outside.js')
Invoke-Builder 3 @('--build', (Write-Config 'junction.json' $wrong))
if ([System.IO.File]::ReadAllText((Join-Path $outside 'outside.js')) -ne 'protected') {
    throw 'Datei ausserhalb des Exports wurde veraendert.'
}
$wrong = New-Config
$wrong.app.themeColor = $false
Invoke-Builder 3 @('--build', (Write-Config 'bad-type.json' $wrong))
$wrong = New-Config
$wrong.app.backgroundColor = 'orange'
Invoke-Builder 3 @('--build', (Write-Config 'bad-background.json' $wrong))
$wrong = New-Config
$wrong.exclude = 'app.js'
Invoke-Builder 3 @('--build', (Write-Config 'bad-exclude.json' $wrong))
$wrong = New-Config
$wrong.exclude = @('app.js')
Invoke-Builder 0 @('--validate', (Write-Config 'excluded-resource.json' $wrong))
$wrong = New-Config
$wrong.icons.icon192 = 'phase1-icon-512.png'
Invoke-Builder 3 @('--build', (Write-Config 'bad-size.json' $wrong))
$auto = New-Config
$auto.build.Remove('htmlFile')
Invoke-Builder 0 @('--validate', (Write-Config 'auto-html.json' $auto))
if ((Get-FileHash -LiteralPath $entry -Algorithm SHA256).Hash -ne $htmlHash) {
    throw 'Fehlgeschlagener Build hat das HTML veraendert.'
}

$names = @('index.html', 'manifest.webmanifest', 'pwa-register.js', 'sw.js')
$hashes = @{}
foreach ($name in $names) {
    $hashes[$name] = (Get-FileHash -LiteralPath (Join-Path $output $name) -Algorithm SHA256).Hash
}
Add-Content -LiteralPath (Join-Path $output 'app.js') -Value "`n// phase1 rollback test" -Encoding UTF8
$attributes = [System.IO.File]::GetAttributes($worker)
[System.IO.File]::SetAttributes($worker, ($attributes -bor [System.IO.FileAttributes]::ReadOnly))
try {
    Invoke-Builder 4 @('--build', $config)
} finally {
    [System.IO.File]::SetAttributes($worker, $attributes)
}
$rollbackBackup = Get-ChildItem -LiteralPath $output -Directory -Force -Filter '.pwa-backup-*' |
    Where-Object { Test-Path -LiteralPath (Join-Path $_.FullName 'new-3') } |
    Sort-Object LastWriteTime -Descending | Select-Object -First 1
if (-not $rollbackBackup) {
    throw 'Test hat keinen Fehler waehrend des Commits ausgeloest.'
}
foreach ($name in $names) {
    if ((Get-FileHash -LiteralPath (Join-Path $output $name) -Algorithm SHA256).Hash -ne $hashes[$name]) {
        throw "Rollback hat $name nicht wiederhergestellt."
    }
}
Write-Host 'PASS: Phase-1-Smoke-Tests'
exit 0
