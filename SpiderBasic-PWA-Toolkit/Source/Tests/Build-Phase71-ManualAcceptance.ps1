# Copyright (c) 2026 Thorsten Hoeppner
# SpiderBasic Module License (SBML) 1.0
# SPDX-License-Identifier: LicenseRef-SBML-1.0
# Commercial and non-commercial use permitted; standalone resale prohibited.
# See LICENSE for full terms. Contact: Thorsten.Hoeppner@mailbox.org

[CmdletBinding()]
param(
  [string]$Compiler = (Join-Path ${env:ProgramFiles(x86)} 'SpiderBasic\Compilers\sbcompiler.exe'),
  [Parameter(Mandatory = $true)][string]$Builder,
  [Parameter(Mandatory = $true)][string]$TestRoot
)

$ErrorActionPreference = 'Stop'
$Compiler = (Resolve-Path -LiteralPath $Compiler).Path
$Builder = (Resolve-Path -LiteralPath $Builder).Path
$TestRoot = [IO.Path]::GetFullPath($TestRoot)
$Source = Join-Path $PSScriptRoot 'Phase71-ManualAcceptance.sb'
$LibraryPath = 'spiderbasic'
$LibrarySourcePath = Join-Path (Split-Path -Parent (Split-Path -Parent $Compiler)) 'Libraries'
$IconSource = Join-Path $TestRoot 'icons'
$MetadataPath = Join-Path $TestRoot '.phase71-server.json'

if (Test-Path -LiteralPath $MetadataPath -PathType Leaf) {
  throw 'Stop the existing Phase 7.1 test server before rebuilding its exports.'
}
if (-not (Test-Path -LiteralPath $Source -PathType Leaf) -or
    -not (Test-Path -LiteralPath $LibrarySourcePath -PathType Container) -or
    -not (Test-Path -LiteralPath $IconSource -PathType Container)) {
  throw 'The acceptance source, SpiderBasic libraries, or prepared synthetic icons are missing.'
}

$compilerVersion = (& $Compiler --version 2>&1 | Out-String)
if ($compilerVersion -notmatch 'SpiderBasic 4\.00') {
  throw "Expected SpiderBasic 4.00; compiler reported: $compilerVersion"
}
$builderVersion = (& $Builder --version 2>&1 | Out-String)
if ($LASTEXITCODE -ne 0 -or $builderVersion -notmatch 'PWA-Builder 1\.0\.0') {
  throw "The verified PWA Builder 1.0.0 is unavailable: $builderVersion"
}

$runId = [Guid]::NewGuid().ToString('N')
$stageRoot = Join-Path $TestRoot "PWA-ManualAcceptance-Build-$runId"
$configRoot = Join-Path $stageRoot 'configs'
New-Item -ItemType Directory -Path $configRoot | Out-Null
$builds = @(
  [pscustomobject]@{ key = '100'; folder = 'PWA-Export'; version = '1.0.0' },
  [pscustomobject]@{ key = '101'; folder = 'PWA-Export-101'; version = '1.0.1' },
  [pscustomobject]@{ key = 'recovery'; folder = 'PWA-Export-Recovery'; version = '1.0.2' }
)

