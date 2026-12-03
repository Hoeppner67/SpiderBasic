# Phase 6.5 save-guard regression tests
# Copyright (c) 2026 Thorsten Hoeppner
# SpiderBasic Module License (SBML) 1.0
# SPDX-License-Identifier: LicenseRef-SBML-1.0
# Commercial and non-commercial use permitted; standalone resale prohibited.
# See LICENSE for full terms. Contact: Thorsten.Hoeppner@mailbox.org

param(
    [Parameter(Mandatory = $true)][string]$Compiler,
    [Parameter(Mandatory = $true)][string]$Core,
    [string]$WorkDirectory
)

$ErrorActionPreference = 'Stop'
$Compiler = (Resolve-Path -LiteralPath $Compiler).Path
$Core = (Resolve-Path -LiteralPath $Core).Path
if (-not $WorkDirectory) {
    $WorkDirectory = Join-Path ([IO.Path]::GetTempPath()) ('PWA-Phase65-SaveGuard-' + [guid]::NewGuid().ToString('N'))
}
if (Test-Path -LiteralPath $WorkDirectory) {
    throw "WorkDirectory must not already exist: $WorkDirectory"
}
New-Item -ItemType Directory -Path $WorkDirectory | Out-Null
$WorkDirectory = (Resolve-Path -LiteralPath $WorkDirectory).Path
$harness = Join-Path $WorkDirectory 'SaveGuardProbe.pb'
$binary = Join-Path $WorkDirectory 'SaveGuardProbe.exe'
$export = Join-Path $WorkDirectory 'Export'
$targetRoot = Join-Path $WorkDirectory 'Targets'
New-Item -ItemType Directory -Path $export, $targetRoot | Out-Null
[IO.File]::WriteAllText((Join-Path $export 'index.html'), '<!doctype html><title>test</title>', [Text.UTF8Encoding]::new($false))

$source = @"
﻿EnableExplicit
OpenConsole()
IncludeFile "$Core"

Define Target.s = ProgramParameter()
If Target = "" Or Not Configuration::NewProject(Target)
  End 90
EndIf
Configuration::Root = "$export/"
Configuration::Entry = "index.html"
If Configuration::Save(Target)
  End 0
EndIf
End 1
"@
[IO.File]::WriteAllText($harness, $source, [Text.UTF8Encoding]::new($false))
& $Compiler $harness /XP --console --output $binary
if ($LASTEXITCODE -ne 0 -or -not (Test-Path -LiteralPath $binary)) {
    throw "Could not compile the isolated save-guard probe."
}

function Invoke-Probe([string]$Target, [int]$Expected) {
    & $binary $Target 2>$null
    if ($LASTEXITCODE -ne $Expected) {
        throw "Unexpected save result $LASTEXITCODE for $Target; expected $Expected."
    }
}

function Write-Json([string]$Path, [object]$Value) {
    $Value | ConvertTo-Json -Depth 12 | Set-Content -LiteralPath $Path -Encoding utf8NoBOM
}

$seedProbe = Join-Path $targetRoot ('seed-' + [guid]::NewGuid().ToString('N') + '.pwa.json')
Invoke-Probe $seedProbe 0
$seedJson = Get-Content -LiteralPath $seedProbe -Raw | ConvertFrom-Json
$seedJson.PSObject.Properties.Remove('format')
$seedJson.PSObject.Properties.Remove('formatVersion')
$legacy = Join-Path $targetRoot 'legacy.json'
$seedJson | ConvertTo-Json -Depth 12 | Set-Content -LiteralPath $legacy -Encoding utf8NoBOM
$foreign = Join-Path $targetRoot 'mcp.json'
Write-Json $foreign @{ servers = @{ example = @{ command = 'synthetic' } } }
$settings = Join-Path $targetRoot 'settings.json'
Write-Json $settings @{ editor = @{ fontSize = 12 } }
$arbitrary = Join-Path $targetRoot 'document.json'
Write-Json $arbitrary @{ name = 'not a project'; version = 1 }
$sameExtension = Join-Path $targetRoot 'foreign.pwa.json'
Write-Json $sameExtension @{ schemaVersion = 1; app = @{ name = 'foreign' } }
$empty = Join-Path $targetRoot 'empty.json'
[IO.File]::WriteAllBytes($empty, [byte[]]::new(0))
$corrupt = Join-Path $targetRoot 'corrupt.json'
[IO.File]::WriteAllText($corrupt, '{"schemaVersion":', [Text.UTF8Encoding]::new($false))
$future = Join-Path $targetRoot 'future.json'
Write-Json $future @{ format = 'spiderbasic-pwa-project'; formatVersion = 99; schemaVersion = 1 }
$missingSchema = Join-Path $targetRoot 'missing-schema.json'
Write-Json $missingSchema @{ format = 'spiderbasic-pwa-project'; formatVersion = 1; app = @{}; build = @{}; icons = @{}; resources = @() }
$binaryFile = Join-Path $targetRoot 'binary.json'
[IO.File]::WriteAllBytes($binaryFile, [byte[]](0, 159, 255, 0, 1, 2))
$directory = Join-Path $targetRoot 'directory.json'
New-Item -ItemType Directory -Path $directory | Out-Null

$rejected = @($foreign, $settings, $arbitrary, $sameExtension, $empty, $corrupt, $future, $missingSchema, $binaryFile)
$hashes = @{}
foreach ($path in $rejected) {
    $hashes[$path] = (Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash
    Invoke-Probe $path 1
}
Invoke-Probe $directory 1
$new = Join-Path $targetRoot 'new project ÖÜ.pwa.json'
Invoke-Probe $new 0
$newJson = Get-Content -LiteralPath $new -Raw | ConvertFrom-Json
if ($newJson.format -ne 'spiderbasic-pwa-project' -or $newJson.formatVersion -ne 1) {
    throw 'New project did not receive the explicit format identifier.'
}
Invoke-Probe $legacy 0
$legacyJson = Get-Content -LiteralPath $legacy -Raw | ConvertFrom-Json
if ($legacyJson.format -ne 'spiderbasic-pwa-project' -or $legacyJson.formatVersion -ne 1) {
    throw 'Legacy project was not upgraded to the explicit format identifier.'
}
foreach ($path in $rejected) {
    $after = (Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash
    if ($after -ne $hashes[$path]) {
        throw "Rejected target changed: $path"
    }
}
Write-Host "PASS: Phase 6.5 save-guard regression ($WorkDirectory)"
Write-Host "NOT TESTED: native hard-link race, junction creation without elevated privileges, and simulated OS write failure."
