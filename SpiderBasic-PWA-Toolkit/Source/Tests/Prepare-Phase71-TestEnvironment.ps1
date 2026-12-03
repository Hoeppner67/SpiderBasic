# Prepare an isolated local PWA browser-acceptance environment.
# Copyright (c) 2026 Thorsten Hoeppner
# SpiderBasic Module License (SBML) 1.0
# SPDX-License-Identifier: LicenseRef-SBML-1.0
# Commercial and non-commercial use permitted; standalone resale prohibited.
# See LICENSE for full terms. Contact: Thorsten.Hoeppner@mailbox.org

param(
    [Parameter(Mandatory = $true)][string]$SpiderBasicCompiler,
    [Parameter(Mandatory = $true)][string]$Builder,
    [string]$WorkDirectory,
    [ValidateRange(1024, 65535)][int]$Port = 55396
)

$ErrorActionPreference = 'Stop'
$SpiderBasicCompiler = (Resolve-Path -LiteralPath $SpiderBasicCompiler).Path
$Builder = (Resolve-Path -LiteralPath $Builder).Path
if (-not $WorkDirectory) {
    $WorkDirectory = Join-Path ([IO.Path]::GetTempPath()) ('PWA-Phase71-' + [guid]::NewGuid().ToString('N'))
}
if (Test-Path -LiteralPath $WorkDirectory) { throw 'WorkDirectory must not already exist.' }
New-Item -ItemType Directory -Path $WorkDirectory | Out-Null
$work = (Resolve-Path -LiteralPath $WorkDirectory).Path
$projectRoot = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$profile = Join-Path $work 'EdgeProfile'
$export1 = Join-Path $work 'Export-1.0.0'
$export2 = Join-Path $work 'Export-1.0.1'
New-Item -ItemType Directory -Path $profile, $export1, $export2 | Out-Null

foreach ($export in $export1, $export2) {
    & $SpiderBasicCompiler (Join-Path $projectRoot 'Demo\PWA_ReloadPage.sb') --javascript (Join-Path $export 'app.js')
    if ($LASTEXITCODE -ne 0) { throw 'SpiderBasic test export compilation failed.' }
    Copy-Item -LiteralPath (Join-Path $projectRoot 'Demo\PWA_ReloadPage.sb') -Destination $export
}

$edge = Join-Path ${env:ProgramFiles(x86)} 'Microsoft\Edge\Application\msedge.exe'
$url = "http://127.0.0.1:$Port/"
$startScript = Join-Path $work 'Start-Phase71.ps1'
$serverScript = Join-Path $work 'Start-TestServer.ps1'
$stopScript = Join-Path $work 'Stop-TestEnvironment.ps1'
@"
`$ErrorActionPreference = 'Stop'
if (-not (Test-Path '$edge')) { throw 'Microsoft Edge executable not found.' }
Start-Process -FilePath '$edge' -ArgumentList '--user-data-dir="$profile"', '--new-window', '$url'
"@ | Set-Content -LiteralPath $startScript -Encoding utf8
@"
`$root = '$work'
`$listener = [Net.HttpListener]::new()
`$listener.Prefixes.Add('$url')
`$listener.Start()
try {
  while (`$listener.IsListening) {
    `$context = `$listener.GetContext()
    `$path = [Uri]::UnescapeDataString(`$context.Request.Url.AbsolutePath).TrimStart('/')
    if (`$path -eq '') { `$path = 'index.html' }
    `$candidate = [IO.Path]::GetFullPath((Join-Path `$root `$path))
    if (-not `$candidate.StartsWith((`$root.TrimEnd('\') + '\'), [StringComparison]::OrdinalIgnoreCase)) {
      `$context.Response.StatusCode = 403
      `$context.Response.Close()
      continue
    }
    if (-not (Test-Path -LiteralPath `$candidate -PathType Leaf)) {
      `$context.Response.StatusCode = 404
      `$context.Response.Close()
      continue
    }
    `$bytes = [IO.File]::ReadAllBytes(`$candidate)
    `$context.Response.StatusCode = 200
    if (`$candidate.EndsWith('.js')) { `$context.Response.ContentType = 'text/javascript' }
    elseif (`$candidate.EndsWith('.html')) { `$context.Response.ContentType = 'text/html' }
    `$context.Response.OutputStream.Write(`$bytes, 0, `$bytes.Length)
    `$context.Response.Close()
  }
} finally { `$listener.Stop() }
"@ | Set-Content -LiteralPath $serverScript -Encoding utf8
@"
Get-NetTCPConnection -State Listen -LocalAddress 127.0.0.1 -ErrorAction SilentlyContinue |
  Where-Object { `$_.LocalPort -eq $Port } |
  ForEach-Object { Stop-Process -Id `$_.OwningProcess -Force -ErrorAction SilentlyContinue }
"@ | Set-Content -LiteralPath $stopScript -Encoding utf8

$html = @'
<!doctype html>
<html><head><meta charset="utf-8"><title>PWA Phase 7.1 Test 1.0.0</title>
<meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body>
<h1>PWA Phase 7.1 Test 1.0.0</h1>
<input id="dirty" value="">
<button id="guard">Guard aktivieren</button>
<button id="reload">ReloadPage</button>
<pre id="status">Initialisierung</pre>
<script src="./app.js"></script>
<script>
function refresh(){const b=window.SpiderBasicPWABridge; status.textContent=JSON.stringify({
  bridge:!!b, supported:b&&b.supported(), dirty:b&&b.getDirtyGuard(),
  url:location.href, offlineReady:b&&b.offlineStatus()
},null,2)}
dirty.addEventListener('input',()=>window.SpiderBasicPWABridge?.setDirtyGuard(true));
guard.addEventListener('click',()=>window.SpiderBasicPWABridge?.setDirtyGuard(!window.SpiderBasicPWABridge?.getDirtyGuard()));
reload.addEventListener('click',()=>window.SpiderBasicPWABridge?.reloadPage());
window.addEventListener('load',()=>{window.SpiderBasicPWABridge?.initialize();refresh()});
setInterval(refresh,500);
</script>
</body></html>
'@
[IO.File]::WriteAllText((Join-Path $export1 'index.html'), $html, [Text.UTF8Encoding]::new($false))
[IO.File]::WriteAllText((Join-Path $export1 'test.txt'), 'synthetic phase71 resource', [Text.UTF8Encoding]::new($false))
[IO.File]::Copy((Join-Path $export1 'index.html'), (Join-Path $work 'index.html'), $true)

Write-Host "TEST_ROOT=$work"
Write-Host "EDGE_PROFILE=$profile"
Write-Host "TEST_URL=$url"
Write-Host "START_BROWSER=$startScript"
Write-Host "START_SERVER=$serverScript"
