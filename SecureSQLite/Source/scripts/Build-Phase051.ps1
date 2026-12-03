$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$projectRoot = Split-Path -Parent $root
$compiler = 'C:\Program Files (x86)\SpiderBasic\Compilers\sbcompiler.exe'
$runtime = 'C:\Program Files (x86)\SpiderBasic\Libraries\javascript'
$candidate = Join-Path $root 'dist\phase0443_5\sqlcipher.mjs'
$testOutput = Join-Path $root 'dist\phase051\test'
$packageOutput = Join-Path $root 'dist\phase051\package'
$smokeOutput = Join-Path $root 'dist\phase051\package-smoke'
$smokeExampleOutput = Join-Path $smokeOutput 'examples\spiderbasic'
$integrationSource = Join-Path $root 'examples\spiderbasic\Phase050_IntegrationTest.sb'
$moduleSource = Join-Path $projectRoot 'SecureSQLite.pbi'
$compatibilityExample = Join-Path $root 'Documentation\examples\secure-sqlite-compatibility.sb'
$documentationSource = Join-Path $projectRoot 'Documentation'
$rowsExample = Join-Path $documentationSource 'examples\secure-sqlite-rows.sb'
$documentationBuilder = Join-Path $root 'Documentation\build_docs.py'
$documentationValidator = Join-Path $PSScriptRoot 'Test-Phase100Documentation.py'
$readmeSource = Join-Path $projectRoot 'README.md'
$changelogSource = Join-Path $projectRoot 'CHANGELOG.md'
$expectedCandidateHash = '57522152F9C1A0094346599F4301A4A16197B82551068F59A3949FC658B5013F'
$exampleNames = @(
    'SecureSQLite_Basic.sb',
    'SecureSQLite_Password.sb',
    'SecureSQLite_Backup.sb',
    'SecureSQLite_Inactivity.sb'
)
$exampleSources = @($exampleNames | ForEach-Object { Join-Path $projectRoot "Demo\$_" })
$documents = @(
    'SecureSQLite_API_Reference.md',
    'SecureSQLite_GettingStarted.md',
    'SecureSQLite_Examples.md'
)

foreach ($required in @($compiler, $runtime, $candidate, $integrationSource, $moduleSource, $compatibilityExample, $rowsExample, $documentationBuilder, $documentationValidator, $readmeSource, $changelogSource) + $exampleSources) {
    if (-not (Test-Path -LiteralPath $required)) { throw "Required input is missing: $required" }
}
$python = (Get-Command python -ErrorAction Stop).Source
& $python $documentationBuilder
if ($LASTEXITCODE -ne 0) { throw 'Bilingual HTML documentation generation failed.' }
& $python $documentationValidator
if ($LASTEXITCODE -ne 0) { throw 'Bilingual HTML documentation validation failed.' }
$hash = (Get-FileHash -Algorithm SHA256 -LiteralPath $candidate).Hash
if ($hash -ne $expectedCandidateHash) { throw "Unexpected SQLCipher JavaScript hash: $hash" }

New-Item -ItemType Directory -Path $testOutput -Force | Out-Null
$integrationHtml = Join-Path $testOutput 'Phase050_IntegrationTest.html'
& $compiler $integrationSource /OUTPUT $integrationHtml /JAVASCRIPT 'Phase050_IntegrationTest.js' /LIBRARYPATH 'libraries/javascript/'
if ($LASTEXITCODE -ne 0) { throw "SpiderBasic integration compilation failed: $LASTEXITCODE" }

$moduleHtml = Join-Path $testOutput 'SecureSQLite-Integrated.html'
& $compiler $moduleSource /OUTPUT $moduleHtml /JAVASCRIPT 'SecureSQLite-Integrated.js' /LIBRARYPATH 'libraries/javascript/'
if ($LASTEXITCODE -ne 0) { throw 'Standalone SecureSQLite.pbi compilation failed.' }

