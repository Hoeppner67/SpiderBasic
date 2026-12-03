$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$projectRoot = Split-Path -Parent $root
$releaseRoot = Join-Path $root 'dist\phase090\rc1'
$builtPackage = Join-Path $root 'dist\phase051\package'
$packageParent = Join-Path $releaseRoot 'package'
$packageRoot = Join-Path $packageParent 'SecureSQLite'
$zipPath = Join-Path $releaseRoot 'SecureSQLite-0.9.0-rc.1.zip'
$extractRoot = Join-Path $releaseRoot 'fresh-extracted'
$smokeWebsite = Join-Path $releaseRoot 'package-smoke\Website'
$smokeResult = Join-Path $releaseRoot 'fresh-package-smoke.json'
$compiler = 'C:\Program Files (x86)\SpiderBasic\Compilers\sbcompiler.exe'
$runtime = 'C:\Program Files (x86)\SpiderBasic\Libraries\javascript'
$candidate = Join-Path $root 'dist\phase0443_5\sqlcipher.mjs'
$edgeResultPath = Join-Path $releaseRoot 'edge-notes-result.json'
$node = (Get-Command node -ErrorAction Stop).Source

foreach ($required in @(
    $releaseRoot, $builtPackage, $compiler, $runtime, $candidate, $edgeResultPath,
    (Join-Path $projectRoot 'VERSION'),
    (Join-Path $root 'docs\Phase090_ReleaseNotes.md'),
    (Join-Path $root 'docs\Phase090_TestReport.md'),
    (Join-Path $root 'docs\Phase090_SecurityReview.md')
)) {
    if (-not (Test-Path -LiteralPath $required)) { throw "Required release input is missing: $required" }
}
$edgeResult = Get-Content -LiteralPath $edgeResultPath -Raw | ConvertFrom-Json
if ($edgeResult.status -ne 'PASS' -or $edgeResult.tests.Count -ne 29) {
    throw 'The Microsoft Edge Notes validation is not a complete 29/29 PASS.'
}
foreach ($output in @($packageParent, $zipPath, $extractRoot, $smokeWebsite, $smokeResult)) {
    if (Test-Path -LiteralPath $output) { throw "Refusing to overwrite existing release output: $output" }
}

New-Item -ItemType Directory -Path $packageRoot -Force | Out-Null
Copy-Item -Path (Join-Path $builtPackage '*') -Destination $packageRoot -Recurse -Force
Copy-Item -LiteralPath (Join-Path $projectRoot 'VERSION') -Destination $packageRoot

$manifest = [ordered]@{
    version = '0.9.0-rc.1'
    status = 'isolated release candidate; not production-approved'
    syntheticDataOnly = $true
    builtUtc = [DateTime]::UtcNow.ToString('o')
    runtime = [ordered]@{
        sqlCipher = '4.20.0 community'
        sqlite = '3.54.1'
        opensslProvider = '3.5.9'
        sqlCipherJavaScriptSha256 = '57522152F9C1A0094346599F4301A4A16197B82551068F59A3949FC658B5013F'
        embeddedWasmSha256 = '29F23A15901BE98F9A42731EA42D9D903A89DA9FFE8858C5A27F4311E9801A44'
    }
    validation = [ordered]@{
        node = '107/107 PASS'
        spiderBasic = 'SpiderBasic 4.00 build PASS'
        notesEdge = "29/29 PASS; Microsoft Edge $($edgeResult.browserVersion)"
        freshArchiveSmoke = 'Final ZIP extracted, packaged Basic example compiled and passed on Microsoft Edge'
        reusedCoreEdgeEvidence = 'Summarized in docs/Phase090_TestReport.md'
    }
}
$manifestPath = Join-Path $releaseRoot 'RELEASE-MANIFEST.json'
[IO.File]::WriteAllText(
    $manifestPath,
    ($manifest | ConvertTo-Json -Depth 8) + "`n",
    [Text.UTF8Encoding]::new($false)
)

$sumLines = Get-ChildItem -LiteralPath $packageRoot -Recurse -File |
    Where-Object { $_.Name -ne 'SHA256SUMS.txt' } |
    Sort-Object { $_.FullName.Substring($packageRoot.Length + 1) } |
    ForEach-Object {
        $relative = $_.FullName.Substring($packageRoot.Length + 1).Replace('\', '/')
        "$((Get-FileHash -Algorithm SHA256 -LiteralPath $_.FullName).Hash.ToLowerInvariant())  $relative"
    }
[IO.File]::WriteAllLines((Join-Path $packageRoot 'SHA256SUMS.txt'), $sumLines, [Text.UTF8Encoding]::new($false))

Compress-Archive -Path (Join-Path $packageParent '*') -DestinationPath $zipPath -CompressionLevel Optimal
Expand-Archive -LiteralPath $zipPath -DestinationPath $extractRoot
$extractedPackage = Join-Path $extractRoot 'SecureSQLite'
$extractedCipher = Join-Path $extractedPackage 'secure-sqlite\dist\phase0443_5\sqlcipher.js'
& $node (Join-Path $PSScriptRoot 'Check-Phase051Hashes.mjs') $candidate $extractedCipher
if ($LASTEXITCODE -ne 0) { throw 'Freshly extracted package SQLCipher/WASM hashes did not verify.' }

$smokeSource = Join-Path $extractedPackage 'examples\spiderbasic\SecureSQLite_Basic.sb'
$smokeHtml = Join-Path $smokeWebsite 'SecureSQLite_Basic.html'
$smokeLibraries = Join-Path $smokeWebsite 'libraries\javascript'
New-Item -ItemType Directory -Path $smokeLibraries -Force | Out-Null
Copy-Item -Path (Join-Path $runtime '*') -Destination $smokeLibraries -Recurse -Force
Copy-Item -LiteralPath (Join-Path $extractedPackage 'secure-sqlite') -Destination (Join-Path $smokeWebsite 'secure-sqlite') -Recurse -Force
& $compiler $smokeSource /OUTPUT $smokeHtml /JAVASCRIPT 'SecureSQLite_Basic.js' /LIBRARYPATH 'libraries/javascript/'
if ($LASTEXITCODE -ne 0) { throw 'The freshly extracted package example did not compile.' }
& $node (Join-Path $root 'tests\phase090-package-smoke.mjs') $smokeWebsite $smokeResult
if ($LASTEXITCODE -ne 0) { throw 'The freshly extracted package Edge smoke test failed.' }

$smoke = Get-Content -LiteralPath $smokeResult -Raw | ConvertFrom-Json
if ($smoke.status -ne 'PASS') { throw 'The freshly extracted package did not pass its browser smoke test.' }
$externalChecksums = @(
    "$((Get-FileHash -Algorithm SHA256 -LiteralPath $zipPath).Hash.ToLowerInvariant())  SecureSQLite-0.9.0-rc.1.zip",
    "$((Get-FileHash -Algorithm SHA256 -LiteralPath (Join-Path $packageRoot 'SHA256SUMS.txt')).Hash.ToLowerInvariant())  package/SecureSQLite/SHA256SUMS.txt"
)
[IO.File]::WriteAllLines((Join-Path $releaseRoot 'SHA256SUMS.txt'), $externalChecksums, [Text.UTF8Encoding]::new($false))

Write-Host "Release ZIP: $zipPath"
Write-Host "Fresh archive smoke: $($smoke.status) on Microsoft Edge $($smoke.browserVersion)"
Write-Host "External checksums: $(Join-Path $releaseRoot 'SHA256SUMS.txt')"
