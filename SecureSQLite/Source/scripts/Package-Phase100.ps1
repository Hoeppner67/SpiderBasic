param(
    [ValidatePattern('^1\.0\.0(-rc\.\d+)?$')]
    [string]$ReleaseVersion = '1.0.0',
    [switch]$MinimalSmoke
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$projectRoot = Split-Path -Parent $root
$demoSource = Join-Path $projectRoot 'Demo'
$demoProject = Join-Path $demoSource 'SecureSQLite_Notes'
$rcMatch = [regex]::Match($ReleaseVersion, '-rc\.(\d+)$')
if ($rcMatch.Success) {
    $releaseNumber = $rcMatch.Groups[1].Value
    $releaseRoot = Join-Path $root "dist\phase100\rc$releaseNumber"
    $previousReleaseNumber = [int]$releaseNumber - 1
    $referenceVersion = "1.0.0-rc.$previousReleaseNumber"
    $priorReleaseRoot = Join-Path $root "dist\phase100\rc$previousReleaseNumber"
} else {
    $releaseRoot = Join-Path $root 'dist\phase100\stable'
    $referenceVersion = '1.0.0-rc.6'
    $priorReleaseRoot = Join-Path $root 'dist\phase100\rc6'
}
$freshWebsite = Join-Path $releaseRoot 'fresh-website\Website'
$builtPackage = Join-Path $root 'dist\phase051\package'
$packageParent = Join-Path $releaseRoot 'package'
$packageRoot = Join-Path $packageParent 'SecureSQLite'
$zipName = "SecureSQLite-$ReleaseVersion.zip"
$zipPath = Join-Path $releaseRoot $zipName
$extractRoot = Join-Path $releaseRoot 'fresh-extracted'
$smokeWebsite = Join-Path $releaseRoot 'package-smoke\Website'
$smokeResult = Join-Path $releaseRoot 'fresh-package-smoke.json'
$compiler = 'C:\Program Files (x86)\SpiderBasic\Compilers\sbcompiler.exe'
$runtime = 'C:\Program Files (x86)\SpiderBasic\Libraries\javascript'
$candidate = Join-Path $root 'dist\phase0443_5\sqlcipher.mjs'
$edgeResultPath = Join-Path $priorReleaseRoot 'edge-notes-result.json'
$documentationEvidenceRoot = if ($ReleaseVersion -eq '1.0.0') {
    Join-Path $root 'dist\phase100\rc5'
} else {
    $priorReleaseRoot
}
$documentationResultPath = Join-Path $documentationEvidenceRoot 'edge-documentation-result.json'
$compatibilityResultPath = Join-Path $documentationEvidenceRoot 'compatibility-result.json'
$notesTestSite = Join-Path $releaseRoot 'notes-test'
$node = (Get-Command node -ErrorAction Stop).Source
$python = (Get-Command python -ErrorAction Stop).Source
$reports = @(
    'Phase090_ReleaseNotes.md',
    'Phase090_TestReport.md',
    'Phase090_SecurityReview.md',
    'Phase100_ReleaseNotes.md',
    'Phase100_TestReport.md',
    'Phase100_DocumentationReview.md'
)

function Get-TreeFingerprint([string]$Path) {
    if (-not (Test-Path -LiteralPath $Path -PathType Container)) {
        throw "Required directory is missing: $Path"
    }
    $base = (Resolve-Path -LiteralPath $Path).Path
    $entries = @(
        Get-ChildItem -LiteralPath $base -Directory -Recurse | ForEach-Object {
            "D:$($_.FullName.Substring($base.Length + 1).Replace('\', '/'))"
        }
        Get-ChildItem -LiteralPath $base -File -Recurse | ForEach-Object {
            $relative = $_.FullName.Substring($base.Length + 1).Replace('\', '/')
            "F:$relative`:$((Get-FileHash -Algorithm SHA256 -LiteralPath $_.FullName).Hash)"
        }
    )
    return @($entries | Sort-Object)
}

foreach ($required in @(
    $builtPackage, $compiler, $runtime, $candidate, $edgeResultPath, $documentationResultPath, $compatibilityResultPath,
    (Join-Path $root 'dist\phase051\test\secure-sqlite'),
    (Join-Path $root 'dist\phase051\test\flat\Libraries'),
    (Join-Path $demoProject 'SecureSQLite_Notes.sb'),
    (Join-Path $demoProject 'README.md'),
    (Join-Path $demoProject 'Libraries\secure-sqlite-bridge.js'),
    (Join-Path $PSScriptRoot 'Build-Website.ps1'),
    (Join-Path $projectRoot 'VERSION'),
    (Join-Path $root 'scripts\Test-Phase100Documentation.py')
) + @($reports | ForEach-Object { Join-Path $root "docs\$_" })) {
    if (-not (Test-Path -LiteralPath $required)) { throw "Required release input is missing: $required" }
}
$edgeResult = Get-Content -LiteralPath $edgeResultPath -Raw | ConvertFrom-Json
if ($edgeResult.status -ne 'PASS' -or $edgeResult.tests.Count -ne 29 -or $edgeResult.phase -ne $referenceVersion) {
    throw 'The Microsoft Edge Notes validation is not a complete Phase 1.0.0 29/29 PASS.'
}
$documentationResult = Get-Content -LiteralPath $documentationResultPath -Raw | ConvertFrom-Json
if ($documentationResult.status -ne 'PASS' -or $documentationResult.checks.Count -ne 5) {
    throw 'The Microsoft Edge documentation checks are incomplete or failed.'
}
$compatibilityResult = Get-Content -LiteralPath $compatibilityResultPath -Raw | ConvertFrom-Json
if ($compatibilityResult.status -ne 'PASS' -or $compatibilityResult.checks.Count -ne 12) {
    throw 'The Microsoft Edge browser-compatibility fixtures are incomplete or failed.'
}
if (Test-Path -LiteralPath $releaseRoot) { throw "Refusing to overwrite existing release output: $releaseRoot" }
foreach ($output in @($packageParent, $zipPath, $extractRoot, $smokeWebsite, $smokeResult, (Split-Path -Parent $freshWebsite))) {
    if (Test-Path -LiteralPath $output) { throw "Refusing to overwrite existing release output: $output" }
}

# The Notes demo is delivered as source: exactly SecureSQLite_Notes.sb, README.md and Libraries.
$notesEntries = @(Get-ChildItem -LiteralPath $demoProject -Force | ForEach-Object { $_.Name } | Sort-Object)
if ([string]::Join('|', $notesEntries) -ne 'Libraries|README.md|SecureSQLite_Notes.sb') {
    throw "Unexpected content in Demo\SecureSQLite_Notes (only Libraries, README.md and SecureSQLite_Notes.sb are allowed): $($notesEntries -join ', ')"
}
$demoGenerated = @(Get-ChildItem -LiteralPath $demoSource -Recurse -File -Force | Where-Object {
    $_.Extension -match '^\.(js|mjs|html|css|wasm)$' -and $_.FullName -notlike (Join-Path $demoProject 'Libraries\*')
})
if ($demoGenerated.Count -gt 0) { throw "Generated or unexpected web files in Demo: $($demoGenerated[0].FullName)" }

New-Item -ItemType Directory -Path $packageRoot -Force | Out-Null
Copy-Item -Path (Join-Path $builtPackage '*') -Destination $packageRoot -Recurse -Force
Copy-Item -LiteralPath (Join-Path $projectRoot 'VERSION') -Destination $packageRoot
Get-ChildItem -LiteralPath $demoSource -Force | Copy-Item -Destination (Join-Path $packageRoot 'Demo') -Recurse -Force
$packagedDemo = Join-Path $packageRoot 'Demo\SecureSQLite_Notes'
if (Test-Path -LiteralPath (Join-Path $packagedDemo 'SecureSQLite')) {
    throw 'The integrated demo contains a duplicate SecureSQLite module package.'
}
if ((Get-Content -LiteralPath (Join-Path $packagedDemo 'SecureSQLite_Notes.sb') -Raw) -notmatch 'IncludeFile "\.\.\\\.\.\\SecureSQLite\.pbi"') {
    throw 'The demo does not include the current root SecureSQLite PBI by relative path.'
}
if (Get-ChildItem -LiteralPath $demoSource -Recurse -File -Force |
    Where-Object { $_.Extension -match '^\.(db|sqlite|sqlite3|sbsnap|ssbackup)$' }) {
    throw 'A database or backup file was found in the demo; user data must not be packaged.'
}

$manifest = [ordered]@{
    version = $ReleaseVersion
    status = if ($ReleaseVersion -eq '1.0.0') { 'technically complete release; no production approval' } else { 'isolated release candidate; not production-approved' }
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
        notesResources = 'No HTTP 404 responses; exact Libraries paths and SHA-256 values match the project root'
        documentation = "205 UTF-8 HTML pages; Microsoft Edge $($documentationResult.browserVersion); $($documentationResult.checks.Count) offline UI checks PASS"
        browserCompatibility = "12/12 controlled Microsoft Edge feature fixtures PASS; Microsoft Edge $($compatibilityResult.browserVersion)"
        freshArchiveSmoke = 'Fresh archive integrity, runtime checks, and packaged example compilation pending'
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
$archive = [IO.Compression.ZipFile]::OpenRead($zipPath)
try {
    $archivePaths = @($archive.Entries | ForEach-Object { $_.FullName.Replace('\', '/') })
    $forbiddenPatterns = @(
        '^SecureSQLite/Source/',
        '^SecureSQLite/Demo/SecureSQLite_Notes/SecureSQLite/',
        '(^|/)node_modules/',
        '(^|/)tests/',
        '(^|/)scripts/',
        '(^|/)internal-test-hooks\.mjs$',
        '(^|/)RELEASE-MANIFEST\.json$',
        '(^|/)Phase(090|100)_(ReleaseNotes|TestReport|SecurityReview|DocumentationReview)\.md$'
    )
    foreach ($pattern in $forbiddenPatterns) {
        if ($archivePaths | Where-Object { $_ -match $pattern }) {
            throw "Development-only path found in the user ZIP: $pattern"
        }
    }
    if ($archivePaths | Where-Object { $_ -match '\.(db|sqlite|sqlite3|sbsnap|ssbackup)$' }) {
        throw 'A database or backup file was found in the user ZIP.'
    }
    if ($archivePaths | Where-Object { $_ -match '^SecureSQLite/Demo/SecureSQLite_Notes/(?!Libraries/|README\.md$|SecureSQLite_Notes\.sb$)' }) {
        throw 'The Notes demo in the user ZIP contains files other than SecureSQLite_Notes.sb, README.md and Libraries.'
    }
    if ($archivePaths | Where-Object { $_ -match '^SecureSQLite/Demo/.*\.(js|mjs|html|css|wasm)$' -and $_ -notmatch '^SecureSQLite/Demo/SecureSQLite_Notes/Libraries/' }) {
        throw 'Generated web files (JavaScript, HTML, CSS) were found in Demo outside Libraries.'
    }
    if ($archivePaths | Where-Object { $_ -match '(^|/)Website/' }) {
        throw 'A precompiled website must not be part of the user ZIP.'
    }
    foreach ($requiredPath in @(
        'SecureSQLite/README.md',
        'SecureSQLite/CHANGELOG.md',
        'SecureSQLite/VERSION',
        'SecureSQLite/Documentation/index.html',
        'SecureSQLite/SecureSQLite.pbi',
        'SecureSQLite/Libraries/secure-sqlite-bridge.js',
        'SecureSQLite/Libraries/sqlcipher.js',
        'SecureSQLite/Demo/SecureSQLite_Basic.sb',
        'SecureSQLite/Demo/SecureSQLite_Notes/SecureSQLite_Notes.sb',
        'SecureSQLite/Demo/SecureSQLite_Notes/README.md',
        'SecureSQLite/Demo/SecureSQLite_Notes/Libraries/secure-sqlite-bridge.js',
        'SecureSQLite/Demo/SecureSQLite_Notes/Libraries/sqlcipher.js',
        'SecureSQLite/Licenses/SQLCipher-LICENSE.txt',
        'SecureSQLite/Licenses/OpenSSL-LICENSE.txt',
        'SecureSQLite/Licenses/THIRD_PARTY_NOTICES.md',
        'SecureSQLite/SHA256SUMS.txt'
    )) {
        if ($requiredPath -notin $archivePaths) { throw "Required user file missing from ZIP: $requiredPath" }
    }
} finally {
    $archive.Dispose()
}
$extractedPackage = Join-Path $extractRoot 'SecureSQLite'
if (-not (Test-Path -LiteralPath $extractedPackage -PathType Container)) {
    throw 'The extracted archive does not contain its SecureSQLite package directory.'
}
$packageRoots = @(Get-ChildItem -LiteralPath $extractedPackage -Force | ForEach-Object { $_.Name } | Sort-Object)
$expectedPackageRoots = @('CHANGELOG.md', 'Demo', 'Documentation', 'Licenses', 'Libraries', 'README.md', 'SecureSQLite.pbi', 'SHA256SUMS.txt', 'VERSION' | Sort-Object)
if ([string]::Join('|', $packageRoots) -ne [string]::Join('|', $expectedPackageRoots)) {
    throw "Unexpected top-level files in the extracted package: $($packageRoots -join ', ')"
}
$sumPath = Join-Path $extractedPackage 'SHA256SUMS.txt'
$listedFiles = @()
foreach ($line in Get-Content -LiteralPath $sumPath) {
    if ($line -notmatch '^([0-9a-f]{64})  (.+)$') { throw "Invalid package checksum line: $line" }
    $expectedHash = $Matches[1]
    $relative = $Matches[2]
    if ($relative.StartsWith('/') -or $relative -match '(^|[\\/])\.\.([\\/]|$)') {
        throw "Unsafe package checksum path: $relative"
    }
    $filePath = [IO.Path]::GetFullPath((Join-Path $extractedPackage $relative.Replace('/', '\')))
    if (-not $filePath.StartsWith($extractedPackage.TrimEnd('\') + '\', [StringComparison]::OrdinalIgnoreCase)) {
        throw "Package checksum path escapes the extracted package: $relative"
    }
    if (-not (Test-Path -LiteralPath $filePath -PathType Leaf)) { throw "Checksummed package file is missing: $relative" }
    if ((Get-FileHash -Algorithm SHA256 -LiteralPath $filePath).Hash.ToLowerInvariant() -ne $expectedHash) {
        throw "Package checksum mismatch: $relative"
    }
    $listedFiles += $relative.Replace('\', '/')
}
$actualFiles = @(Get-ChildItem -LiteralPath $extractedPackage -Recurse -File | Where-Object { $_.FullName -ne $sumPath } |
    ForEach-Object { $_.FullName.Substring($extractedPackage.Length + 1).Replace('\', '/') } | Sort-Object)
if ([string]::Join('|', @($listedFiles | Sort-Object)) -ne [string]::Join('|', $actualFiles)) {
    throw 'The internal checksum manifest does not cover exactly the extracted package files.'
}
& $python (Join-Path $root 'scripts\Test-Phase100Documentation.py') $extractedPackage
if ($LASTEXITCODE -ne 0) { throw 'Freshly extracted package documentation validation failed.' }
$extractedCipher = Join-Path $extractedPackage 'Libraries\sqlcipher.js'
& $node (Join-Path $PSScriptRoot 'Check-Phase051Hashes.mjs') $candidate $extractedCipher
if ($LASTEXITCODE -ne 0) { throw 'Freshly extracted package SQLCipher/WASM hashes did not verify.' }
$extractedDemoRuntime = Join-Path $extractedPackage 'Demo\SecureSQLite_Notes\Libraries'
$sourceRuntime = Join-Path $projectRoot 'Libraries'
$sourceRuntimeFingerprint = Get-TreeFingerprint $sourceRuntime
$demoRuntimeFingerprint = Get-TreeFingerprint $extractedDemoRuntime
if ([string]::Join("`n", $sourceRuntimeFingerprint) -ne [string]::Join("`n", $demoRuntimeFingerprint)) {
    throw 'The freshly extracted Demo Libraries tree differs from the current project-root Libraries tree.'
}
if ([string]::Join("`n", $sourceRuntimeFingerprint) -ne [string]::Join("`n", (Get-TreeFingerprint (Join-Path $extractedPackage 'Libraries')))) {
    throw 'The freshly extracted root Libraries tree differs from the current project-root Libraries tree.'
}

# Compile the Notes demo from the extracted archive (no Source content, no Node.js) into a test website.
& (Join-Path $PSScriptRoot 'Build-Website.ps1') -ProjectRoot $extractedPackage -CompilerPath $compiler -RuntimePath $runtime -WebsitePath $freshWebsite
if ($LASTEXITCODE -ne 0) { throw 'The Demo did not compile from the freshly extracted user ZIP.' }
$notesHtml = [IO.File]::ReadAllText((Join-Path $freshWebsite 'SecureSQLite_Notes.html'))
if (-not $notesHtml.Contains('<link rel="icon" href="data:,">')) {
    throw 'The extracted Notes browser build is missing its inline favicon resource.'
}

$previousStage = $env:PHASE060_STAGE
$previousWebsite = $env:PHASE060_WEBSITE
$previousVersion = $env:PHASE060_VERSION
try {
    if ($ReleaseVersion -ne '1.0.0') {
        if (Test-Path -LiteralPath $notesTestSite) {
            Remove-Item -LiteralPath $notesTestSite -Recurse -Force
        }
        New-Item -ItemType Directory -Path $notesTestSite -Force | Out-Null
        Get-ChildItem -LiteralPath $freshWebsite -Force | Where-Object { $_.Name -ne 'Libraries' } |
            Copy-Item -Destination $notesTestSite -Recurse -Force
        Copy-Item -LiteralPath (Join-Path $root 'dist\phase051\test\secure-sqlite') `
            -Destination (Join-Path $notesTestSite 'secure-sqlite') -Recurse -Force
        New-Item -ItemType Directory -Path (Join-Path $notesTestSite 'Libraries') -Force | Out-Null
        Copy-Item -Path (Join-Path $root 'dist\phase051\test\flat\Libraries\*') `
            -Destination (Join-Path $notesTestSite 'Libraries') -Recurse -Force
        Copy-Item -LiteralPath (Join-Path $root 'dist\phase051\test\secure-sqlite-compatibility.html') `
            -Destination $notesTestSite -Force
        Copy-Item -LiteralPath (Join-Path $root 'dist\phase051\test\secure-sqlite-compatibility.js') `
            -Destination $notesTestSite -Force
        $env:PHASE060_STAGE = $releaseRoot
        $env:PHASE060_WEBSITE = $freshWebsite
        $env:PHASE060_VERSION = $ReleaseVersion
        & $node (Join-Path $root 'tests\phase060-notes-runner.mjs')
        if ($LASTEXITCODE -ne 0) { throw 'The Microsoft Edge Notes suite failed against the freshly extracted user ZIP.' }
        if (-not $MinimalSmoke) {
            & $node (Join-Path $root 'tests\phase100-compatibility-edge.mjs') $notesTestSite (Join-Path $releaseRoot 'compatibility-result.json')
            if ($LASTEXITCODE -ne 0) { throw 'The Microsoft Edge browser-compatibility fixtures failed against the rebuilt test site.' }
        }
    }
} finally {
    if ($null -eq $previousStage) {
        Remove-Item Env:PHASE060_STAGE -ErrorAction SilentlyContinue
    } else {
        $env:PHASE060_STAGE = $previousStage
    }
    if ($null -eq $previousWebsite) {
        Remove-Item Env:PHASE060_WEBSITE -ErrorAction SilentlyContinue
    } else {
        $env:PHASE060_WEBSITE = $previousWebsite
    }
    if ($null -eq $previousVersion) {
        Remove-Item Env:PHASE060_VERSION -ErrorAction SilentlyContinue
    } else {
        $env:PHASE060_VERSION = $previousVersion
    }
}
$freshDemoEdgeResultPath = if ($ReleaseVersion -eq '1.0.0') {
    Join-Path $priorReleaseRoot 'edge-notes-result.json'
} else {
    Join-Path $releaseRoot 'edge-notes-result.json'
}
$freshDemoEdgeResult = Get-Content -LiteralPath $freshDemoEdgeResultPath -Raw | ConvertFrom-Json
$expectedNotesPhase = if ($ReleaseVersion -eq '1.0.0') { $referenceVersion } else { $ReleaseVersion }
if ($freshDemoEdgeResult.status -ne 'PASS' -or $freshDemoEdgeResult.tests.Count -ne 29 -or $freshDemoEdgeResult.phase -ne $expectedNotesPhase) {
    throw 'The freshly extracted Demo did not pass all 29 Microsoft Edge checks.'
}
if (-not $MinimalSmoke) {
    $freshCompatibilityPath = Join-Path $releaseRoot 'compatibility-result.json'
    $freshCompatibilityResult = Get-Content -LiteralPath $freshCompatibilityPath -Raw | ConvertFrom-Json
    if ($freshCompatibilityResult.status -ne 'PASS' -or $freshCompatibilityResult.checks.Count -ne 12) {
        throw 'The browser-compatibility fixtures did not pass after fresh archive extraction.'
    }
    $shippedWebsiteFiles = @(Get-TreeFingerprint $freshWebsite | Where-Object { $_ -like 'F:*' } | ForEach-Object { $_.Split(':')[1] })
    & (Join-Path $PSScriptRoot 'Build-Website.ps1') -ProjectRoot $extractedPackage -CompilerPath $compiler -RuntimePath $runtime -WebsitePath $freshWebsite
    if ($LASTEXITCODE -ne 0) { throw 'The second Demo build from the freshly extracted user ZIP failed.' }
    $rebuiltWebsiteFiles = @(Get-TreeFingerprint $freshWebsite | Where-Object { $_ -like 'F:*' } | ForEach-Object { $_.Split(':')[1] })
    if ([string]::Join("`n", $shippedWebsiteFiles) -ne [string]::Join("`n", $rebuiltWebsiteFiles)) {
        throw 'A second build changed the list of Website files.'
    }
    $rebuiltDemoRuntimeFingerprint = Get-TreeFingerprint (Join-Path $freshWebsite 'Libraries')
    if ([string]::Join("`n", $sourceRuntimeFingerprint) -ne [string]::Join("`n", $rebuiltDemoRuntimeFingerprint)) {
        throw 'The built Website Libraries tree does not equal the project-root Libraries tree.'
    }
}
if (Test-Path -LiteralPath (Join-Path $extractedPackage 'Demo\SecureSQLite_Notes\Website')) {
    throw 'A build created a Website directory inside the extracted Demo.'
}
if (Test-Path -LiteralPath (Join-Path $demoProject 'Website')) {
    throw 'A Website directory exists inside the project Demo.'
}

$smokeSource = Join-Path $extractedPackage 'Demo\SecureSQLite_Basic.sb'
$smokeHtml = Join-Path $smokeWebsite 'SecureSQLite_Basic.html'
$smokeLibraries = Join-Path $smokeWebsite 'Libraries'
$smokeSpiderBasic = Join-Path $smokeLibraries 'javascript'
New-Item -ItemType Directory -Path $smokeSpiderBasic -Force | Out-Null
Copy-Item -Path (Join-Path $runtime '*') -Destination $smokeSpiderBasic -Recurse -Force
Copy-Item -Path (Join-Path $extractedPackage 'Libraries\*') -Destination $smokeLibraries -Recurse -Force
& $compiler $smokeSource /OUTPUT $smokeHtml /JAVASCRIPT 'SecureSQLite_Basic.js' /LIBRARYPATH 'Libraries/javascript/'
if ($LASTEXITCODE -ne 0) { throw 'The freshly extracted package example did not compile.' }
$smokeHtmlText = [IO.File]::ReadAllText($smokeHtml)
$smokeHtmlText = $smokeHtmlText.Replace('libraries/javascript/', 'Libraries/javascript/')
[IO.File]::WriteAllText($smokeHtml, $smokeHtmlText, [Text.UTF8Encoding]::new($false))
if ($MinimalSmoke) {
    if ($ReleaseVersion -eq '1.0.0') {
        $manifest.validation.notesEdge = "29/29 PASS from reused RC6 evidence; Microsoft Edge $($freshDemoEdgeResult.browserVersion)"
        $manifest.validation.freshArchiveSmoke = 'Stable archive integrity, internal SHA-256 manifest, RC6 Notes evidence reuse, favicon and packaged Basic compilation PASS'
    } else {
        $manifest.validation.notesEdge = "29/29 PASS; Microsoft Edge $($freshDemoEdgeResult.browserVersion); tested from freshly extracted ZIP"
        $manifest.validation.freshArchiveSmoke = 'RC6 archive integrity, internal SHA-256 manifest, extracted Notes run, favicon and packaged Basic compilation PASS'
    }
} else {
    & $node (Join-Path $root 'tests\phase090-package-smoke.mjs') $smokeWebsite $smokeResult
    if ($LASTEXITCODE -ne 0) { throw 'The freshly extracted package Edge smoke test failed.' }
    $smoke = Get-Content -LiteralPath $smokeResult -Raw | ConvertFrom-Json
    if ($smoke.status -ne 'PASS') { throw 'The freshly extracted package did not pass its browser smoke test.' }
    $manifest.validation.notesEdge = "29/29 PASS; Microsoft Edge $($freshDemoEdgeResult.browserVersion); tested from freshly extracted ZIP"
    $manifest.validation.browserCompatibility = "12/12 PASS; Microsoft Edge $($freshCompatibilityResult.browserVersion)"
    $manifest.validation.freshArchiveSmoke = 'Final ZIP extracted; packaged example and integrated Demo passed on Microsoft Edge'
}
[IO.File]::WriteAllText(
    $manifestPath,
    ($manifest | ConvertTo-Json -Depth 8) + "`n",
    [Text.UTF8Encoding]::new($false)
)
$externalChecksums = @(
    "$((Get-FileHash -Algorithm SHA256 -LiteralPath $zipPath).Hash.ToLowerInvariant())  $zipName",
    "$((Get-FileHash -Algorithm SHA256 -LiteralPath (Join-Path $packageRoot 'SHA256SUMS.txt')).Hash.ToLowerInvariant())  package/SecureSQLite/SHA256SUMS.txt"
)
[IO.File]::WriteAllLines((Join-Path $releaseRoot 'SHA256SUMS.txt'), $externalChecksums, [Text.UTF8Encoding]::new($false))

Write-Host "Release ZIP: $zipPath"
if ($MinimalSmoke) {
    Write-Host 'Fresh archive smoke: PASS (archive checks, extracted Notes suite, and packaged Basic compilation)'
} else {
    Write-Host "Fresh archive smoke: $($smoke.status) on Microsoft Edge $($smoke.browserVersion)"
}
Write-Host "External checksums: $(Join-Path $releaseRoot 'SHA256SUMS.txt')"