$compatibilityHtml = Join-Path $testOutput 'secure-sqlite-compatibility.html'
$documentationCompileDirectory = Join-Path $testOutput 'documentation-examples'
New-Item -ItemType Directory -Path $documentationCompileDirectory -Force | Out-Null
$compatibilityCompileSource = Join-Path $documentationCompileDirectory 'secure-sqlite-compatibility.sb'
$rowsCompileSource = Join-Path $documentationCompileDirectory 'secure-sqlite-rows.sb'
Copy-Item -LiteralPath $compatibilityExample -Destination $compatibilityCompileSource -Force
Copy-Item -LiteralPath $rowsExample -Destination $rowsCompileSource -Force
Copy-Item -LiteralPath $moduleSource -Destination $documentationCompileDirectory -Force
# These standalone examples expect SecureSQLite.pbi beside the source file.
& $compiler $compatibilityCompileSource /OUTPUT $compatibilityHtml /JAVASCRIPT 'secure-sqlite-compatibility.js' /LIBRARYPATH 'SpiderBasic/javascript/'
if ($LASTEXITCODE -ne 0) { throw 'SpiderBasic compatibility example compilation failed.' }
$rowsExampleHtml = Join-Path $testOutput 'secure-sqlite-rows.html'
& $compiler $rowsCompileSource /OUTPUT $rowsExampleHtml /JAVASCRIPT 'secure-sqlite-rows.js' /LIBRARYPATH 'SpiderBasic/javascript/'
if ($LASTEXITCODE -ne 0) { throw 'SpiderBasic Rows example compilation failed.' }
$compatibilityRuntime = Join-Path $testOutput 'SpiderBasic\javascript'
New-Item -ItemType Directory -Path $compatibilityRuntime -Force | Out-Null
Copy-Item -Path (Join-Path $runtime '*') -Destination $compatibilityRuntime -Recurse -Force