foreach ($build in $builds) {
  $export = Join-Path $stageRoot $build.folder
  New-Item -ItemType Directory -Path $export | Out-Null
  Copy-Item -LiteralPath $IconSource -Destination $export -Recurse

  $push = [ordered]@{
    schemaVersion = 1
    projectDirectory = $export
    app = [ordered]@{
      name = 'SpiderBasic PWA Acceptance'
      shortName = 'PWA Test'
      description = 'Internal synthetic browser acceptance application'
      version = $build.version
      themeColor = '#184880'
      backgroundColor = '#ffffff'
      display = 'standalone'
      orientation = 'any'
    }
    build = [ordered]@{
      outputDirectory = ($export.TrimEnd('\') + '\')
      htmlFile = 'index.html'
      startUrl = './index.html'
      scope = './'
    }
    icons = [ordered]@{
      icon192 = 'icons/icon-192.png'
      icon512 = 'icons/icon-512.png'
    }
    resources = @()
    exclude = @()
    resourceDiscovery = [ordered]@{
      enabled = $true
      staticAnalysis = $true
      directories = @('spiderbasic')
      navigationFallback = $true
    }
  }
  $configPath = Join-Path $configRoot "phase71-$($build.key).pwa.json"
  [IO.File]::WriteAllText($configPath, (ConvertTo-Json -InputObject $push -Depth 10), [Text.UTF8Encoding]::new($false))

  Push-Location $export
  try {
    & $Compiler $Source --output 'index.html' `
      --javascript 'app.js' `
      --librarypath $LibraryPath `
      --copylibraries $LibraryPath
    if ($LASTEXITCODE -ne 0) {
      throw "SpiderBasic 4.00 export failed for $($build.version) with exit $LASTEXITCODE."
    }
  } finally {
    Pop-Location
  }

  foreach ($required in 'index.html', 'app.js', 'spiderbasic\init.js', 'spiderbasic\platform.js') {
    if (-not (Test-Path -LiteralPath (Join-Path $export $required) -PathType Leaf)) {
      throw "Full SpiderBasic export is missing $required for version $($build.version)."
    }
  }
  $html = Get-Content -LiteralPath (Join-Path $export 'index.html') -Raw
  if ($html -match 'file:///|[A-Za-z]:\\' -or
      $html -notmatch 'src="spiderbasic/platform\.js"' -or
      $html -notmatch 'src="app\.js\?t=') {
    throw "SpiderBasic HTML contains non-portable asset URLs for version $($build.version)."
  }
  & $Builder --build $configPath
  if ($LASTEXITCODE -ne 0) {
    throw "PWA Builder failed for version $($build.version) with exit $LASTEXITCODE."
  }

  $manifestPath = Join-Path $export 'manifest.webmanifest'
  $registrationPath = Join-Path $export 'pwa-register.js'
  $workerPath = Join-Path $export 'sw.js'
  foreach ($required in $manifestPath, $registrationPath, $workerPath) {
    if (-not (Test-Path -LiteralPath $required -PathType Leaf)) {
      throw "PWA Builder output is incomplete for version $($build.version): $required"
    }
  }
  $manifest = Get-Content -LiteralPath $manifestPath -Raw | ConvertFrom-Json
  $registration = Get-Content -LiteralPath $registrationPath -Raw
  if ($manifest.id -ne './' -or $manifest.scope -ne './' -or $manifest.start_url -ne './index.html' -or
      $registration -notmatch [regex]::Escape("const APP_VERSION = `"$($build.version)`";")) {
    throw "PWA identity, scope, start URL, or app version is inconsistent for $($build.version)."
  }
  Write-Host "PASS: full SpiderBasic and PWA export $($build.version)"
}

$failedStage = Join-Path $stageRoot 'PWA-Export-Failed'
New-Item -ItemType Directory -Path $failedStage | Out-Null
Get-ChildItem -LiteralPath (Join-Path $stageRoot 'PWA-Export-Recovery') -Force |
  Copy-Item -Destination $failedStage -Recurse
Remove-Item -LiteralPath (Join-Path $failedStage 'app.js')

$targets = @(
  [pscustomobject]@{ key = '100'; folder = 'PWA-Export' },
  [pscustomobject]@{ key = '101'; folder = 'PWA-Export-101' },
  [pscustomobject]@{ key = 'failed'; folder = 'PWA-Export-Failed' },
  [pscustomobject]@{ key = 'recovery'; folder = 'PWA-Export-Recovery' }
)
$backupRoot = Join-Path $TestRoot "PWA-Status-Exports-Backup-$runId"
New-Item -ItemType Directory -Path $backupRoot | Out-Null
$backedUp = @()
$published = @()
try {
  foreach ($target in $targets) {
    $targetPath = Join-Path $TestRoot $target.folder
    if (Test-Path -LiteralPath $targetPath -PathType Container) {
      Move-Item -LiteralPath $targetPath -Destination (Join-Path $backupRoot $target.folder)
      $backedUp += $target.folder
    }
  }
  foreach ($target in $targets) {
    Move-Item -LiteralPath (Join-Path $stageRoot $target.folder) -Destination (Join-Path $TestRoot $target.folder)
    $published += $target.folder
  }
} catch {
  foreach ($folder in $published) {
    $publishedPath = Join-Path $TestRoot $folder
    if (Test-Path -LiteralPath $publishedPath -PathType Container) {
      Move-Item -LiteralPath $publishedPath -Destination (Join-Path $stageRoot $folder)
    }
  }
  foreach ($folder in $backedUp) {
    $backupPath = Join-Path $backupRoot $folder
    $targetPath = Join-Path $TestRoot $folder
    if ((Test-Path -LiteralPath $backupPath -PathType Container) -and
        -not (Test-Path -LiteralPath $targetPath)) {
      Move-Item -LiteralPath $backupPath -Destination $targetPath
    }
  }
  throw
}

if (Test-Path -LiteralPath (Join-Path $TestRoot 'PWA-Export-Failed\app.js')) {
  throw 'The failed update candidate unexpectedly contains app.js.'
}
Write-Host "PUBLISHED: $TestRoot"
Write-Host "ORIGINAL_EXPORTS_BACKUP: $backupRoot"
Write-Host "BUILD_CONFIGURATION: $configRoot"
