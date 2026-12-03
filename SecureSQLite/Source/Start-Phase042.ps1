$ErrorActionPreference = 'Stop'
& (Join-Path $PSScriptRoot 'scripts\Build-Phase042.ps1')
& (Join-Path $PSScriptRoot 'Start-BrowserTest.ps1') -StartPage 'dist/phase042/SQLite_MinimalTest.html'