$htmlContent = [IO.File]::ReadAllText($integrationHtml)
$marker = '<script type="text/javascript" src="Phase050_IntegrationTest.js?'
if (-not $htmlContent.Contains($marker)) { throw 'Compiled JavaScript insertion point is missing.' }
$bridgeScript = 'secure-sqlite/src/phase050/secure-sqlite-bridge.js'
$htmlContent = $htmlContent.Replace($marker, "<script type=`"text/javascript`" src=`"$bridgeScript`"></script>`r`n$marker")
[IO.File]::WriteAllText($integrationHtml, $htmlContent, [Text.UTF8Encoding]::new($false))
$testLibraries = Join-Path $testOutput 'libraries\javascript'
New-Item -ItemType Directory -Path $testLibraries -Force | Out-Null
Copy-Item -Path (Join-Path $runtime '*') -Destination $testLibraries -Recurse -Force

function Copy-ModuleClosure([string]$DestinationRoot, [bool]$Production, [bool]$Flat = $false) {
    $entry = [IO.Path]::GetFullPath((Join-Path $root 'src\phase050\secure-sqlite-runtime.mjs'))
    $pending = [System.Collections.Generic.Queue[string]]::new()
    $closure = [System.Collections.Generic.HashSet[string]]::new()
    $pending.Enqueue($entry)
    while ($pending.Count -gt 0) {
        $file = $pending.Dequeue()
        if (-not $closure.Add($file)) { continue }
        if (-not (Test-Path -LiteralPath $file)) { throw "Missing module in import closure: $file" }
        $sourceText = [IO.File]::ReadAllText($file)
        if ($Production) {
            if ($file.EndsWith('\src\phase0452\indexeddb-storage-engine.mjs', [StringComparison]::OrdinalIgnoreCase)) {
                $sourceText = $sourceText.Replace("import { getIndexedDBStorageTestFault } from './internal-test-hooks.mjs';", '')
                $sourceText = $sourceText.Replace('abortForTest(', 'internalOperationBoundary(')
                $sourceText = [regex]::Replace(
                    $sourceText,
                    '(?s)  internalOperationBoundary\(stage, transaction, details, setFailure\) \{.*?\n  \}\r?\n\r?\n  validateStoreSchema',
                    "  internalOperationBoundary() { return false; }`r`n`r`n  validateStoreSchema"
                )
            }
            if ($file.EndsWith('\src\phase0452e\persistent-session.mjs', [StringComparison]::OrdinalIgnoreCase)) {
                $sourceText = [regex]::Replace(
                    $sourceText,
                    "(?s)import \{\r?\n  applyBackupImportTestHook,\r?\n  getBootstrapTestHook,\r?\n  registerPersistentSessionTestEngine\r?\n\} from './internal-test-hooks.mjs';\r?\n",
                    ''
                )
                $sourceText = $sourceText.Replace('  registerPersistentSessionTestEngine(facade, engine);' + "`r`n", '')
                $sourceText = $sourceText.Replace('  registerPersistentSessionTestEngine(facade, engine);' + "`n", '')
                $sourceText = [regex]::Replace($sourceText, '\s*const testHook = getBootstrapTestHook\(databaseName\);\r?\n\s*if \(testHook\) await testHook\(\);\r?\n', "`r`n")
                $sourceText = [regex]::Replace($sourceText, '\s*applyBackupImportTestHook\(databaseName, engine\);\r?\n', "`r`n")
            }
            if ($file.EndsWith('\src\phase050\secure-sqlite-core.mjs', [StringComparison]::OrdinalIgnoreCase)) {
                $sourceText = [regex]::Replace($sourceText, ',\r?\n  testMode = false', '')
                $sourceText = [regex]::Replace(
                    $sourceText,
                    '(?s)  if \(testMode\) \{\r?\n    core\.diagnostics = Object\.freeze\(\{.*?\r?\n    \}\);\r?\n  \}\r?\n',
                    ''
                )
            }
            if ($file.EndsWith('\src\phase050\secure-sqlite-runtime.mjs', [StringComparison]::OrdinalIgnoreCase)) {
                $sourceText = $sourceText.Replace('export function createRuntime({ testMode = false } = {}) {', 'export function createRuntime() {')
                $sourceText = $sourceText.Replace('    testMode,' + "`r`n", '')
                $sourceText = $sourceText.Replace('    testMode,' + "`n", '')
            }
            if ($file.EndsWith('\src\phase050\secure-sqlite-bridge.js', [StringComparison]::OrdinalIgnoreCase)) {
                $sourceText = $sourceText.Replace("  const diagnosticMethods = ['startDigest', 'copyMemory', 'openSessionCount', 'openJobCount'];`r`n", '')
                $sourceText = $sourceText.Replace("  const diagnosticMethods = ['startDigest', 'copyMemory', 'openSessionCount', 'openJobCount'];`n", '')
                $sourceText = $sourceText.Replace('  const testMode = globalThis.__SECURE_SQLITE_TEST__ === true;' + "`r`n", '')
                $sourceText = $sourceText.Replace('  const testMode = globalThis.__SECURE_SQLITE_TEST__ === true;' + "`n", '')
                $sourceText = $sourceText.Replace('core = runtime.createRuntime({ testMode });', 'core = runtime.createRuntime();')
                $sourceText = [regex]::Replace($sourceText, '(?s)  if \(testMode\) \{\r?\n.*?\r?\n  \}\r?\n(?=  Object\.defineProperty)', '')
                $sourceText = $sourceText.Replace('secure-sqlite-runtime.mjs', 'secure-sqlite-runtime.js')
            }
        }
        $dependencySourceText = $sourceText
        if ($Production -and $file.EndsWith('.mjs', [StringComparison]::OrdinalIgnoreCase)) {
            $sourceText = [regex]::Replace($sourceText, "(\.[^'`"]+)\.mjs(?=['`"])", '$1.js')
        }
        foreach ($match in [regex]::Matches($dependencySourceText, "from '(\.[^']+)'")) {
            $dependency = [IO.Path]::GetFullPath((Join-Path (Split-Path $file) $match.Groups[1].Value))
            if ($Production -and $dependency.EndsWith('\internal-test-hooks.mjs', [StringComparison]::OrdinalIgnoreCase)) {
                continue
            }
            $pending.Enqueue($dependency)
        }
        $relativePath = $file.Substring($root.Length + 1)
        if ($Production -or $Flat) {
            foreach ($match in [regex]::Matches($sourceText, "from '(\.[^']+)'|from `"(\.[^`"]+)`"")) {
                $specifier = if ($match.Groups[1].Success) { $match.Groups[1].Value } else { $match.Groups[2].Value }
                $dependency = [IO.Path]::GetFullPath((Join-Path (Split-Path $file) $specifier))
                $dependencyExtension = if ($Production) { '.js' } else { [IO.Path]::GetExtension($dependency) }
                $dependencyBase = [IO.Path]::GetFileNameWithoutExtension($dependency)
                if ($Production) {
                    $dependencyBase = switch ($dependencyBase) {
                        'phase0442-snapshot' { 'snapshot-database' }
                        'phase0442a5-database' { 'sqlcipher-database' }
                        default { $dependencyBase }
                    }
                }
                if ($dependencyBase -eq 'internal-test-hooks') {
                    $dependencyBase = (Split-Path $dependency -Parent | Split-Path -Leaf) + '-' + $dependencyBase
                }
                $dependencyName = $dependencyBase + $dependencyExtension
                $sourceText = $sourceText.Replace($specifier, "./$dependencyName")
            }
            if ($Production -and $relativePath.EndsWith('.mjs', [StringComparison]::OrdinalIgnoreCase)) {
                $relativePath = [IO.Path]::GetFileNameWithoutExtension($relativePath) + '.js'
                $relativePath = switch ($relativePath) {
                    'phase0442-snapshot.js' { 'snapshot-database.js' }
                    'phase0442a5-database.js' { 'sqlcipher-database.js' }
                    default { $relativePath }
                }
            } else {
                $relativePath = [IO.Path]::GetFileName($relativePath)
                if ($relativePath -eq 'internal-test-hooks.mjs') {
                    $relativePath = (Split-Path $file -Parent | Split-Path -Leaf) + '-internal-test-hooks.mjs'
                }
            }
            $destination = Join-Path $DestinationRoot "Libraries\$relativePath"
        } else {
            $destination = Join-Path $DestinationRoot "secure-sqlite\$relativePath"
        }
        New-Item -ItemType Directory -Path (Split-Path $destination) -Force | Out-Null
        if ($Production -or $Flat) {
            [IO.File]::WriteAllText($destination, $sourceText, [Text.UTF8Encoding]::new($false))
        } else {
            Copy-Item -LiteralPath $file -Destination $destination -Force
        }
    }

    $bridgeDestination = if ($Production -or $Flat) { Join-Path $DestinationRoot 'Libraries' } else { Join-Path $DestinationRoot 'secure-sqlite\src\phase050' }
    New-Item -ItemType Directory -Path $bridgeDestination -Force | Out-Null
    $bridgeSource = Join-Path $root 'src\phase050\secure-sqlite-bridge.js'
    if ($Production) {
        $bridgeText = [IO.File]::ReadAllText($bridgeSource)
        $bridgeText = [regex]::Replace($bridgeText, "  const diagnosticMethods = \['startDigest', 'copyMemory', 'openSessionCount', 'openJobCount'\];\r?\n", '')
        $bridgeText = [regex]::Replace($bridgeText, '  const testMode = globalThis\.__SECURE_SQLITE_TEST__ === true;\r?\n', '')
        $bridgeText = $bridgeText.Replace('core = runtime.createRuntime({ testMode });', 'core = runtime.createRuntime();')
        $bridgeText = [regex]::Replace($bridgeText, '(?s)  if \(testMode\) \{\r?\n.*?\r?\n  \}\r?\n(?=  Object\.defineProperty)', '')
        $bridgeText = $bridgeText.Replace('secure-sqlite-runtime.mjs', 'secure-sqlite-runtime.js')
        [IO.File]::WriteAllText((Join-Path $bridgeDestination 'secure-sqlite-bridge.js'), $bridgeText, [Text.UTF8Encoding]::new($false))
    } else {
        Copy-Item -LiteralPath $bridgeSource -Destination $bridgeDestination -Force
    }
    $sqlCipherDestination = if ($Production -or $Flat) { Join-Path $DestinationRoot 'Libraries' } else { Join-Path $DestinationRoot 'secure-sqlite\dist\phase0443_5' }
    New-Item -ItemType Directory -Path $sqlCipherDestination -Force | Out-Null
    $candidateName = if ($Production) { 'sqlcipher.js' } else { 'sqlcipher.mjs' }
    Copy-Item -LiteralPath $candidate -Destination (Join-Path $sqlCipherDestination $candidateName) -Force
    $copiedHash = (Get-FileHash -Algorithm SHA256 -LiteralPath (Join-Path $sqlCipherDestination $candidateName)).Hash
    if ($copiedHash -ne $expectedCandidateHash) { throw "Copied SQLCipher hash differs: $copiedHash" }
    return $closure.Count
}

$testModuleCount = Copy-ModuleClosure $testOutput $false
$flatTestRuntimeRoot = Join-Path $testOutput 'flat'
$flatTestModuleCount = Copy-ModuleClosure $flatTestRuntimeRoot $false $true

New-Item -ItemType Directory -Path $packageOutput -Force | Out-Null
New-Item -ItemType Directory -Path (Join-Path $packageOutput 'Demo') -Force | Out-Null
Copy-Item -LiteralPath (Join-Path $projectRoot 'SecureSQLite.pbi') -Destination $packageOutput -Force
Copy-Item -LiteralPath $readmeSource -Destination (Join-Path $packageOutput 'README.md') -Force
Copy-Item -LiteralPath $changelogSource -Destination (Join-Path $packageOutput 'CHANGELOG.md') -Force
if (Test-Path -LiteralPath (Join-Path $packageOutput 'Documentation')) {
    Remove-Item -LiteralPath (Join-Path $packageOutput 'Documentation') -Recurse -Force
}
Copy-Item -LiteralPath $documentationSource -Destination $packageOutput -Recurse -Force
New-Item -ItemType Directory -Path (Join-Path $packageOutput 'Documentation\manual') -Force | Out-Null
New-Item -ItemType Directory -Path (Join-Path $packageOutput 'Licenses') -Force | Out-Null
foreach ($source in $exampleSources) {
    Copy-Item -LiteralPath $source -Destination (Join-Path $packageOutput 'Demo') -Force
}
foreach ($document in $documents) {
    $source = Join-Path $projectRoot "Documentation\manual\$document"
    if (-not (Test-Path -LiteralPath $source)) { throw "Required distribution document is missing: $source" }
    Copy-Item -LiteralPath $source -Destination (Join-Path $packageOutput 'Documentation\manual') -Force
}
foreach ($license in @('SQLCipher-LICENSE.txt', 'OpenSSL-LICENSE.txt', 'THIRD_PARTY_NOTICES.md')) {
    Copy-Item -LiteralPath (Join-Path $projectRoot "Licenses\$license") -Destination (Join-Path $packageOutput "Licenses\$license") -Force
}
$obsoleteNpmLicense = Join-Path $packageOutput 'Licenses\SQLCipher-WASM-LICENSE.txt'
if (Test-Path -LiteralPath $obsoleteNpmLicense) { Remove-Item -LiteralPath $obsoleteNpmLicense -Force }
$packageModuleCount = Copy-ModuleClosure $packageOutput $true
New-Item -ItemType Directory -Path $smokeOutput -Force | Out-Null
New-Item -ItemType Directory -Path (Join-Path $smokeExampleOutput 'Libraries\javascript') -Force | Out-Null
Copy-Item -Path (Join-Path $runtime '*') -Destination (Join-Path $smokeExampleOutput 'Libraries\javascript') -Recurse -Force
$smokeModuleCount = Copy-ModuleClosure $smokeExampleOutput $true
$packageSqlCipher = Join-Path $packageOutput 'Libraries\sqlcipher.js'
& node (Join-Path $PSScriptRoot 'Check-Phase051Hashes.mjs') $candidate $packageSqlCipher
if ($LASTEXITCODE -ne 0) { throw 'SQLCipher or embedded WASM hash verification failed.' }

foreach ($source in $exampleSources) {
    $name = [IO.Path]::GetFileNameWithoutExtension($source)
    $packagedSource = Join-Path $packageOutput "Demo\$name.sb"
    $compiledHtml = Join-Path $testOutput "$name.html"
    & $compiler $packagedSource /OUTPUT $compiledHtml /JAVASCRIPT "$name.js" /LIBRARYPATH 'libraries/javascript/'
    if ($LASTEXITCODE -ne 0) { throw "SpiderBasic example compilation failed: $name" }
}

$smokeSource = Join-Path $packageOutput 'Demo\SecureSQLite_Basic.sb'
$smokeHtml = Join-Path $smokeExampleOutput 'SecureSQLite_Basic.html'
& $compiler $smokeSource /OUTPUT $smokeHtml /JAVASCRIPT 'SecureSQLite_Basic.js' /LIBRARYPATH 'Libraries/javascript/'
if ($LASTEXITCODE -ne 0) { throw 'The packaged Basic example did not compile from the isolated package layout.' }
$smokeHtmlText = [IO.File]::ReadAllText($smokeHtml)
$smokeHtmlText = $smokeHtmlText.Replace('libraries/javascript/', 'Libraries/javascript/')
[IO.File]::WriteAllText($smokeHtml, $smokeHtmlText, [Text.UTF8Encoding]::new($false))

$packageFiles = Get-ChildItem -LiteralPath $packageOutput -Recurse -File
if (($packageFiles | ForEach-Object { $_.FullName.Substring($packageOutput.Length + 1) }) -match 'node_modules|internal-test-hooks\.mjs') {
    throw 'The ready-to-use package contains development-only files.'
}
$packageText = $packageFiles |
    Where-Object { $_.FullName -notlike '*\Libraries\sqlcipher.js' } |
    ForEach-Object { [IO.File]::ReadAllText($_.FullName) }
if (($packageText -join "`n") -match 'diagnostics|sessionForTest|testHook|internal-test-hooks|abortForTest|__SECURE_SQLITE_TEST__|[A-Z]:\\Users\\') {
    throw 'Test-only diagnostic code leaked into the ready-to-use package.'
}

$publicRuntime = Join-Path $projectRoot 'Libraries'
$packageRuntimeFiles = @(Get-ChildItem -LiteralPath (Join-Path $packageOutput 'Libraries') -Recurse -File)
if (Test-Path -LiteralPath $publicRuntime) {
    $packagePaths = @($packageRuntimeFiles | ForEach-Object { $_.FullName.Substring((Join-Path $packageOutput 'Libraries').Length + 1) })
    $existingPaths = @(Get-ChildItem -LiteralPath $publicRuntime -Recurse -File | ForEach-Object { $_.FullName.Substring($publicRuntime.Length + 1) })
    $stalePaths = @($existingPaths | Where-Object { $_ -notin $packagePaths })
    if ($stalePaths.Count -gt 0) { throw "Libraries contains stale files; review before replacing: $($stalePaths -join ', ')" }
} else {
    New-Item -ItemType Directory -Path $publicRuntime | Out-Null
}
Copy-Item -Path (Join-Path $packageOutput 'Libraries\*') -Destination $publicRuntime -Recurse -Force

# The Notes source demo ships its own Libraries copy; the project-root Libraries stays the only source.
$demoRuntime = Join-Path $projectRoot 'Demo\SecureSQLite_Notes\Libraries'
if (Test-Path -LiteralPath $demoRuntime) {
    $rootPaths = @(Get-ChildItem -LiteralPath $publicRuntime -Recurse -File | ForEach-Object { $_.FullName.Substring($publicRuntime.Length + 1) })
    $demoPaths = @(Get-ChildItem -LiteralPath $demoRuntime -Recurse -File | ForEach-Object { $_.FullName.Substring($demoRuntime.Length + 1) })
    $demoStale = @($demoPaths | Where-Object { $_ -notin $rootPaths })
    if ($demoStale.Count -gt 0) { throw "Demo Libraries contains stale files; review before replacing: $($demoStale -join ', ')" }
} else {
    New-Item -ItemType Directory -Path $demoRuntime | Out-Null
}
Copy-Item -Path (Join-Path $publicRuntime '*') -Destination $demoRuntime -Recurse -Force

Write-Host "SpiderBasic 4.00 test app, standalone module demo, four demos, and compatibility example compiled."
Write-Host "Test runtime modules: $testModuleCount; flat test runtime modules: $flatTestModuleCount; package runtime modules: $packageModuleCount; smoke runtime modules: $smokeModuleCount."
Write-Host "Ready-to-use package: $packageOutput"
Write-Host "SQLCipher JavaScript SHA-256: $expectedCandidateHash"
