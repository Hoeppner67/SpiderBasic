# Phase5-Compile.ps1
# Copyright (c) 2026 Thorsten Hoeppner
# SpiderBasic Module License (SBML) 1.0
# SPDX-License-Identifier: LicenseRef-SBML-1.0
# Commercial and non-commercial use permitted; standalone resale prohibited.
# See LICENSE for full terms. Contact: Thorsten.Hoeppner@mailbox.org

param(
    [string]$Compiler = (Join-Path ${env:ProgramFiles(x86)} 'SpiderBasic\Compilers\sbcompiler.exe'),
    [Parameter(Mandatory = $true)][string]$OutputDirectory
)

$ErrorActionPreference = 'Stop'
if (-not (Test-Path -LiteralPath $Compiler -PathType Leaf)) {
    throw "SpiderBasic-Compiler nicht gefunden: $Compiler"
}
if (Test-Path -LiteralPath $OutputDirectory) {
    throw 'OutputDirectory muss ein noch nicht vorhandener Ordner sein.'
}

$Compiler = (Resolve-Path -LiteralPath $Compiler).Path
$ProjectRoot = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$Examples = Join-Path $ProjectRoot 'Demo'
New-Item -ItemType Directory -Path $OutputDirectory | Out-Null
$OutputDirectory = (Resolve-Path -LiteralPath $OutputDirectory).Path

foreach ($name in 'Status', 'Install', 'Update', 'PWA_DirtyGuard', 'PWA_ReloadPage') {
    $source = Join-Path $Examples "$name.sb"
    $output = Join-Path $OutputDirectory "$name.js"
    Push-Location -LiteralPath $OutputDirectory
    try {
        & $Compiler $source --javascript $output --commented
    } finally {
        Pop-Location
    }
    if ($LASTEXITCODE -ne 0) {
        throw "SpiderBasic-Kompilierung fehlgeschlagen: $name (Exit $LASTEXITCODE)"
    }
    $generatedHtml = Join-Path $OutputDirectory 'spiderbasic.html'
    if (Test-Path -LiteralPath $generatedHtml -PathType Leaf) {
        Remove-Item -LiteralPath $generatedHtml -Force
    }
    if (-not (Test-Path -LiteralPath $output -PathType Leaf) -or
        (Get-Item -LiteralPath $output).Length -lt 10000) {
        throw "SpiderBasic-Compiler hat kein erwartetes JavaScript erzeugt: $name"
    }
    $compiledText = [System.IO.File]::ReadAllText($output, [System.Text.Encoding]::UTF8)
    if ($compiledText.IndexOf([char]0x00C3) -ge 0 -or
        $compiledText.IndexOf([char]0x00C2) -ge 0 -or
        $compiledText.IndexOf([char]0x00E2) -ge 0) {
        throw "SpiderBasic-Ausgabe enthält fehlerhaft dekodierte UTF-8-Texte: $name"
    }
    Write-Host "PASS: SpiderBasic 4.00 kompiliert $name"
}
