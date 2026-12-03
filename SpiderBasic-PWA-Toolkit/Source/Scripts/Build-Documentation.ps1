# Build-Documentation.ps1
# Copyright (c) 2026 Thorsten Hoeppner
# SpiderBasic Module License (SBML) 1.0
# SPDX-License-Identifier: LicenseRef-SBML-1.0
# Commercial and non-commercial use permitted; standalone resale prohibited.
# See LICENSE for full terms. Contact: Thorsten.Hoeppner@mailbox.org

param(
    [string]$DocumentationDirectory = (Join-Path (Split-Path -Parent (Split-Path -Parent $PSScriptRoot)) 'Documentation')
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$expected = (Resolve-Path -LiteralPath (Join-Path $root 'Documentation')).Path
$actual = (Resolve-Path -LiteralPath $DocumentationDirectory).Path
if (-not [StringComparer]::OrdinalIgnoreCase.Equals($actual, $expected)) {
    throw 'The WebUI-based generator only supports the project Documentation directory.'
}
$python = Get-Command python -CommandType Application -ErrorAction Stop
& $python.Source (Join-Path $PSScriptRoot 'Build-PWA-Reference.py')
if ($LASTEXITCODE -ne 0) { throw "Documentation generation failed (exit $LASTEXITCODE)." }
