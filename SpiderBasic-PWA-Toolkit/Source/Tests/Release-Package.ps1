# Release-Package.ps1
# Copyright (c) 2026 Thorsten Hoeppner
# SpiderBasic Module License (SBML) 1.0
# SPDX-License-Identifier: LicenseRef-SBML-1.0
# Commercial and non-commercial use permitted; standalone resale prohibited.
# See LICENSE for full terms. Contact: Thorsten.Hoeppner@mailbox.org

param(
    [Parameter(Mandatory = $true)][string]$Archive,
    [Parameter(Mandatory = $true)][string]$Compiler,
    [Parameter(Mandatory = $true)][string]$WorkDirectory,
    [string]$SpiderBasicCompiler = (Join-Path ${env:ProgramFiles(x86)} 'SpiderBasic\Compilers\sbcompiler.exe'),
    [switch]$SourcePackage
)

$ErrorActionPreference = 'Stop'
$sourceRoot = Split-Path -Parent $PSScriptRoot
$archivePath = (Resolve-Path -LiteralPath $Archive).Path
$compilerPath = (Resolve-Path -LiteralPath $Compiler).Path
$spiderCompilerPath = if (Test-Path -LiteralPath $SpiderBasicCompiler -PathType Leaf) {
    (Resolve-Path -LiteralPath $SpiderBasicCompiler).Path
} elseif ($SourcePackage) {
    throw "SpiderBasic compiler not found: $SpiderBasicCompiler"
} else {
    $null
}
if (Test-Path -LiteralPath $WorkDirectory) {
    throw 'WorkDirectory must not already exist.'
}
New-Item -ItemType Directory -Path $WorkDirectory | Out-Null
$work = (Resolve-Path -LiteralPath $WorkDirectory).Path
$extracted = Join-Path $work 'Extracted'
$bin = Join-Path $work 'Rebuilt'
Expand-Archive -LiteralPath $archivePath -DestinationPath $extracted
New-Item -ItemType Directory -Path $bin | Out-Null
$packageName = if ($SourcePackage) { 'SpiderBasic-PWA-1.0.0-Source' } else { 'SpiderBasic-PWA-1.0.0' }
$package = Join-Path $extracted $packageName

function Assert-EntryNames([string]$Directory, [string[]]$Expected) {
    $actual = @(Get-ChildItem -LiteralPath $Directory -Force | ForEach-Object Name | Sort-Object)
    $expectedSorted = @($Expected | Sort-Object)
    if (@(Compare-Object -ReferenceObject $expectedSorted -DifferenceObject $actual).Count -gt 0) {
        throw "Unexpected entries in $Directory. Found: $($actual -join ', ')"
    }
}

$requiredFiles = @('PWA.sbi', 'README.md', 'README.en.md',
        'Builder\PWA-Builder.pb', 'Builder\PWA-Manager.pb', 'Builder\PWA-Core.pbi',
        'Demo\Install.config.json', 'Demo\Install.sb', 'Demo\ModuleProbe.pb',
        'Demo\PWA_DirtyGuard.sb', 'Demo\PWA_ReloadPage.sb',
        'Demo\Status.config.json', 'Demo\Status.sb', 'Demo\Update.config.json', 'Demo\Update.sb',
        'Documentation\index.html',
        'Documentation\de\index.html', 'Documentation\en\index.html',
        'Documentation\de\guides\index.html', 'Documentation\en\guides\index.html',
        'Documentation\assets\style.css', 'Documentation\assets\documentation.js',
        'Documentation\assets\search-index.js', 'Documentation\assets\WFUL-LICENSE',
        'LICENSE', 'LICENSE-DE.md', 'THIRD-PARTY-NOTICES.md',
        'SHA256SUMS.txt')
