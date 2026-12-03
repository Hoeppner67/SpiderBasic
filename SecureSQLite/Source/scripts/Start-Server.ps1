param(
    [int]$Port = 8060,
    [string]$WebsitePath
)

# Minimal local web server for the compiled test website built by Build-Website.ps1
# (default: Source\dist\notes\Website). Serves only that directory on 127.0.0.1.
# The page must be loaded through HTTP(S), not as a file: URL.
$ErrorActionPreference = 'Stop'
if (-not $WebsitePath) { $WebsitePath = Join-Path $PSScriptRoot '..\dist\notes\Website' }
$website = [IO.Path]::GetFullPath($WebsitePath)
if (-not (Test-Path -LiteralPath (Join-Path $website 'SecureSQLite_Notes.html'))) {
    throw "$website\SecureSQLite_Notes.html is missing. Run .\Build-Website.ps1 first."
}

$mime = @{
    '.html' = 'text/html; charset=utf-8'; '.js' = 'text/javascript; charset=utf-8'; '.mjs' = 'text/javascript; charset=utf-8'
    '.css' = 'text/css; charset=utf-8'; '.wasm' = 'application/wasm'; '.json' = 'application/json'
    '.png' = 'image/png'; '.svg' = 'image/svg+xml'; '.woff' = 'font/woff'; '.woff2' = 'font/woff2'; '.ttf' = 'font/ttf'
}
$listener = [Net.HttpListener]::new()
$listener.Prefixes.Add("http://127.0.0.1:$Port/")
$listener.Start()
Write-Host "SecureSQLite Notizen: http://127.0.0.1:$Port/SecureSQLite_Notes.html  (Strg+C beendet den Server)"
try {
    while ($listener.IsListening) {
        $context = $listener.GetContext()
        $response = $context.Response
        try {
            $relative = [Uri]::UnescapeDataString($context.Request.Url.AbsolutePath).TrimStart('/')
            if ($relative -eq '') { $relative = 'SecureSQLite_Notes.html' }
            $path = [IO.Path]::GetFullPath((Join-Path $website $relative))
            if (-not $path.StartsWith($website + [IO.Path]::DirectorySeparatorChar, [StringComparison]::OrdinalIgnoreCase) -or -not (Test-Path -LiteralPath $path -PathType Leaf)) {
                $response.StatusCode = 404
            } else {
                $bytes = [IO.File]::ReadAllBytes($path)
                $type = $mime[[IO.Path]::GetExtension($path).ToLowerInvariant()]
                $response.ContentType = if ($type) { $type } else { 'application/octet-stream' }
                $response.ContentLength64 = $bytes.Length
                $response.OutputStream.Write($bytes, 0, $bytes.Length)
            }
        } catch {
            $response.StatusCode = 500
        } finally {
            $response.Close()
        }
    }
} finally {
    $listener.Stop()
}
