# Phase 6.6 security regression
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
    $WorkDirectory = Join-Path ([IO.Path]::GetTempPath()) ('PWA-Phase66-Security-' + [guid]::NewGuid().ToString('N'))
}
if (Test-Path -LiteralPath $WorkDirectory) {
    throw "WorkDirectory must not already exist."
}
New-Item -ItemType Directory -Path $WorkDirectory | Out-Null
$harness = Join-Path $WorkDirectory 'ExclusiveProbe.pb'
$binary = Join-Path $WorkDirectory 'ExclusiveProbe.exe'
$target = Join-Path $WorkDirectory 'unicode target'
New-Item -ItemType Directory -Path $target | Out-Null
$temp = Join-Path $target ('.probe-' + [guid]::NewGuid().ToString('N') + '.tmp')

$source = @"
﻿EnableExplicit
OpenConsole()
IncludeFile "$Core"
Define Target.s = ProgramParameter()
If Target = "" : End 90 : EndIf
If FileSystem::WriteExclusiveUTF8(Target, "exclusive-utf8-" + Chr(13) + Chr(10) + "Grüße", #False)
  End 0
EndIf
End 1
"@
[IO.File]::WriteAllText($harness, $source, [Text.UTF8Encoding]::new($false))
& $Compiler $harness /XP --console --output $binary
if ($LASTEXITCODE -ne 0) { throw 'Could not compile exclusive-write probe.' }

& $binary $temp
if ($LASTEXITCODE -ne 0) { throw 'Exclusive UTF-8 creation failed.' }
$bytes = [IO.File]::ReadAllBytes($temp)
if ([Text.Encoding]::UTF8.GetString($bytes) -ne "exclusive-utf8-`r`nGrüße") {
    throw 'Exclusive UTF-8 content mismatch.'
}
$before = (Get-FileHash -LiteralPath $temp -Algorithm SHA256).Hash
& $binary $temp
if ($LASTEXITCODE -ne 1) { throw 'Existing target was unexpectedly replaced by exclusive creation.' }
if ((Get-FileHash -LiteralPath $temp -Algorithm SHA256).Hash -ne $before) {
    throw 'Existing target changed during no-replace probe.'
}

$raceDir = Join-Path $WorkDirectory 'Race'
New-Item -ItemType Directory -Path $raceDir | Out-Null
$raceTarget = Join-Path $raceDir ('project-' + [guid]::NewGuid().ToString('N') + '.pwa.json')
$raceContents = '{ "format":"synthetic-race","formatVersion":1,"schemaVersion":1 }'
[IO.File]::WriteAllText($raceTarget, $raceContents, [Text.UTF8Encoding]::new($false))
$raceBefore = (Get-FileHash -LiteralPath $raceTarget -Algorithm SHA256).Hash
$created = Start-Process -FilePath $binary -ArgumentList @($raceTarget) -PassThru -WindowStyle Hidden
$created.WaitForExit()
if ($created.ExitCode -ne 1) { throw 'Unexpected race-target exclusive write result.' }
if ((Get-FileHash -LiteralPath $raceTarget -Algorithm SHA256).Hash -ne $raceBefore) {
    throw 'Race target bytes changed.'
}

Write-Host "PASS: Phase 6.6 exclusive creation and no-replace probe"
Write-Host "BLOCKED: native concurrent reparse-point/substitution race requires a dedicated privileged test harness"