if ($SourcePackage) {
    $requiredFiles += 'Source\BUILDING.md', 'Source\README.md', 'Source\PROJECT_STATUS.md',
        'Source\DEVELOPMENT_STANDARDS.md', 'Source\Scripts\Build-Documentation.ps1',
        'Source\Scripts\Build-PWA-Reference.py', 'Source\Scripts\Build-Release.ps1',
        'Source\Tests\Documentation-Reference.py', 'Source\Tests\Release-Documentation.py',
        'Source\Tests\Phase6-RuntimeBrowser.js', 'Source\Tests\Phase6-Update.js',
        'Source\Documentation-Sources\guides.json', 'Source\Documentation-Sources\pwa-api.json',
        'Source\Documentation-Sources\Reference-Assets\WFUL-LICENSE',
        'Source\Documentation-Sources\Reference-Assets\style.css',
        'Source\Reports\Phase06_TestReport.md',
        'Source\Reports\Phase81-ReleaseReadiness.md',
        'Source\Reports\Phase82-83-ReleasePreparation.md',
        'Source\Reports\Phase84-Release100.md',
        'Source\Reports\Phase73-IntegratedApplication-TestReport.md',
        'Source\Reports\Phase73-Manual-Integrated-Acceptance.md',
        'Source\Reports\Phase06-Directory-Reorganization.md',
        'Source\Reports\Source-Cleanup.md',
        'Source\Reports\Phase72-Manager-IDE-TestReport.md',
        'Source\Reports\Phase72-Manual-Manager-IDE-Acceptance.md',
        'Source\Tests\Phase72 Manager-IDE-Acceptance ÖÜ\ManagerAcceptance.sb',
        'Source\Tests\Phase72 Manager-IDE-Acceptance ÖÜ\Build-Phase72-ManagerAcceptance.ps1',
        'Source\Tests\Phase72 Manager-IDE-Acceptance ÖÜ\Reports\Automated-Results.json',
        'Source\Tests\Phase72 Manager-IDE-Acceptance ÖÜ\Assets\dynamic-fixture.json',
        'Source\Tests\Phase72 Manager-IDE-Acceptance ÖÜ\Regression-SaveGuard-Phase72-Final\SaveGuardProbe.pb',
        'Source\Tests\Phase73\Build-Phase73-Integrated.ps1',
        'Source\Tests\Phase73\Phase73-IntegratedApplication.sb',
        'Source\Tests\Phase73\Reports\Automated-Results.json',
        'Source\Tests\Phase71-Control-TestServer.ps1',
        'Source\Tests\Phase71-ManualAcceptance.sb',
        'Source\Tests\Fixtures\Phase00\BridgeProbe.sb',
        'Source\Tests\Fixtures\Examples\Phase5\PWA_Status.sb',
        'Source\Scripts\Build-Release.ps1',
        'Source\Scripts\Build-PWA-Reference.py',
        'Source\Tests\Release-Package.ps1'
} else {
    $requiredFiles += 'PWA-Builder.exe', 'PWA-Manager.exe'
    foreach ($excluded in 'Development', 'Dist', 'Tests', 'Scripts', 'Reference',
            'Documentation-Sources', 'Source', 'PROJECT_STATUS.md',
            'DEVELOPMENT_STANDARDS.md', 'BUILDING.md', 'Examples', 'Templates') {
        if (Test-Path -LiteralPath (Join-Path $package $excluded)) {
            throw "Development material in user package: $excluded"
        }
    }
}
foreach ($required in $requiredFiles) {
    if (-not (Test-Path -LiteralPath (Join-Path $package $required) -PathType Leaf)) {
        throw "Missing package file: $required"
    }
}
if ($SourcePackage) {
    Assert-EntryNames $package @(
        'Builder', 'Demo', 'Documentation', 'LICENSE', 'LICENSE-DE.md',
        'PWA-Builder.exe', 'PWA-Manager.exe', 'PWA.sbi', 'README.en.md',
        'README.md', 'SHA256SUMS.txt', 'Source', 'THIRD-PARTY-NOTICES.md'
    )
} else {
    Assert-EntryNames $package @(
        'Builder', 'Demo', 'Documentation', 'LICENSE', 'LICENSE-DE.md',
        'PWA-Builder.exe', 'PWA-Manager.exe', 'PWA.sbi', 'README.en.md',
        'README.md', 'SHA256SUMS.txt', 'THIRD-PARTY-NOTICES.md'
    )
}
foreach ($directory in @(
    @{ Path = 'Builder'; Files = @('PWA-Builder.pb', 'PWA-Core.pbi', 'PWA-Manager.pb') },
    @{ Path = 'Demo'; Files = @('Install.config.json', 'Install.sb', 'ModuleProbe.pb',
        'PWA_DirtyGuard.sb', 'PWA_ReloadPage.sb', 'Status.config.json', 'Status.sb',
        'Update.config.json', 'Update.sb') }
)) {
    $actual = @(Get-ChildItem -LiteralPath (Join-Path $package $directory.Path) -Force |
        ForEach-Object Name | Sort-Object)
    $expected = @($directory.Files | Sort-Object)
    if (@(Compare-Object -ReferenceObject $expected -DifferenceObject $actual).Count -gt 0) {
        throw "Unexpected package entries in $($directory.Path): $($actual -join ', ')"
    }
}
if ($SourcePackage) {
    $sourcePackageRoot = Join-Path $package 'Source'
    $expectedSourceEntries = @(
        'BUILDING.md', 'README.md', 'PROJECT_STATUS.md', 'DEVELOPMENT_STANDARDS.md',
        'Documentation-Sources', 'Reports', 'Scripts', 'Templates', 'Tests'
    ) | Sort-Object
    $actualSourceEntries = @(Get-ChildItem -LiteralPath $sourcePackageRoot -Force |
        ForEach-Object Name | Sort-Object)
    if (@(Compare-Object -ReferenceObject $expectedSourceEntries -DifferenceObject $actualSourceEntries).Count -gt 0) {
        throw "Unexpected source-tree entries: $($actualSourceEntries -join ', ')"
    }
    Assert-EntryNames (Join-Path $sourcePackageRoot 'Tests') @(
        'Build-Phase71-ManualAcceptance.ps1', 'Documentation-Assets.js',
        'Documentation-Data.ps1', 'Documentation-Reference.py', 'Embedded-Templates.py',
        'Fixtures', 'Phase1-Smoke.ps1', 'Phase3-ResourceDiscovery.ps1', 'Phase4-Core.ps1',
        'Phase5-Compile.ps1', 'Phase6-Browser.js', 'Phase6-Browser.ps1',
        'Phase6-RuntimeBrowser.js', 'Phase6-Update.js', 'Phase6-Worker.js',
        'Phase65-SaveGuard.ps1', 'Phase66-Security.ps1', 'Phase7-BrowserFunctions.js',
        'Phase71-Bridge.html', 'Phase71-Control-TestServer.ps1',
        'Phase71-ManualAcceptance.sb', 'Phase72 Manager-IDE-Acceptance ÖÜ',
        'Phase73', 'Prepare-Phase71-TestEnvironment.ps1', 'Release-Documentation.py',
        'Release-Package.ps1'
    )
    $phase72 = Join-Path $sourcePackageRoot 'Tests\Phase72 Manager-IDE-Acceptance ÖÜ'
    $phase73 = Join-Path $sourcePackageRoot 'Tests\Phase73'
    foreach ($expectation in @(
        @{ Path = $phase72; Entries = @('Assets', 'Build-Phase72-ManagerAcceptance.ps1',
            'ManagerAcceptance.sb', 'Regression-SaveGuard-Phase72-Final', 'Reports') },
        @{ Path = (Join-Path $phase72 'Assets'); Entries = @('dynamic-fixture.json', 'test-logo.png', 'test-photo.png') },
        @{ Path = (Join-Path $phase72 'Reports'); Entries = @('Automated-Results.json') },
        @{ Path = (Join-Path $phase72 'Regression-SaveGuard-Phase72-Final'); Entries = @('SaveGuardProbe.pb') },
        @{ Path = $phase73; Entries = @('Assets', 'Build-Phase73-Integrated.ps1',
            'Phase73-IntegratedApplication.sb', 'Reports') },
        @{ Path = (Join-Path $phase73 'Assets'); Entries = @(
            'phase73-icon-16.png', 'phase73-icon-192.png', 'phase73-icon-32.png',
            'phase73-icon-512.png', 'phase73-icon-apple-180.png', 'phase73-icon-maskable-512.png'
        ) },
        @{ Path = (Join-Path $phase73 'Reports'); Entries = @('Automated-Results.json') }
    )) {
        $actual = @(Get-ChildItem -LiteralPath $expectation.Path -Force | ForEach-Object Name | Sort-Object)
        $expected = @($expectation.Entries | Sort-Object)
        if (@(Compare-Object -ReferenceObject $expected -DifferenceObject $actual).Count -gt 0) {
            throw "Unexpected source test entries in $($expectation.Path): $($actual -join ', ')"
        }
    }
}
foreach ($file in Get-ChildItem -LiteralPath (Join-Path $package 'Documentation') -Recurse -File) {
    if ($file.Extension -in '.md', '.json' -or
        $file.Name -match '(?i)^Phase\d|TestReport|AcceptanceMatrix|PROJECT_STATUS|DEVELOPMENT_STANDARDS') {
        throw "Development file in user documentation: $($file.FullName)"
    }
}
if (Test-Path -LiteralPath (Join-Path $package 'Builder\PWA-Manager-UI.pb')) {
    throw 'The manager UI must remain integrated in PWA-Manager.pb.'
}
if (Get-ChildItem -LiteralPath $package -Recurse -File -Filter '*.sbm') {
    throw 'The package must use SpiderBasic .sbi include files.'
}
foreach ($file in Get-ChildItem -LiteralPath $package -Recurse -File -Force) {
    $relative = $file.FullName.Substring($package.Length + 1)
    if ($relative -match '(^|\\)(node_modules|__pycache__|\.cache|BrowserProfile|EdgeProfile|Temporary-AppData|Rebuild backup [^\\]*|PWA-Export(?:-[^\\]*)?|Export|Tools|dist|out|logs?)(\\|$)' -or
        $file.Name -match '^(?i)(diagnostics\.json|\.phase71-.*|phase71-server-.*\.log)$' -or
        $file.Name -match '^(?i)(WebUI\.sbi|SecureSQLite\.pbi|secure-sqlite-core\.js)$' -or
        $file.Extension -in '.dll', '.wasm', '.sqlite', '.db', '.zip', '.log', '.tmp', '.pyc', '.pyo') {
        throw "Generated, private, or non-redistributable content in package: $relative"
    }
    if ($file.Extension -eq '.exe' -and
        $relative -notin @('PWA-Builder.exe', 'PWA-Manager.exe')) {
        throw "Unexpected executable in package: $relative"
    }
    $userPathPattern = '(?i)[A-Z]:(?:\\+|/+)(?:Users)(?:\\+|/+)'
    if ($file.Extension -in '.md', '.json', '.ps1', '.py', '.js', '.pb', '.pbi', '.sb', '.sbi' -and
        ($text = [IO.File]::ReadAllText($file.FullName)) -and
        $text -match $userPathPattern) {
        throw "Personal user path in package: $relative"
    }
}
$notices = [IO.File]::ReadAllText((Join-Path $package 'THIRD-PARTY-NOTICES.md'))
if ($notices -match 'NOT FOR PUBLIC REDISTRIBUTION' -or
    $notices -notmatch 'SHA-2 fingerprint component distribution status: PASS' -or
    $notices -notmatch 'Documentation distribution status: PASS under WFUL 1\.0' -or
    $notices -notmatch 'User resource authorization: USER APPROVED') {
    throw 'Final license status or the user-approved resource authorization is missing.'
}
if ($SourcePackage) {
    foreach ($excluded in 'Source\Development', 'Source\Dist', 'Source\Builder',
            'Source\Examples', 'Source\Reference') {
        if (Test-Path -LiteralPath (Join-Path $package $excluded)) {
            throw "Historical/development content in source package: $excluded"
        }
    }
    foreach ($generated in @(
        'Source\Tests\Phase72 Manager-IDE-Acceptance ÖÜ\Export',
        'Source\Tests\Phase72 Manager-IDE-Acceptance ÖÜ\Tools',
        'Source\Tests\Phase72 Manager-IDE-Acceptance ÖÜ\Regression-Phase1-Smoke-Phase72-Final',
        'Source\Tests\Phase73\PWA-Export',
        'Source\Tests\Phase73\PWA-Export-101',
        'Source\Tests\Phase73\PWA-Export-Failed',
        'Source\Tests\Phase73\PWA-Export-Recovery',
        'Source\Tests\Phase73\.phase732-playwright-deps'
    )) {
        if (Test-Path -LiteralPath (Join-Path $package $generated)) {
            throw "Generated test output in source package: $generated"
        }
    }
}

