# Build the release archives from the project-root release layout.
# Copyright (c) 2026 Thorsten Hoeppner
# SpiderBasic Module License (SBML) 1.0
# SPDX-License-Identifier: LicenseRef-SBML-1.0
# Commercial and non-commercial use permitted; standalone resale prohibited.
# See LICENSE for full terms. Contact: Thorsten.Hoeppner@mailbox.org

param(
    [Parameter(Mandatory = $true)][string]$Compiler,
    [Parameter(Mandatory = $true)][string]$OutputDirectory
)

$ErrorActionPreference = 'Stop'
$sourceRoot = Split-Path -Parent $PSScriptRoot
$projectRoot = Split-Path -Parent $sourceRoot
$compilerPath = (Resolve-Path -LiteralPath $Compiler).Path
$output = [IO.Path]::GetFullPath($OutputDirectory)
$projectPrefix = $projectRoot.TrimEnd('\') + '\'
if ($output.StartsWith($projectPrefix, [StringComparison]::OrdinalIgnoreCase)) {
    throw 'OutputDirectory must be outside the project tree.'
}
if (Test-Path -LiteralPath $output) {
    throw 'OutputDirectory must not already exist.'
}

function Assert-EntryNames([string]$Directory, [string[]]$Expected) {
    $actual = @(Get-ChildItem -LiteralPath $Directory -Force | ForEach-Object Name | Sort-Object)
    $expectedSorted = @($Expected | Sort-Object)
    if (@(Compare-Object -ReferenceObject $expectedSorted -DifferenceObject $actual).Count -gt 0) {
        throw "Unexpected entries in $Directory. Expected: $($expectedSorted -join ', '); found: $($actual -join ', ')"
    }
}

function Assert-NoReparsePoints([string]$Path) {
    $rootItem = Get-Item -LiteralPath $Path -Force -ErrorAction Stop
    if (($rootItem.Attributes -band [IO.FileAttributes]::ReparsePoint) -ne 0) {
        throw "Refusing to package a reparse point: $Path"
    }
    if ($rootItem.PSIsContainer) {
        foreach ($item in Get-ChildItem -LiteralPath $Path -Recurse -Force -ErrorAction Stop) {
            if (($item.Attributes -band [IO.FileAttributes]::ReparsePoint) -ne 0) {
                throw "Refusing to package a reparse point: $($item.FullName)"
            }
        }
    }
}

function Copy-File([string]$Source, [string]$Destination) {
    Assert-NoReparsePoints $Source
    New-Item -ItemType Directory -Path (Split-Path -Parent $Destination) -Force | Out-Null
    Copy-Item -LiteralPath $Source -Destination $Destination
}

function Copy-Tree([string]$Source, [string]$Destination) {
    Assert-NoReparsePoints $Source
    $prefix = $Source.TrimEnd('\') + '\'
    foreach ($file in Get-ChildItem -LiteralPath $Source -Recurse -File -Force) {
        $relative = $file.FullName.Substring($prefix.Length)
        if ($relative -match '(^|\\)(__pycache__|node_modules|\.cache|Temp)(\\|$)' -or
            $file.Extension -in '.pyc', '.pyo', '.tmp', '.log') {
            continue
        }
        $target = Join-Path $Destination $relative
        Copy-File $file.FullName $target
    }
}

function Copy-SanitizedText([string]$Source, [string]$Destination) {
    Assert-NoReparsePoints $Source
    $text = [IO.File]::ReadAllText($Source)
    $text = [regex]::Replace(
        $text,
        '(?i)[A-Z]:[\\/]+Users[\\/]+[^\\/\s`"''<>|]+(?:[\\/]+[^\\/\s`"''<>|]+)*',
        '[local user path omitted]'
    )
    if ([IO.Path]::GetFileName($Source) -eq 'Phase06_TestReport.md') {
        $privateSection = '## Nachtrag: Sicherheitsanalyse nach unbeabsichtigter Dateiänderung'
        $privateIndex = $text.IndexOf($privateSection, [StringComparison]::Ordinal)
        if ($privateIndex -ge 0) {
            $text = $text.Substring(0, $privateIndex) +
                "## Distribution copy privacy note`r`n`r`n" +
                "A later internal appendix records a local user-configuration incident and its forensic details. " +
                "That appendix is intentionally omitted from this distributable copy; the internal report is retained unchanged."
        }
    }
    New-Item -ItemType Directory -Path (Split-Path -Parent $Destination) -Force | Out-Null
    [IO.File]::WriteAllText($Destination, $text, [Text.UTF8Encoding]::new($true))
}

function Copy-SourceTests([string]$Destination) {
    $testsRoot = Join-Path $sourceRoot 'Tests'
    $targetRoot = Join-Path $Destination 'Tests'
    New-Item -ItemType Directory -Path $targetRoot -Force | Out-Null

    foreach ($file in Get-ChildItem -LiteralPath $testsRoot -File -Force) {
        Copy-File $file.FullName (Join-Path $targetRoot $file.Name)
    }
    Copy-Tree (Join-Path $testsRoot 'Fixtures') (Join-Path $targetRoot 'Fixtures')

    $phase72 = Join-Path $testsRoot 'Phase72 Manager-IDE-Acceptance ÖÜ'
    $phase72Target = Join-Path $targetRoot 'Phase72 Manager-IDE-Acceptance ÖÜ'
    foreach ($file in 'Build-Phase72-ManagerAcceptance.ps1', 'ManagerAcceptance.sb') {
        Copy-File (Join-Path $phase72 $file) (Join-Path $phase72Target $file)
    }
    Copy-Tree (Join-Path $phase72 'Assets') (Join-Path $phase72Target 'Assets')
    Copy-File (Join-Path $phase72 'Regression-SaveGuard-Phase72-Final\SaveGuardProbe.pb') `
        (Join-Path $phase72Target 'Regression-SaveGuard-Phase72-Final\SaveGuardProbe.pb')
    Copy-SanitizedText (Join-Path $phase72 'Reports\Automated-Results.json') `
        (Join-Path $phase72Target 'Reports\Automated-Results.json')

    $phase73 = Join-Path $testsRoot 'Phase73'
    $phase73Target = Join-Path $targetRoot 'Phase73'
    foreach ($file in 'Build-Phase73-Integrated.ps1', 'Phase73-IntegratedApplication.sb') {
        Copy-File (Join-Path $phase73 $file) (Join-Path $phase73Target $file)
    }
    Copy-Tree (Join-Path $phase73 'Assets') (Join-Path $phase73Target 'Assets')
    Copy-SanitizedText (Join-Path $phase73 'Reports\Automated-Results.json') `
        (Join-Path $phase73Target 'Reports\Automated-Results.json')
}

$sourceDirectories = @('Documentation-Sources', 'Scripts', 'Templates', 'Tests', 'Reports')
$sourceFiles = @('BUILDING.md', 'README.md', 'PROJECT_STATUS.md', 'DEVELOPMENT_STANDARDS.md')
Assert-EntryNames $sourceRoot ($sourceDirectories + $sourceFiles)
Assert-EntryNames (Join-Path $projectRoot 'Builder') @('PWA-Builder.pb', 'PWA-Core.pbi', 'PWA-Manager.pb')
Assert-EntryNames (Join-Path $projectRoot 'Demo') @(
    'Install.config.json', 'Install.sb', 'ModuleProbe.pb',
    'PWA_DirtyGuard.sb', 'PWA_ReloadPage.sb',
    'Status.config.json', 'Status.sb', 'Update.config.json', 'Update.sb'
)
Assert-EntryNames (Join-Path $sourceRoot 'Templates') @('phase1-register.js', 'phase1-worker.js')
$testEntries = @(
    'Fixtures', 'Phase72 Manager-IDE-Acceptance ÖÜ', 'Phase72-DemoCompile-Phase72-Final', 'Phase73'
) + @(Get-ChildItem -LiteralPath (Join-Path $sourceRoot 'Tests') -File -Force | ForEach-Object Name)
Assert-EntryNames (Join-Path $sourceRoot 'Tests') $testEntries
foreach ($required in @(
    'PWA.sbi', 'README.md', 'README.en.md', 'LICENSE', 'LICENSE-DE.md',
    'THIRD-PARTY-NOTICES.md', 'Documentation\index.html',
    'Documentation\assets\style.css', 'Documentation\assets\documentation.js',
    'Documentation\assets\search-index.js', 'Documentation\de\index.html',
    'Documentation\en\index.html'
)) {
    if (-not (Test-Path -LiteralPath (Join-Path $projectRoot $required) -PathType Leaf)) {
        throw "Required release file not found: $required"
    }
}

New-Item -ItemType Directory -Path $output | Out-Null
$work = Join-Path ([IO.Path]::GetTempPath()) ('SpiderBasic-PWA-Release-' + [guid]::NewGuid().ToString('N'))
$source = Join-Path $work 'SpiderBasic-PWA-1.0.0-Source'
$user = Join-Path $work 'SpiderBasic-PWA-1.0.0'
$completed = $false

try {
    New-Item -ItemType Directory -Path $source, $user | Out-Null
    foreach ($directory in 'Builder', 'Demo', 'Documentation') {
        Copy-Tree (Join-Path $projectRoot $directory) (Join-Path $user $directory)
    }

    foreach ($file in 'PWA.sbi', 'README.md', 'README.en.md', 'LICENSE',
            'LICENSE-DE.md', 'THIRD-PARTY-NOTICES.md') {
        Copy-File (Join-Path $projectRoot $file) (Join-Path $user $file)
    }

    foreach ($program in 'PWA-Builder', 'PWA-Manager') {
        $arguments = @((Join-Path $user "Builder\$program.pb"), '/XP', '/DPIAWARE')
        if ($program -eq 'PWA-Builder') { $arguments += '--console' }
        $arguments += '--output', (Join-Path $user "$program.exe")
        & $compilerPath @arguments
        if ($LASTEXITCODE -ne 0) { throw "Compilation failed: $program (exit $LASTEXITCODE)" }
    }
    Assert-EntryNames $user @(
        'Builder', 'Demo', 'Documentation', 'LICENSE', 'LICENSE-DE.md',
        'PWA-Builder.exe', 'PWA-Manager.exe', 'PWA.sbi', 'README.en.md',
        'README.md', 'THIRD-PARTY-NOTICES.md'
    )
    $version = & (Join-Path $user 'PWA-Builder.exe') --version
    if ($LASTEXITCODE -ne 0 -or $version -ne 'PWA-Builder 1.0.0') {
        throw "Packaged builder failed to start: $version"
    }
    $managerText = [Text.Encoding]::Unicode.GetString(
        [IO.File]::ReadAllBytes((Join-Path $user 'PWA-Manager.exe'))
    )
    if (-not $managerText.Contains('SpiderBasic PWA Manager 1.0.0')) {
        throw 'Packaged manager does not contain its expected 1.0.0 window title.'
    }

    Copy-Tree $user $source
    $sourcePackage = Join-Path $source 'Source'
    New-Item -ItemType Directory -Path $sourcePackage | Out-Null
    foreach ($directory in 'Documentation-Sources', 'Scripts', 'Templates') {
        Copy-Tree (Join-Path $sourceRoot $directory) (Join-Path $sourcePackage $directory)
    }
    foreach ($file in Get-ChildItem -LiteralPath (Join-Path $sourceRoot 'Reports') -File -Force) {
        if ($file.Extension -ne '.md') { throw "Unexpected source report type: $($file.Name)" }
        Copy-SanitizedText $file.FullName (Join-Path $sourcePackage "Reports\$($file.Name)")
    }
    foreach ($file in $sourceFiles) {
        $sourceFile = Join-Path $sourceRoot $file
        if ([IO.Path]::GetExtension($file) -eq '.md') {
            Copy-SanitizedText $sourceFile (Join-Path $sourcePackage $file)
        } else {
            Copy-File $sourceFile (Join-Path $sourcePackage $file)
        }
    }
    Copy-SourceTests $sourcePackage
    Assert-EntryNames $user @(
        'Builder', 'Demo', 'Documentation', 'LICENSE', 'LICENSE-DE.md',
        'PWA-Builder.exe', 'PWA-Manager.exe', 'PWA.sbi', 'README.en.md',
        'README.md', 'THIRD-PARTY-NOTICES.md'
    )
    Assert-EntryNames $source @(
        'Builder', 'Demo', 'Documentation', 'LICENSE', 'LICENSE-DE.md',
        'PWA-Builder.exe', 'PWA-Manager.exe', 'PWA.sbi', 'README.en.md',
        'README.md', 'Source', 'THIRD-PARTY-NOTICES.md'
    )

    function Write-Checksums([string]$Directory) {
        $prefix = $Directory.TrimEnd('\') + '\'
        $lines = Get-ChildItem -LiteralPath $Directory -Recurse -File |
            Where-Object { $_.FullName.Substring($prefix.Length) -ne 'SHA256SUMS.txt' } |
            Sort-Object FullName |
            ForEach-Object {
                $relative = $_.FullName.Substring($prefix.Length).Replace('\', '/')
                '{0}  {1}' -f (Get-FileHash -LiteralPath $_.FullName -Algorithm SHA256).Hash.ToLowerInvariant(), $relative
            }
        [IO.File]::WriteAllLines((Join-Path $Directory 'SHA256SUMS.txt'), [string[]]$lines, [Text.UTF8Encoding]::new($false))
    }

    foreach ($directory in $source, $user) {
        Write-Checksums $directory
        Compress-Archive -LiteralPath $directory -DestinationPath (Join-Path $work ((Split-Path -Leaf $directory) + '.zip'))
    }

    foreach ($packageName in 'SpiderBasic-PWA-1.0.0.zip', 'SpiderBasic-PWA-1.0.0-Source.zip') {
        Copy-Item -LiteralPath (Join-Path $work $packageName) -Destination $output
    }
    $deliverables = @('SpiderBasic-PWA-1.0.0.zip', 'SpiderBasic-PWA-1.0.0-Source.zip')
    $archives = foreach ($packageName in $deliverables) {
        '{0}  {1}' -f (Get-FileHash -LiteralPath (Join-Path $output $packageName) -Algorithm SHA256).Hash.ToLowerInvariant(), $packageName
    }
    [IO.File]::WriteAllLines((Join-Path $output 'SHA256SUMS.txt'), [string[]]$archives, [Text.UTF8Encoding]::new($false))
    $completed = $true
    Write-Host "Release prepared from $projectRoot into $output"
} finally {
    if ($completed -and (Test-Path -LiteralPath $work)) {
        $resolvedWork = (Resolve-Path -LiteralPath $work).Path
        $tempPrefix = [IO.Path]::GetFullPath([IO.Path]::GetTempPath()).TrimEnd('\') + '\'
        if (-not $resolvedWork.StartsWith($tempPrefix, [StringComparison]::OrdinalIgnoreCase)) {
            throw 'Refusing to remove a staging path outside the dedicated temporary directory.'
        }
        Remove-Item -LiteralPath $resolvedWork -Recurse -Force
    } elseif (Test-Path -LiteralPath $work) {
        Write-Warning "Release staging retained after failure: $work"
    }
}
