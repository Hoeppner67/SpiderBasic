# Copyright (c) 2026 Thorsten Hoeppner
# SpiderBasic Module License (SBML) 1.0
# SPDX-License-Identifier: LicenseRef-SBML-1.0
# Commercial and non-commercial use permitted; standalone resale prohibited.
# See LICENSE for full terms. Contact: Thorsten.Hoeppner@mailbox.org

[CmdletBinding()]
param(
  [ValidateSet('Start', 'SetVersion', 'Offline', 'Online', 'Stop', 'Serve')]
  [string]$Action = 'Start',
  [ValidateSet('100', '101', 'failed', 'recovery')]
  [string]$Version = '100',
  [int]$Port = 0,
  [string]$RunId = '',
  [string]$TestRoot = (Join-Path $env:TEMP 'PWA-Phase71-Test'),
  [string]$EdgeProfilePath = (Join-Path $env:TEMP 'PWA-Phase71-EdgeProfile'),
  [string]$EdgePath = (Join-Path ${env:ProgramFiles(x86)} 'Microsoft\Edge\Application\msedge.exe')
)

$ErrorActionPreference = 'Stop'
$TestRoot = [IO.Path]::GetFullPath($TestRoot)
$ScriptPath = [IO.Path]::GetFullPath($PSCommandPath)
$EdgeProfilePath = [IO.Path]::GetFullPath($EdgeProfilePath)
$EdgePath = [IO.Path]::GetFullPath($EdgePath)
$MetadataPath = Join-Path $TestRoot '.phase71-server.json'
$StatePath = Join-Path $TestRoot '.phase71-state.json'
$VersionRoots = @{
  '100' = Join-Path $TestRoot 'PWA-Export'
  '101' = Join-Path $TestRoot 'PWA-Export-101'
  'failed' = Join-Path $TestRoot 'PWA-Export-Failed'
  'recovery' = Join-Path $TestRoot 'PWA-Export-Recovery'
}

function Write-JsonFile([string]$Path, $Value) {
  $temporaryPath = $Path + '.' + [Guid]::NewGuid().ToString('N') + '.tmp'
  $json = ConvertTo-Json -InputObject $Value -Compress
  [IO.File]::WriteAllText($temporaryPath, $json, (New-Object Text.UTF8Encoding($false)))
  Move-Item -LiteralPath $temporaryPath -Destination $Path -Force
}

function Read-Metadata {
  if (-not (Test-Path -LiteralPath $MetadataPath -PathType Leaf)) { return $null }
  return (Get-Content -LiteralPath $MetadataPath -Raw | ConvertFrom-Json)
}

function Test-OwnedServer($Metadata) {
  if (-not $Metadata -or -not $Metadata.pid -or -not $Metadata.runId) { return $false }
  $process = Get-CimInstance Win32_Process -Filter "ProcessId=$($Metadata.pid)"
  if (-not $process) { return $false }
  return $process.CommandLine -and
    $process.CommandLine.IndexOf($ScriptPath, [StringComparison]::OrdinalIgnoreCase) -ge 0 -and
    $process.CommandLine.IndexOf("-RunId $($Metadata.runId)", [StringComparison]::OrdinalIgnoreCase) -ge 0 -and
    $process.CommandLine.IndexOf('-Action Serve', [StringComparison]::OrdinalIgnoreCase) -ge 0
}

function Write-State([string]$SelectedVersion, [string]$Mode) {
  if (-not $VersionRoots.ContainsKey($SelectedVersion)) {
    throw "Unbekannte Testversion: $SelectedVersion"
  }
  if (-not (Test-Path -LiteralPath $VersionRoots[$SelectedVersion] -PathType Container)) {
    throw "Testexport fehlt: $($VersionRoots[$SelectedVersion])"
  }
  Write-JsonFile $StatePath ([ordered]@{ version = $SelectedVersion; mode = $Mode })
}

function Get-FreeLoopbackPort {
  $probe = [Net.Sockets.TcpListener]::new([Net.IPAddress]::Loopback, 0)
  try {
    $probe.Start()
    return $probe.LocalEndpoint.Port
  } finally {
    $probe.Stop()
  }
}

