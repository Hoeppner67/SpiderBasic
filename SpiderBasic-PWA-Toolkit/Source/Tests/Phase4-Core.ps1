# Phase4-Core.ps1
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
foreach ($required in 'index.html', 'app.js', 'spiderbasic') {
    if (-not (Test-Path -LiteralPath (Join-Path $ExportDirectory $required))) {
        throw "ExportDirectory muss $required enthalten."
    }
}
foreach ($generated in 'manifest.webmanifest', 'pwa-register.js', 'sw.js') {
    if (Test-Path -LiteralPath (Join-Path $ExportDirectory $generated)) {
        throw "Test verlangt einen unveränderten Export ohne ${generated}."
    }
}
if (Test-Path -LiteralPath $WorkDirectory) {
    throw 'WorkDirectory muss ein noch nicht vorhandener Testordner sein.'
}

$Builder = (Resolve-Path -LiteralPath $Builder).Path
New-Item -ItemType Directory -Path $WorkDirectory | Out-Null
$WorkDirectory = (Resolve-Path -LiteralPath $WorkDirectory).Path
$export = Join-Path $WorkDirectory 'SpiderBasic Export Grüße'
$project = Join-Path $WorkDirectory 'Projekt'
Copy-Item -LiteralPath $ExportDirectory -Destination $export -Recurse
New-Item -ItemType Directory -Path $project | Out-Null

Add-Type -AssemblyName System.Drawing
$iconSource = Join-Path $project 'icon-source.png'
$bitmap = [System.Drawing.Bitmap]::new(512, 512)
$graphics = [System.Drawing.Graphics]::FromImage($bitmap)
try {
    $graphics.Clear([System.Drawing.Color]::FromArgb(255, 24, 72, 128))
    $brush = [System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(255, 255, 255, 255))
    try {
        $graphics.FillEllipse($brush, 112, 112, 288, 288)
    } finally {
        $brush.Dispose()
    }
    $bitmap.Save($iconSource, [System.Drawing.Imaging.ImageFormat]::Png)
} finally {
    $graphics.Dispose()
    $bitmap.Dispose()
}

$resourceSource = Join-Path $project 'runtime-resource.js'
[System.IO.File]::WriteAllText($resourceSource, 'window.phase4ManagedResource = true;', [System.Text.UTF8Encoding]::new($false))
$configPath = Join-Path $project 'pwa.config.json'
$config = @{
    schemaVersion = 1
    app = @{
        name = 'Phase 4 Grüße'
        shortName = 'PWA4'
        description = 'Managed-resource and icon-generation regression'
        version = '4.0.7'
        themeColor = '#184880'
        backgroundColor = '#ffffff'
    }
    build = @{
        outputDirectory = $export.Replace('\', '/') + '/'
        htmlFile = 'index.html'
    }
    icons = @{
        icon192 = 'icons/icon-192.png'
        icon512 = 'icons/icon-512.png'
        maskable512 = 'icons/icon-maskable-512.png'
        appleTouchIcon = 'icons/apple-touch-icon.png'
        favicon32 = 'icons/favicon-32.png'
        favicon16 = 'icons/favicon-16.png'
    }
    resources = @()
    exclude = @()
    resourceDiscovery = @{
        enabled = $true
        staticAnalysis = $true
        directories = @('spiderbasic')
        navigationFallback = $true
    }
    iconGeneration = @{
        source = 'icon-source.png'
        marginPercent = 22
        backgroundMode = 'theme'
        backgroundColor = '#ffffff'
        overwrite = $false
        generate = @('icon192', 'icon512', 'maskable512', 'appleTouchIcon', 'favicon32', 'favicon16')
    }
    managedResources = @(
        @{
            source = 'runtime-resource.js'
            target = 'managed/runtime-resource.js'
            offline = $true
            overwrite = $false
        }
    )
}
$json = $config | ConvertTo-Json -Depth 10
[System.IO.File]::WriteAllText($configPath, $json, [System.Text.UTF8Encoding]::new($false))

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

Invoke-Builder 0 @('--validate', $configPath)
Invoke-Builder 0 @('--build', $configPath)

$htmlPath = Join-Path $export 'index.html'
$htmlBytes = [System.IO.File]::ReadAllBytes($htmlPath)
if ($htmlBytes.Length -lt 3 -or
    $htmlBytes[0] -ne 0xEF -or $htmlBytes[1] -ne 0xBB -or $htmlBytes[2] -ne 0xBF) {
    throw 'Generierte HTML-Einstiegsdatei besitzt keinen UTF-8-BOM.'
}

$target = Join-Path $export 'managed\runtime-resource.js'
if (-not (Test-Path -LiteralPath $target) -or
    [System.IO.File]::ReadAllText($target) -ne 'window.phase4ManagedResource = true;') {
    throw 'Verwaltete Ressource wurde nicht korrekt in den Export gestaged.'
}

$iconSizes = @{
    'icons\icon-192.png' = 192
    'icons\icon-512.png' = 512
    'icons\icon-maskable-512.png' = 512
    'icons\apple-touch-icon.png' = 180
    'icons\favicon-32.png' = 32
    'icons\favicon-16.png' = 16
}
foreach ($relativePath in $iconSizes.Keys) {
    $image = [System.Drawing.Image]::FromFile((Join-Path $export $relativePath))
    try {
        if ($image.Width -ne $iconSizes[$relativePath] -or $image.Height -ne $iconSizes[$relativePath]) {
            throw "Falsche Icon-Abmessungen: $relativePath"
        }
    } finally {
        $image.Dispose()
    }
}

$manifest = Get-Content -LiteralPath (Join-Path $export 'manifest.webmanifest') -Raw | ConvertFrom-Json
if ($manifest.name -ne 'Phase 4 Grüße' -or
    -not ($manifest.icons | Where-Object { $_.purpose -eq 'maskable' })) {
    throw 'Manifest enthält nicht die erwartete PWA-Konfiguration und Maskable-Icon-Variante.'
}
$bootstrap = [System.IO.File]::ReadAllText((Join-Path $export 'pwa-register.js'))
$worker = [System.IO.File]::ReadAllText((Join-Path $export 'sw.js'))
if ($bootstrap -notmatch 'const APP_VERSION = "4\.0\.7"' -or
    $worker -notmatch 'const APP_VERSION = "4\.0\.7"') {
    throw 'Die konfigurierte Anwendungsversion fehlt in der Bridge oder im Service Worker.'
}
$filesMatch = [regex]::Match($worker, '(?s)const FILES = (\[.*?\]);')
if (-not $filesMatch.Success -or
    (($filesMatch.Groups[1].Value | ConvertFrom-Json) -notcontains './managed/runtime-resource.js')) {
    throw 'Verwaltete Offline-Ressource fehlt in der Precache-Liste.'
}

$html = [System.IO.File]::ReadAllText((Join-Path $export 'index.html'))
if (([regex]::Matches($html, '<!-- SB-PWA-TOOLKIT START -->')).Count -ne 1) {
    throw 'HTML-Integration wurde nicht genau einmal ergänzt.'
}
Write-Host "PASS: Phase-4-Core-Test ($WorkDirectory)"
