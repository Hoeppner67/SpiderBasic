# Phase6-Browser.ps1
# Copyright (c) 2026 Thorsten Hoeppner
# SpiderBasic Module License (SBML) 1.0
# SPDX-License-Identifier: LicenseRef-SBML-1.0
# Commercial and non-commercial use permitted; standalone resale prohibited.
# See LICENSE for full terms. Contact: Thorsten.Hoeppner@mailbox.org

param(
    [Parameter(Mandatory = $true)][string]$BaseUrl,
    [Parameter(Mandatory = $true)][string]$Edge,
    [Parameter(Mandatory = $true)][string]$NodeModules
)

$ErrorActionPreference = 'Stop'
$result = Invoke-WebRequest -UseBasicParsing -Uri ($BaseUrl.TrimEnd('/') + '/Bridge/index.html') -TimeoutSec 10
if ($result.StatusCode -ne 200) {
    throw "Network preflight: HTTP $($result.StatusCode)"
}
Write-Host 'PASS: PowerShell HTTP preflight'
$previousNodePath = $env:NODE_PATH
try {
    $env:NODE_PATH = (Resolve-Path -LiteralPath $NodeModules).Path
    & node (Join-Path $PSScriptRoot 'Phase6-Browser.js') $BaseUrl.TrimEnd('/') $Edge
    if ($LASTEXITCODE -ne 0) {
        throw "Browser preflight or regression failed (exit $LASTEXITCODE)."
    }
} finally {
    $env:NODE_PATH = $previousNodePath
}
