$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$compiler = 'C:\Program Files (x86)\SpiderBasic\Compilers\sbcompiler.exe'
$runtime = 'C:\Program Files (x86)\SpiderBasic\Libraries\javascript'
$output = Join-Path $root 'dist\phase0442a6b-spiderbasic'
$html = Join-Path $output 'Phase0442a6b_SpiderBasicIntegrationTest.html'
$javascript = 'Phase0442a6b_SpiderBasicIntegrationTest.js'
$source = Join-Path $root 'examples\spiderbasic\Phase0442a6b_SpiderBasicIntegrationTest.sb'
$bridge = Join-Path $root 'examples\spiderbasic\phase0442a6b-spiderbasic-bridge.js'
$candidate = Join-Path $root 'dist\phase0442a5\sqlcipher.mjs'

foreach ($required in @($compiler, $runtime, $source, $bridge, $candidate)) {
    if (-not (Test-Path -LiteralPath $required)) { throw "Required SpiderBasic test input is missing: $required" }
}
if (Test-Path -LiteralPath $output) {
    throw "Refusing to overwrite an existing test output directory: $output"
}
New-Item -ItemType Directory -Path $output | Out-Null

& $compiler $source /OUTPUT $html /JAVASCRIPT $javascript /LIBRARYPATH 'libraries/javascript/'
if ($LASTEXITCODE -ne 0) { throw "SpiderBasic integration test compilation failed: $LASTEXITCODE" }

$content = [IO.File]::ReadAllText($html)
$marker = "<script type=`"text/javascript`" src=`"$javascript?"
if (-not $content.Contains($marker)) { throw 'Compiled JavaScript insertion point is missing.' }
$content = $content.Replace(
    $marker,
    "<script type=`"text/javascript`" src=`"phase0442a6b-spiderbasic-bridge.js`"></script>`r`n$marker"
)
$bodyEnd = '</body>'
if (-not $content.Contains($bodyEnd)) { throw 'Compiled HTML body end marker is missing.' }
$content = $content.Replace($bodyEnd, '<pre id="report" hidden></pre>' + $bodyEnd)
[IO.File]::WriteAllText($html, $content, [Text.UTF8Encoding]::new($false))

New-Item -ItemType Directory -Path (Join-Path $output 'libraries') | Out-Null
Copy-Item -LiteralPath $runtime -Destination (Join-Path $output 'libraries') -Recurse
Copy-Item -LiteralPath $bridge -Destination $output

$sha = [Security.Cryptography.SHA256]::Create()
try {
    $stream = [IO.File]::OpenRead($candidate)
    try { $hash = [BitConverter]::ToString($sha.ComputeHash($stream)).Replace('-', '').ToLowerInvariant() }
    finally { $stream.Dispose() }
} finally {
    $sha.Dispose()
}
if ($hash -ne 'debff2e5f46fe5ba94273a04d27f8e9de6681a751eaf108acc772af65d3043b3') {
    throw "Unexpected Phase .5 candidate hash: $hash"
}
Write-Host "SpiderBasic Phase .6b test built: $html"
Write-Host "Candidate SHA-256: $hash"
