param(
    [string]$StartPage = 'examples/browser/SQLCipher_IntegrationTest.html',
    [switch]$NoBrowser
)

$ErrorActionPreference = 'Stop'

$root = [System.IO.Path]::GetFullPath($PSScriptRoot)
$rootPrefix = $root.TrimEnd('\') + '\'
$url = 'http://127.0.0.1:41731/'
$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add($url)

try {
    $listener.Start()
} catch {
    throw "Lokaler Testserver konnte nicht auf 127.0.0.1:41731 starten: $($_.Exception.Message)"
}

if (-not $NoBrowser) {
    $edge = Get-Command msedge.exe -ErrorAction SilentlyContinue
    if ($edge) {
        Start-Process $edge.Source -ArgumentList ($url + $StartPage)
    } else {
        $edgePath = Join-Path ${env:ProgramFiles(x86)} 'Microsoft\Edge\Application\msedge.exe'
        if (-not (Test-Path $edgePath)) {
            $listener.Stop()
            throw 'Microsoft Edge wurde nicht gefunden. Bitte installieren oder manuell starten.'
        }
        Start-Process $edgePath -ArgumentList ($url + $StartPage)
    }
}

Write-Host "Testseite: $($url)$StartPage"
Write-Host 'Server ist nur an 127.0.0.1 gebunden. Mit Ctrl+C beenden.'

try {
    while ($listener.IsListening) {
        $context = $listener.GetContext()
        $response = $context.Response
        try {
            $relative = [Uri]::UnescapeDataString($context.Request.Url.AbsolutePath.TrimStart('/'))
            if ([string]::IsNullOrWhiteSpace($relative)) {
                $relative = 'examples/browser/SQLCipher_IntegrationTest.html'
            }
            $path = [System.IO.Path]::GetFullPath((Join-Path $root $relative))
            if (-not $path.StartsWith($rootPrefix, [StringComparison]::OrdinalIgnoreCase) -or
                -not (Test-Path -LiteralPath $path -PathType Leaf)) {
                $response.StatusCode = 404
                $bytes = [Text.Encoding]::UTF8.GetBytes('Not found')
            } else {
                $extension = [System.IO.Path]::GetExtension($path).ToLowerInvariant()
                switch ($extension) {
                    '.html' { $response.ContentType = 'text/html; charset=utf-8' }
                    '.js'   { $response.ContentType = 'text/javascript; charset=utf-8' }
                    '.mjs'  { $response.ContentType = 'text/javascript; charset=utf-8' }
                    '.wasm' { $response.ContentType = 'application/wasm' }
                    '.json' { $response.ContentType = 'application/json; charset=utf-8' }
                    '.css'  { $response.ContentType = 'text/css; charset=utf-8' }
                    default { $response.ContentType = 'application/octet-stream' }
                }
                $bytes = [System.IO.File]::ReadAllBytes($path)
            }
            $response.ContentLength64 = $bytes.Length
            $response.OutputStream.Write($bytes, 0, $bytes.Length)
        } finally {
            $response.Close()
        }
    }
} finally {
    $listener.Stop()
    $listener.Close()
}
