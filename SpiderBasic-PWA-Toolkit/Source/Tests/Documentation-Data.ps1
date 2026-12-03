# Documentation-Data.ps1
# Copyright (c) 2026 Thorsten Hoeppner
# SpiderBasic Module License (SBML) 1.0
# SPDX-License-Identifier: LicenseRef-SBML-1.0
# Commercial and non-commercial use permitted; standalone resale prohibited.
# See LICENSE for full terms. Contact: Thorsten.Hoeppner@mailbox.org

$ErrorActionPreference = 'Stop'
$sourceRoot = Split-Path -Parent $PSScriptRoot
$root = Split-Path -Parent $sourceRoot
$source = [IO.File]::ReadAllText((Join-Path $root 'PWA.sbi'))
$block = [regex]::Match($source, '(?ms)^DeclareModule PWA\s*(.*?)^EndDeclareModule')
if (-not $block.Success) { throw 'PWA declaration not found.' }
$text = $block.Groups[1].Value
$api = Get-Content -LiteralPath (Join-Path $sourceRoot 'Documentation-Sources\pwa-api.json') -Raw | ConvertFrom-Json -AsHashtable
$constants = Get-Content -LiteralPath (Join-Path $sourceRoot 'Documentation-Sources\pwa-constants.json') -Raw | ConvertFrom-Json -AsHashtable
$declarations = @{}
foreach ($match in [regex]::Matches($text, '(?m)^\s*Declare(?:\.(?<type>[is]))?\s+(?<name>\w+)\((?<args>[^)]*)\)')) {
    $name = $match.Groups['name'].Value
    if ($declarations.ContainsKey($name)) { throw "Duplicate declaration: $name" }
    $expectedArgs = ''
    if ($api.ContainsKey($name) -and $api[$name].ContainsKey('parameters')) {
        $expectedArgs = (@($api[$name].parameters) | ForEach-Object { "$($_.name).$($_.type)" }) -join ', '
    }
    if ($match.Groups['args'].Value.Trim() -cne $expectedArgs) {
        throw "PWA parameter documentation needs updating: $name"
    }
    $declarations[$name] = $match.Groups['type'].Value
}
foreach ($name in $declarations.Keys) {
    if (-not $api.ContainsKey($name)) { throw "Missing PWA command: $name" }
    foreach ($field in 'de', 'en', 'return_de', 'return_en', 'group') {
        if ([string]::IsNullOrWhiteSpace($api[$name][$field])) { throw "Missing $field for $name" }
    }
    foreach ($parameter in $api[$name].parameters) {
        foreach ($field in 'name', 'type', 'de', 'en') {
            if ([string]::IsNullOrWhiteSpace($parameter[$field])) {
                throw "Missing $field parameter documentation for $name"
            }
        }
    }
    foreach ($related in $api[$name].related) {
        if (-not $declarations.ContainsKey($related)) { throw "Invalid related command: $name -> $related" }
    }
    foreach ($event in $api[$name].events) {
        if (-not $constants.ContainsKey("Event_$event")) { throw "Invalid event: $name -> $event" }
    }
    foreach ($constant in $api[$name].constants) {
        if (-not $constants.ContainsKey($constant)) { throw "Invalid constant: $name -> $constant" }
    }
    if ($api[$name].example -and
        -not (Test-Path -LiteralPath (Join-Path $root "Demo\$($api[$name].example)") -PathType Leaf)) {
        throw "Missing example for $name"
    }
}
foreach ($name in $api.Keys) {
    if (-not $declarations.ContainsKey($name)) { throw "Undeclared PWA command: $name" }
}

$declaredConstants = @{}
$enumeration = $false
$offset = 0
$eventBase = $false
foreach ($line in ($text -split '\r?\n')) {
    if ($line -match '^\s*Enumeration\s+(.+?)\s*$') {
        $enumeration = $true
        if ($Matches[1] -eq '0') { $eventBase = $false; $offset = 0 }
        elseif ($Matches[1] -eq '#PB_Event_FirstCustomValue + 700') { $eventBase = $true; $offset = 700 }
        else { throw "Unsupported enumeration base: $($Matches[1])" }
    } elseif ($line -match '^\s*EndEnumeration') {
        $enumeration = $false
    } elseif ($enumeration -and $line -match '^\s*#(\w+)\s*$') {
        $declaredConstants[$Matches[1]] = if ($eventBase) { "#PB_Event_FirstCustomValue + $offset" } else { "$offset" }
        $offset++
    } elseif ($line -match '^\s*#([\w]+\$)\s*=\s*("[^"]*")') {
        $declaredConstants[$Matches[1]] = $Matches[2]
    }
}
foreach ($name in $declaredConstants.Keys) {
    if (-not $constants.ContainsKey($name)) { throw "Missing PWA constant: $name" }
    if ($constants[$name].value -cne $declaredConstants[$name]) { throw "Incorrect PWA constant value: $name" }
    foreach ($field in 'de', 'en') {
        if ([string]::IsNullOrWhiteSpace($constants[$name][$field])) { throw "Missing $field for constant $name" }
    }
}
foreach ($name in $constants.Keys) {
    if (-not $declaredConstants.ContainsKey($name)) { throw "Undeclared PWA constant: $name" }
}
Write-Host "PASS: $($declarations.Count) PWA commands and $($declaredConstants.Count) constants/events match their declarations in both languages."