function Send-ControlRequest([string]$Path, $Metadata) {
  $request = [Net.HttpWebRequest]::Create("http://127.0.0.1:$($Metadata.port)$Path")
  $request.Proxy = $null
  $request.Timeout = 3000
  $response = $request.GetResponse()
  try {
    $reader = New-Object IO.StreamReader($response.GetResponseStream())
    try { return $reader.ReadToEnd() } finally { $reader.Dispose() }
  } finally {
    $response.Dispose()
  }
}

switch ($Action) {
  'Start' {
    if (-not (Test-Path -LiteralPath $EdgePath -PathType Leaf)) {
      throw "Microsoft Edge wurde am erwarteten Pfad nicht gefunden: $EdgePath"
    }
    if (-not (Test-Path -LiteralPath $EdgeProfilePath -PathType Container)) {
      throw "Das isolierte Edge-Profil wurde nicht gefunden: $EdgeProfilePath"
    }
    foreach ($name in '100', '101', 'failed', 'recovery') {
      $root = $VersionRoots[$name]
      if (-not (Test-Path -LiteralPath (Join-Path $root 'index.html') -PathType Leaf) -or
          -not (Test-Path -LiteralPath (Join-Path $root 'sw.js') -PathType Leaf) -or
          -not (Test-Path -LiteralPath (Join-Path $root 'pwa-register.js') -PathType Leaf)) {
        throw "Erforderliche PWA-Datei fehlt im Testexport: $root"
      }
    }

    $metadata = Read-Metadata
    if ($metadata) {
      if (Test-OwnedServer $metadata) {
        $health = Send-ControlRequest "/__phase71_health?run=$($metadata.runId)" $metadata | ConvertFrom-Json
        if ($health.runId -ne $metadata.runId) { throw 'Der vorhandene Testserver konnte nicht eindeutig verifiziert werden.' }
        Write-Output "Testserver laeuft: http://127.0.0.1:$($metadata.port)/index.html"
        Write-Output "Version: $($health.version); Modus: $($health.mode)"
        return
      }
      if (Get-CimInstance Win32_Process -Filter "ProcessId=$($metadata.pid)") {
        throw "Metadatendatei verweist auf einen nicht verifizierten Prozess (PID $($metadata.pid)); kein Prozess wurde beendet."
      }
      Remove-Item -LiteralPath $MetadataPath
    }

    $RunId = [Guid]::NewGuid().ToString('N')
    Write-State '100' 'online'
    $started = $false
    for ($attempt = 1; $attempt -le 12 -and -not $started; $attempt++) {
      $Port = Get-FreeLoopbackPort
      $stdout = Join-Path $TestRoot "phase71-server-$RunId.out.log"
      $stderr = Join-Path $TestRoot "phase71-server-$RunId.host-stderr.log"
      $arguments = '-NoProfile -ExecutionPolicy Bypass -File "{0}" -Action Serve -Port {1} -RunId {2} -TestRoot "{3}"' -f $ScriptPath, $Port, $RunId, $TestRoot
      $process = Start-Process -FilePath (Get-Process -Id $PID).Path -ArgumentList $arguments -WindowStyle Hidden -PassThru -RedirectStandardOutput $stdout -RedirectStandardError $stderr
      $deadline = [DateTime]::UtcNow.AddSeconds(8)
      while ([DateTime]::UtcNow -lt $deadline) {
        Start-Sleep -Milliseconds 200
        if (Test-Path -LiteralPath $MetadataPath -PathType Leaf) {
          $candidate = Read-Metadata
          if ($candidate.runId -eq $RunId -and $candidate.pid -eq $process.Id) {
            try {
              $health = Send-ControlRequest "/__phase71_health?run=$RunId" $candidate | ConvertFrom-Json
              if ($health.runId -eq $RunId) {
                $metadata = $candidate
                $started = $true
                break
              }
            } catch [Net.WebException] {
              Start-Sleep -Milliseconds 200
            }
          }
        }
        if ($process.HasExited) { break }
      }
      if (-not $started -and -not $process.HasExited) {
        $serverCandidate = [pscustomobject]@{ pid = $process.Id; runId = $RunId }
        if (Test-OwnedServer $serverCandidate) {
          Stop-Process -Id $process.Id
          Wait-Process -Id $process.Id -Timeout 3 -ErrorAction SilentlyContinue
        }
      }
      if (-not $started -and (Test-Path -LiteralPath $MetadataPath -PathType Leaf)) {
        $candidate = Read-Metadata
        if ($candidate.runId -eq $RunId) { Remove-Item -LiteralPath $MetadataPath }
      }
    }
    if (-not $started) {
      $lastError = @(
        (Join-Path $TestRoot "phase71-server-$RunId.host-stderr.log"),
        (Join-Path $TestRoot "phase71-server-$RunId.err.log")
      ) | Where-Object { Test-Path -LiteralPath $_ -PathType Leaf } |
        ForEach-Object { Get-Content -LiteralPath $_ -Raw }
      throw "Der Testserver konnte nach 12 Portversuchen nicht starten. $lastError"
    }
    Write-Output "Testserver bereit: http://127.0.0.1:$($metadata.port)/index.html"
    Write-Output "Ausgangsversion: 1.0.0; Modus: online; Server-PID: $($metadata.pid)"
    Write-Output "Isoliertes Edge-Profil: $EdgeProfilePath"
  }
  'SetVersion' {
    $metadata = Read-Metadata
    if (-not (Test-OwnedServer $metadata)) { throw 'Kein eindeutig verifizierter Phase-7.1-Testserver laeuft.' }
    Write-State $Version 'online'
    Write-Output "Inhalt umgestellt auf Version $Version; Origin bleibt http://127.0.0.1:$($metadata.port)/"
  }
  'Offline' {
    $metadata = Read-Metadata
    if (-not (Test-OwnedServer $metadata)) { throw 'Kein eindeutig verifizierter Phase-7.1-Testserver laeuft.' }
    $current = Get-Content -LiteralPath $StatePath -Raw | ConvertFrom-Json
    Write-State $current.version 'offline'
    Write-Output "Nur die Test-Origin liefert jetzt keine App-Antworten: http://127.0.0.1:$($metadata.port)/"
    Write-Output 'Die globale Netzwerkverbindung und andere Origins bleiben unveraendert.'
  }
  'Online' {
    $metadata = Read-Metadata
    if (-not (Test-OwnedServer $metadata)) { throw 'Kein eindeutig verifizierter Phase-7.1-Testserver laeuft.' }
    $current = Get-Content -LiteralPath $StatePath -Raw | ConvertFrom-Json
    Write-State $current.version 'online'
    Write-Output "Test-Origin wieder online: http://127.0.0.1:$($metadata.port)/"
  }
  'Stop' {
    $metadata = Read-Metadata
    if (-not $metadata) { Write-Output 'Kein Phase-7.1-Testserver verzeichnet.'; return }
    if (-not (Test-OwnedServer $metadata)) {
      if (Get-CimInstance Win32_Process -Filter "ProcessId=$($metadata.pid)") {
        throw "PID $($metadata.pid) stimmt nicht eindeutig mit dem eigenen Testserver ueberein; kein Prozess wurde beendet."
      }
      Remove-Item -LiteralPath $MetadataPath
      Write-Output 'Der verzeichnete Serverprozess laeuft nicht mehr; Metadaten bereinigt.'
      return
    }
    try {
      Send-ControlRequest "/__phase71_stop?run=$($metadata.runId)" $metadata | Out-Null
    } catch [Net.WebException] {
      if (-not (Test-OwnedServer $metadata)) {
        Write-Output 'Der eigene Testserver wurde beendet.'
        return
      }
      throw
    }
    $deadline = [DateTime]::UtcNow.AddSeconds(5)
    do {
      Start-Sleep -Milliseconds 100
      $stillOwned = Test-OwnedServer $metadata
    } while ($stillOwned -and [DateTime]::UtcNow -lt $deadline)
    if ($stillOwned) { throw "Der eigene Testserver (PID $($metadata.pid)) hat nicht kontrolliert beendet." }
    Write-Output 'Der eigene Testserver wurde kontrolliert beendet.'
  }
  'Serve' {
    if ($Port -lt 1024 -or $Port -gt 65535 -or $RunId -notmatch '^[a-f0-9]{32}$') {
      throw 'Ungueltige interne Serverparameter.'
    }
    $listener = [Net.HttpListener]::new()
    $listener.Prefixes.Add("http://127.0.0.1:$Port/")
    $listener.Start()
    Write-JsonFile $MetadataPath ([ordered]@{ pid = $PID; port = $Port; runId = $RunId; scriptPath = $ScriptPath })
    $errorLog = Join-Path $TestRoot "phase71-server-$RunId.err.log"
    try {
      while ($listener.IsListening) {
        try { $context = $listener.GetContext() }
        catch [Net.HttpListenerException] { break }
        try {
          $requestPath = $context.Request.Url.AbsolutePath
          if ($requestPath -eq '/__phase71_health') {
            $queryRun = $context.Request.QueryString['run']
            if ($queryRun -ne $RunId) {
              $context.Response.StatusCode = 403
              $context.Response.Close()
              continue
            }
            $currentState = Get-Content -LiteralPath $StatePath -Raw | ConvertFrom-Json
            $body = ConvertTo-Json -InputObject ([ordered]@{ runId = $RunId; version = $currentState.version; mode = $currentState.mode }) -Compress
            $bytes = [Text.Encoding]::UTF8.GetBytes($body)
            $context.Response.StatusCode = 200
            $context.Response.ContentType = 'application/json; charset=utf-8'
            $context.Response.ContentLength64 = $bytes.Length
            $context.Response.OutputStream.Write($bytes, 0, $bytes.Length)
            $context.Response.Close()
            continue
          }
          if ($requestPath -eq '/__phase71_stop') {
            if ($context.Request.QueryString['run'] -ne $RunId) {
              $context.Response.StatusCode = 403
              $context.Response.Close()
              continue
            }
            $context.Response.StatusCode = 200
            $context.Response.Close()
            break
          }
          if ($context.Request.HttpMethod -notin @('GET', 'HEAD')) {
            $context.Response.StatusCode = 405
            $context.Response.Close()
            continue
          }
          $currentState = Get-Content -LiteralPath $StatePath -Raw | ConvertFrom-Json
          if ($currentState.mode -eq 'offline') {
            $context.Response.Abort()
            continue
          }
          $root = [IO.Path]::GetFullPath($VersionRoots[[string]$currentState.version])
          $relativePath = [Uri]::UnescapeDataString($requestPath).TrimStart('/')
          if ([string]::IsNullOrWhiteSpace($relativePath)) { $relativePath = 'index.html' }
          $filePath = [IO.Path]::GetFullPath((Join-Path $root $relativePath))
          if (-not $filePath.StartsWith($root.TrimEnd('\') + '\', [StringComparison]::OrdinalIgnoreCase)) {
            $context.Response.StatusCode = 403
            $context.Response.Close()
            continue
          }
          if (-not (Test-Path -LiteralPath $filePath -PathType Leaf)) {
            $context.Response.StatusCode = 404
            $context.Response.Close()
            continue
          }
          $contentType = switch ([IO.Path]::GetExtension($filePath).ToLowerInvariant()) {
            '.html' { 'text/html; charset=utf-8' }
            '.js' { 'text/javascript; charset=utf-8' }
            '.css' { 'text/css; charset=utf-8' }
            '.json' { 'application/json; charset=utf-8' }
            '.webmanifest' { 'application/manifest+json; charset=utf-8' }
            '.png' { 'image/png' }
            '.svg' { 'image/svg+xml' }
            '.ico' { 'image/x-icon' }
            '.txt' { 'text/plain; charset=utf-8' }
            default { 'application/octet-stream' }
          }
          $bytes = [IO.File]::ReadAllBytes($filePath)
          $context.Response.StatusCode = 200
          $context.Response.ContentType = $contentType
          $context.Response.Headers['Cache-Control'] = 'no-store'
          $context.Response.ContentLength64 = $bytes.Length
          if ($context.Request.HttpMethod -eq 'GET') {
            $context.Response.OutputStream.Write($bytes, 0, $bytes.Length)
          }
          $context.Response.Close()
        } catch {
          [IO.File]::AppendAllText($errorLog, "$(Get-Date -Format o) $($_.Exception.ToString())`r`n", (New-Object Text.UTF8Encoding($false)))
          try { $context.Response.StatusCode = 500; $context.Response.Close() } catch { $context.Response.Abort() }
        }
      }
    } finally {
      $listener.Stop()
      $listener.Close()
      $metadata = Read-Metadata
      if ($metadata -and $metadata.runId -eq $RunId -and $metadata.pid -eq $PID) {
        Remove-Item -LiteralPath $MetadataPath
      }
    }
  }
}
