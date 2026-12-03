$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$compiler = 'C:\Program Files (x86)\SpiderBasic\Compilers\sbcompiler.exe'
$runtime = 'C:\Program Files (x86)\SpiderBasic\Libraries\javascript'
$output = Join-Path $root 'dist\phase050'
$source = Join-Path $root 'examples\spiderbasic\Phase050_IntegrationTest.sb'
$candidate = Join-Path $root 'dist\phase0443_5\sqlcipher.mjs'
$expectedCandidateHash = '57522152F9C1A0094346599F4301A4A16197B82551068F59A3949FC658B5013F'
$bridgeScript = 'secure-sqlite/src/phase050/secure-sqlite-bridge.js'
$javascript = 'Phase050_IntegrationTest.js'
$html = Join-Path $output 'Phase050_IntegrationTest.html'

foreach ($required in @($compiler, $runtime, $source, $candidate)) {
    if (-not (Test-Path -LiteralPath $required)) { throw "Required input is missing: $required" }
}
$hash = (Get-FileHash -Algorithm SHA256 -LiteralPath $candidate).Hash
if ($hash -ne $expectedCandidateHash) { throw "Unexpected SQLCipher JavaScript hash: $hash" }
if (Test-Path -LiteralPath $output) {
    Remove-Item -LiteralPath $output -Recurse -Force
}
New-Item -ItemType Directory -Path $output | Out-Null

& $compiler $source /OUTPUT $html /JAVASCRIPT $javascript /LIBRARYPATH 'libraries/javascript/'
if ($LASTEXITCODE -ne 0) { throw "SpiderBasic compilation failed: $LASTEXITCODE" }

$content = [IO.File]::ReadAllText($html)
$marker = "<script type=`"text/javascript`" src=`"${javascript}?"
if (-not $content.Contains($marker)) { throw 'Compiled JavaScript insertion point is missing.' }
$content = $content.Replace($marker, "<script type=`"text/javascript`" src=`"$bridgeScript`"></script>`r`n$marker")
[IO.File]::WriteAllText($html, $content, [Text.UTF8Encoding]::new($false))

New-Item -ItemType Directory -Path (Join-Path $output 'libraries') | Out-Null
Copy-Item -LiteralPath $runtime -Destination (Join-Path $output 'libraries') -Recurse

# Copy exactly the static import closure of the runtime module, preserving the relative layout.
$entry = [IO.Path]::GetFullPath((Join-Path $root 'src\phase050\secure-sqlite-runtime.mjs'))
$pending = [System.Collections.Generic.Queue[string]]::new()
$closure = [System.Collections.Generic.HashSet[string]]::new()
$pending.Enqueue($entry)
while ($pending.Count -gt 0) {
    $file = $pending.Dequeue()
    if (-not $closure.Add($file)) { continue }
    if (-not (Test-Path -LiteralPath $file)) { throw "Missing module in import closure: $file" }
    foreach ($match in [regex]::Matches([IO.File]::ReadAllText($file), "from '(\.[^']+)'")) {
        $pending.Enqueue([IO.Path]::GetFullPath((Join-Path (Split-Path $file) $match.Groups[1].Value)))
    }
}
foreach ($file in $closure) {
    if ($file.Equals($candidate, [StringComparison]::OrdinalIgnoreCase)) { continue }
    if (-not $file.StartsWith($root + '\', [StringComparison]::OrdinalIgnoreCase)) { throw "Module outside project: $file" }
    $relativePath = $file.Substring($root.Length + 1)
    $destination = Join-Path $output "secure-sqlite\$relativePath"
    New-Item -ItemType Directory -Path (Split-Path $destination) -Force | Out-Null
    Copy-Item -LiteralPath $file -Destination $destination
}
Copy-Item -LiteralPath (Join-Path $root 'src\phase050\secure-sqlite-bridge.js') -Destination (Join-Path $output 'secure-sqlite\src\phase050')
$candidateDestination = Join-Path $output 'secure-sqlite\dist\phase0443_5'
New-Item -ItemType Directory -Path $candidateDestination -Force | Out-Null
Copy-Item -LiteralPath $candidate -Destination $candidateDestination
$copiedHash = (Get-FileHash -Algorithm SHA256 -LiteralPath (Join-Path $candidateDestination 'sqlcipher.mjs')).Hash
if ($copiedHash -ne $expectedCandidateHash) { throw "Copied SQLCipher JavaScript hash differs: $copiedHash" }

Write-Host "SpiderBasic Phase 0.5.0 test application built: $html ($($closure.Count) ES modules)"
Write-Host "SQLCipher JavaScript SHA-256: $copiedHash"