foreach ($file in Get-ChildItem -LiteralPath $package -Recurse -File) {
    if ($file.Extension -notin '.pb', '.pbi', '.sb', '.sbi', '.js', '.html', '.css', '.ps1', '.py') { continue }
    $relative = $file.FullName.Substring($package.Length + 1)
    if ($relative.StartsWith('Source\Documentation-Sources\Reference-Assets\', [StringComparison]::OrdinalIgnoreCase)) {
        continue
    }
    $bytes = [IO.File]::ReadAllBytes($file.FullName)
    if ($file.Extension -in '.pb', '.pbi', '.sb', '.sbi' -and
        ($bytes.Length -lt 3 -or $bytes[0] -ne 0xef -or $bytes[1] -ne 0xbb -or $bytes[2] -ne 0xbf)) {
        throw "Source is missing its UTF-8 BOM: $($file.FullName)"
    }
    $text = [IO.File]::ReadAllText($file.FullName, [Text.Encoding]::UTF8)
    if ($file.FullName -eq (Join-Path $package 'Documentation\assets\style.css')) {
        $reference = Join-Path $sourceRoot 'Documentation-Sources\Reference-Assets\style.css'
        if ((Get-FileHash -LiteralPath $file.FullName -Algorithm SHA256).Hash -ne
            (Get-FileHash -LiteralPath $reference -Algorithm SHA256).Hash) {
            throw 'WebUI stylesheet differs from the retained reference asset.'
        }
        continue
    }
    if ($file.FullName -eq (Join-Path $package 'Documentation\assets\documentation.js')) {
        if ($text -notmatch 'Derived from WebUI 1\.0\.1 documentation\.js' -or
            $text -notmatch 'WebUI Free Use\s*\r?\n\s*\* License 1\.0' -or
            $text -notmatch 'Copyright \(c\) 2026 Thorsten Hoeppner') {
            throw 'Adapted WebUI JavaScript is missing its WFUL attribution.'
        }
        continue
    }
    if ($text.Substring(0, [Math]::Min(1024, $text.Length)) -notmatch 'SPDX-License-Identifier: LicenseRef-SBML-1\.0') {
        throw "Source is missing its SBML header: $($file.FullName)"
    }
}
if ($SourcePackage) {
    foreach ($template in 'phase1-register.js', 'phase1-worker.js') {
        $text = [IO.File]::ReadAllText((Join-Path $package "Source\Templates\$template"))
        if (-not $text.StartsWith('/* SpiderBasic PWA Toolkit release 1.0.0 */')) {
            throw "Toolkit recognition marker is not the first token: $template"
        }
    }
}

$listed = [Collections.Generic.HashSet[string]]::new([StringComparer]::OrdinalIgnoreCase)
foreach ($line in [IO.File]::ReadAllLines((Join-Path $package 'SHA256SUMS.txt'))) {
    if ($line -notmatch '^([a-f0-9]{64})  (.+)$') { throw 'Invalid checksum entry.' }
    $expected = $Matches[1]
    $relative = $Matches[2].Replace('/', '\')
    if ([IO.Path]::IsPathRooted($relative) -or $relative -match '(^|\\)\.\.(\\|$)' -or
        -not $listed.Add($relative)) {
        throw "Invalid checksum path: $relative"
    }
    $file = Join-Path $package $relative
    if ((Get-FileHash -LiteralPath $file -Algorithm SHA256).Hash.ToLowerInvariant() -ne $expected) {
        throw "Checksum mismatch: $relative"
    }
}
foreach ($file in Get-ChildItem -LiteralPath $package -Recurse -File) {
    $relative = $file.FullName.Substring($package.Length + 1)
    if ($relative -ne 'SHA256SUMS.txt' -and -not $listed.Contains($relative)) {
        throw "File missing from checksum list: $relative"
    }
}
Write-Host 'PASS: package contents and SHA-256 checksums'

$shippedVersion = & (Join-Path $package 'PWA-Builder.exe') --version
if ($LASTEXITCODE -ne 0 -or $shippedVersion -ne 'PWA-Builder 1.0.0') {
    throw "Shipped builder failed to start: $shippedVersion"
}
Write-Host "PASS: shipped builder reports $shippedVersion"
$managerText = [Text.Encoding]::Unicode.GetString(
    [IO.File]::ReadAllBytes((Join-Path $package 'PWA-Manager.exe'))
)
if (-not $managerText.Contains('SpiderBasic PWA Manager 1.0.0')) {
    throw 'Shipped manager does not contain its expected 1.0.0 window title.'
}
Write-Host 'PASS: shipped manager contains its 1.0.0 window title'

foreach ($program in 'PWA-Builder', 'PWA-Manager') {
    $compilerArgs = @((Join-Path $package "Builder\$program.pb"), '/XP', '/DPIAWARE')
    if ($program -eq 'PWA-Builder') { $compilerArgs += '--console' }
    $output = Join-Path $bin "$program.exe"
    $compilerArgs += '--output', $output
    & $compilerPath @compilerArgs
    if ($LASTEXITCODE -ne 0 -or -not (Test-Path -LiteralPath $output -PathType Leaf)) {
        throw "Independent compilation failed: $program (exit $LASTEXITCODE)"
    }
    Write-Host "PASS: independently compiled $program"
}
$version = & (Join-Path $bin 'PWA-Builder.exe') --version
if ($LASTEXITCODE -ne 0 -or $version -ne 'PWA-Builder 1.0.0') {
    throw "Rebuilt builder did not start as expected: $version"
}
Write-Host "PASS: rebuilt builder reports $version"

$example = Join-Path $bin 'ModuleProbe.exe'
& $compilerPath (Join-Path $package 'Demo\ModuleProbe.pb') /XP --console --output $example
if ($LASTEXITCODE -ne 0 -or -not (Test-Path -LiteralPath $example -PathType Leaf)) {
    throw "Independent example compilation failed (exit $LASTEXITCODE)"
}
& $example
if ($LASTEXITCODE -ne 0) { throw "Independent module example failed (exit $LASTEXITCODE)" }
Write-Host 'PASS: independently compiled and ran the PureBasic module example'

if ($SourcePackage) {
    $saveGuardProbe = Join-Path $bin 'SaveGuardProbe.exe'
    $saveGuardSource = Join-Path $package 'Source\Tests\Phase72 Manager-IDE-Acceptance ÖÜ\Regression-SaveGuard-Phase72-Final\SaveGuardProbe.pb'
    & $compilerPath $saveGuardSource /XP --console --output $saveGuardProbe
    if ($LASTEXITCODE -ne 0 -or -not (Test-Path -LiteralPath $saveGuardProbe -PathType Leaf)) {
        throw "Independent SaveGuard probe compilation failed (exit $LASTEXITCODE)"
    }
    New-Item -ItemType Directory -Path (Join-Path $bin 'Export') | Out-Null
    $probeTarget = Join-Path $bin 'SaveGuardProbeTarget.json'
    & $saveGuardProbe $probeTarget
    if ($LASTEXITCODE -ne 0 -or -not (Test-Path -LiteralPath $probeTarget -PathType Leaf)) {
        throw "Independent SaveGuard probe failed (exit $LASTEXITCODE)"
    }
    Write-Host 'PASS: independently compiled and ran the SaveGuard probe in the verifier workspace'
}

if ($spiderCompilerPath) {
    $spiderOut = Join-Path $bin 'SpiderBasic'
    New-Item -ItemType Directory -Path $spiderOut | Out-Null
    $examples = Get-ChildItem -LiteralPath (Join-Path $package 'Demo') -Filter '*.sb' -File
    if ($SourcePackage) {
        $examples += Get-ChildItem -LiteralPath (Join-Path $package 'Source\Tests\Fixtures\Examples\Phase5') -Filter '*.sb' -File
    }
    Push-Location -LiteralPath $spiderOut
    try {
        foreach ($sourceFile in $examples) {
            $output = Join-Path $spiderOut ($sourceFile.BaseName + '-' + $sourceFile.Directory.Name + '.js')
            & $spiderCompilerPath $sourceFile.FullName --javascript $output --commented
            if ($LASTEXITCODE -ne 0 -or -not (Test-Path -LiteralPath $output -PathType Leaf) -or
                (Get-Item -LiteralPath $output).Length -lt 10000) {
                throw "Independent SpiderBasic compilation failed: $($sourceFile.FullName) (exit $LASTEXITCODE)"
            }
            $compiled = [IO.File]::ReadAllText($output, [Text.Encoding]::UTF8)
            if ($compiled.IndexOf([char]0x00C3) -ge 0 -or $compiled.IndexOf([char]0x00C2) -ge 0 -or
                $compiled.IndexOf([char]0x00E2) -ge 0) {
                throw "SpiderBasic output contains incorrectly decoded UTF-8: $($sourceFile.Name)"
            }
            Write-Host "PASS: independently compiled SpiderBasic example $($sourceFile.Name)"
        }
    } finally {
        Pop-Location
        $generatedHtml = Join-Path $spiderOut 'spiderbasic.html'
        if (Test-Path -LiteralPath $generatedHtml -PathType Leaf) {
            Remove-Item -LiteralPath $generatedHtml -Force
        }
    }
    if ($SourcePackage) {
        $acceptanceRoot = Join-Path ([IO.Path]::GetTempPath()) `
            ('PWA-Phase84-' + [Guid]::NewGuid().ToString('N'))
        if (Test-Path -LiteralPath $acceptanceRoot) {
            throw "SpiderBasic smoke-test path already exists: $acceptanceRoot"
        }
        New-Item -ItemType Directory -Path $acceptanceRoot | Out-Null
        try {
            $icons = Join-Path $acceptanceRoot 'icons'
            New-Item -ItemType Directory -Path $icons | Out-Null
            foreach ($size in 192, 512) {
                Copy-Item -LiteralPath (Join-Path $package "Source\Tests\Phase73\Assets\phase73-icon-$size.png") `
                    -Destination (Join-Path $icons "icon-$size.png")
            }
            & (Join-Path $package 'Source\Tests\Build-Phase71-ManualAcceptance.ps1') `
                -Compiler $spiderCompilerPath `
                -Builder (Join-Path $package 'PWA-Builder.exe') `
                -TestRoot $acceptanceRoot

            $export = Join-Path $acceptanceRoot 'PWA-Export'
            $app = [IO.File]::ReadAllText((Join-Path $export 'app.js'))
            $registration = [IO.File]::ReadAllText((Join-Path $export 'pwa-register.js'))
            $worker = [IO.File]::ReadAllText((Join-Path $export 'sw.js'))
            $html = [IO.File]::ReadAllText((Join-Path $export 'index.html'))
            $manifest = Get-Content -LiteralPath (Join-Path $export 'manifest.webmanifest') -Raw |
                ConvertFrom-Json
            if ($app -notmatch 'Toolkit version' -or $app -notmatch '1\.0\.0' -or
                $registration -notmatch "BUILDER_VERSION = '1\.0\.0'" -or
                $worker -notmatch 'Toolkit release 1\.0\.0' -or
                $html -notmatch 'manifest\.webmanifest' -or $html -notmatch 'pwa-register\.js' -or
                $manifest.name -ne 'SpiderBasic PWA Acceptance' -or
                -not (Test-Path -LiteralPath (Join-Path $export 'spiderbasic\init.js') -PathType Leaf)) {
                throw 'The 1.0.0 SpiderBasic export is missing expected Toolkit versions or runtime resources.'
            }
            Write-Host 'PASS: SpiderBasic export contains 1.0.0 Toolkit runtime and valid PWA resources'
        } finally {
            $resolvedAcceptanceRoot = (Resolve-Path -LiteralPath $acceptanceRoot).Path
            $tempPrefix = [IO.Path]::GetFullPath([IO.Path]::GetTempPath()).TrimEnd('\') + '\'
            if (-not $resolvedAcceptanceRoot.StartsWith($tempPrefix, [StringComparison]::OrdinalIgnoreCase)) {
                throw 'Refusing to remove a SpiderBasic smoke-test path outside the dedicated temporary directory.'
            }
            Remove-Item -LiteralPath $resolvedAcceptanceRoot -Recurse -Force
        }
    }
}
