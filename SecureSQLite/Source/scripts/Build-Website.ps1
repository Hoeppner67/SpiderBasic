param(
    [string]$ProjectRoot,
    [string]$CompilerPath = 'C:\Program Files (x86)\SpiderBasic\Compilers\sbcompiler.exe',
    [string]$RuntimePath = 'C:\Program Files (x86)\SpiderBasic\Libraries\javascript',
    [string]$WebsitePath
)

# Clean, controlled build of the compiled Notes test website (development/regression use only;
# the Demo itself is delivered as SpiderBasic source). Node.js is not required.
#
# -ProjectRoot  Project or extracted-archive root containing SecureSQLite.pbi, Libraries and Demo
#               (default: the project this script belongs to).
# -WebsitePath  Output directory, must be named 'Website' and must not lie inside the Demo
#               (default: Source\dist\notes\Website).
#
# The whole Website directory is build-managed: it is created in a new temporary staging
# directory, verified there, and only then swapped in. Nothing is merged with older output.
# Website contains exactly:
#   SecureSQLite_Notes.html / .js   compiler output
#   SpiderBasic/javascript/         SpiderBasic runtime files the compiled program needs
#   Libraries/                      exact copy of the project-root SecureSQLite runtime
$ErrorActionPreference = 'Stop'
if (-not $ProjectRoot) { $ProjectRoot = Join-Path $PSScriptRoot '..\..' }
$projectRoot = [IO.Path]::GetFullPath($ProjectRoot)
$project = Join-Path $projectRoot 'Demo\SecureSQLite_Notes'
$source = Join-Path $project 'SecureSQLite_Notes.sb'
$moduleSource = Join-Path $projectRoot 'SecureSQLite.pbi'
$moduleRuntime = Join-Path $projectRoot 'Libraries'
$demoRuntime = Join-Path $project 'Libraries'
if (-not $WebsitePath) { $WebsitePath = Join-Path $PSScriptRoot '..\dist\notes\Website' }
$website = [IO.Path]::GetFullPath($WebsitePath)
$tempRoot = [IO.Path]::GetFullPath([IO.Path]::GetTempPath())
$stagingRoot = Join-Path $tempRoot ('SecureSQLite-Website-' + [Guid]::NewGuid().ToString('N'))
$staging = Join-Path $stagingRoot 'Website'
$previous = Join-Path $stagingRoot 'previous'
$sep = [IO.Path]::DirectorySeparatorChar
$userDataPattern = '\.(db|db-journal|sqlite|sqlite3|sbsnap|ssbackup)$'

# Deletes a directory tree only if it lies strictly below the given root and is not a link.
function Remove-ManagedTree([string]$Path, [string]$AllowedRoot, [string]$RequiredLeafPrefix) {
    $full = [IO.Path]::GetFullPath($Path).TrimEnd($sep)
    $root = [IO.Path]::GetFullPath($AllowedRoot).TrimEnd($sep)
    if (-not $full.StartsWith($root + $sep, [StringComparison]::OrdinalIgnoreCase)) {
        throw "Refusing to delete a path outside '$root': $full"
    }
    if ($RequiredLeafPrefix -and -not (Split-Path -Leaf $full).StartsWith($RequiredLeafPrefix)) {
        throw "Refusing to delete an unexpected directory: $full"
    }
    if (-not (Test-Path -LiteralPath $full)) { return }
    if ((Get-Item -LiteralPath $full -Force).Attributes -band [IO.FileAttributes]::ReparsePoint) {
        throw "Refusing to delete a link: $full"
    }
    Remove-Item -LiteralPath $full -Recurse -Force
}

# Relative '/'-separated paths of all files below a directory, sorted.
function Get-RelativeFiles([string]$Base) {
    @(Get-ChildItem -LiteralPath $Base -File -Recurse -Force | ForEach-Object {
        $_.FullName.Substring($Base.Length + 1).Replace('\', '/')
    } | Sort-Object)
}

foreach ($required in @($CompilerPath, $RuntimePath, $source, $moduleSource, $moduleRuntime, $demoRuntime)) {
    if (-not (Test-Path -LiteralPath $required)) { throw "Required input is missing: $required" }
}
if ((Split-Path -Leaf $website) -ne 'Website') { throw "The output directory must be named 'Website': $website" }
$demoRoot = (Join-Path $projectRoot 'Demo').TrimEnd($sep) + $sep
if (($website.TrimEnd($sep) + $sep).StartsWith($demoRoot, [StringComparison]::OrdinalIgnoreCase)) {
    throw "The Demo is delivered as source only; a compiled Website must not be created inside it: $website"
}
if ($website.TrimEnd($sep) -eq $projectRoot.TrimEnd($sep)) {
    throw "Refusing to use the project root as output: $website"
}
# Stop before changing anything if the old website contains personal database or backup files.
if (Test-Path -LiteralPath $website) {
    $userData = @(Get-ChildItem -LiteralPath $website -File -Recurse -Force | Where-Object { $_.Name -match $userDataPattern })
    if ($userData.Count -gt 0) {
        throw "Database or backup files were found in '$website'; cleanup stopped. Move them away first: $($userData[0].FullName)"
    }
}

$preserveStaging = $false
try {
    New-Item -ItemType Directory -Path $staging -Force | Out-Null

    # 1. Compile the current source into the empty staging directory.
    Push-Location $staging
    try {
        & $CompilerPath $source /OUTPUT (Join-Path $staging 'SecureSQLite_Notes.html') /JAVASCRIPT 'SecureSQLite_Notes.js' /LIBRARYPATH 'SpiderBasic/javascript/' /APPNAME 'SecureSQLite Notizen'
        if ($LASTEXITCODE -ne 0) { throw "SpiderBasic compilation failed with exit code $LASTEXITCODE." }
    } finally {
        Pop-Location
    }
    foreach ($name in @('SecureSQLite_Notes.html', 'SecureSQLite_Notes.js')) {
        if (-not (Test-Path -LiteralPath (Join-Path $staging $name) -PathType Leaf)) {
            throw "SpiderBasic did not create the expected output: $name"
        }
    }
    $htmlPath = Join-Path $staging 'SecureSQLite_Notes.html'
    $html = [IO.File]::ReadAllText($htmlPath)
    if (-not $html.Contains('<link rel="icon"')) {
        if (-not $html.Contains('</head>')) { throw 'Compiled HTML has no head element for the inline favicon declaration.' }
        $html = $html.Replace('</head>', "<link rel=`"icon`" href=`"data:,`">`r`n</head>")
    }
    [IO.File]::WriteAllText($htmlPath, $html, [Text.UTF8Encoding]::new($false))

    # 2. Determine the SpiderBasic runtime files the compiled program needs: files referenced by the
    #    HTML, libraries named in require([...]) calls of the compiled JavaScript and of main.js, plus
    #    the directories SpiderBasic loads on demand (dojo, themes, media).
    $runtimeBase = [IO.Path]::GetFullPath($RuntimePath).TrimEnd($sep)
    $needed = [System.Collections.Generic.SortedSet[string]]::new([StringComparer]::OrdinalIgnoreCase)
    foreach ($match in [regex]::Matches($html, '(?:src|href)="SpiderBasic/javascript/([^"?]+)')) {
        [void]$needed.Add($match.Groups[1].Value)
    }
    $loaderText = [IO.File]::ReadAllText((Join-Path $runtimeBase 'main.js')) + "`n" +
        [IO.File]::ReadAllText((Join-Path $staging 'SecureSQLite_Notes.js'))
    foreach ($match in [regex]::Matches($loaderText, 'require\(\s*\[([^\]]*)\]')) {
        foreach ($name in [regex]::Matches($match.Groups[1].Value, '["'']([^"'']+)["'']')) {
            [void]$needed.Add($name.Groups[1].Value + '.js')
        }
    }
    $runtimeFiles = [System.Collections.Generic.SortedSet[string]]::new([StringComparer]::OrdinalIgnoreCase)
    foreach ($relative in $needed) {
        $relative = $relative.Replace('\', '/')
        if ($relative -match '(^|/)\.\.(/|$)') { throw "Unexpected runtime reference: $relative" }
        if (-not (Test-Path -LiteralPath (Join-Path $runtimeBase $relative.Replace('/', '\')) -PathType Leaf)) {
            throw "A SpiderBasic runtime file required by the compiled program is missing: $relative"
        }
        [void]$runtimeFiles.Add($relative)
    }
    foreach ($directory in @('dojo', 'themes', 'media')) {
        $directoryPath = Join-Path $runtimeBase $directory
        if (-not (Test-Path -LiteralPath $directoryPath -PathType Container)) { throw "Runtime directory is missing: $directory" }
        foreach ($relative in (Get-RelativeFiles $directoryPath)) { [void]$runtimeFiles.Add("$directory/$relative") }
    }
    foreach ($relative in @('init.js', 'main.js', 'platform.js')) {
        if (-not $runtimeFiles.Contains($relative)) { throw "A loader file is not referenced by the compiled HTML: $relative" }
    }
    foreach ($relative in $runtimeFiles) {
        $destination = Join-Path (Join-Path $staging 'SpiderBasic\javascript') $relative.Replace('/', '\')
        New-Item -ItemType Directory -Path (Split-Path -Parent $destination) -Force | Out-Null
        Copy-Item -LiteralPath (Join-Path $runtimeBase $relative.Replace('/', '\')) -Destination $destination
    }

    # 3. Copy the SecureSQLite runtime exactly from the project root and compare it.
    $stagedLibraries = Join-Path $staging 'Libraries'
    Copy-Item -LiteralPath $moduleRuntime -Destination $stagedLibraries -Recurse
    $sourceRuntimeFiles = Get-RelativeFiles $moduleRuntime
    $stagedRuntimeFiles = Get-RelativeFiles $stagedLibraries
    if ([string]::Join("`n", $sourceRuntimeFiles) -ne [string]::Join("`n", $stagedRuntimeFiles)) {
        throw 'Staged SecureSQLite Libraries file paths differ from the project-root Libraries.'
    }
    foreach ($relative in $sourceRuntimeFiles) {
        $sourceHash = (Get-FileHash -LiteralPath (Join-Path $moduleRuntime $relative.Replace('/', '\')) -Algorithm SHA256).Hash
        $stagedHash = (Get-FileHash -LiteralPath (Join-Path $stagedLibraries $relative.Replace('/', '\')) -Algorithm SHA256).Hash
        if ($sourceHash -ne $stagedHash) { throw "Staged SecureSQLite runtime hash mismatch: $relative" }
    }
    # The Libraries copy delivered next to the Demo source must equal the project-root Libraries.
    if ([string]::Join("`n", $sourceRuntimeFiles) -ne [string]::Join("`n", (Get-RelativeFiles $demoRuntime))) {
        throw 'Demo\SecureSQLite_Notes\Libraries file paths differ from the project-root Libraries.'
    }
    foreach ($relative in $sourceRuntimeFiles) {
        $sourceHash = (Get-FileHash -LiteralPath (Join-Path $moduleRuntime $relative.Replace('/', '\')) -Algorithm SHA256).Hash
        $demoHash = (Get-FileHash -LiteralPath (Join-Path $demoRuntime $relative.Replace('/', '\')) -Algorithm SHA256).Hash
        if ($sourceHash -ne $demoHash) { throw "Demo Libraries hash mismatch: $relative" }
    }

    # 4. Verify the staged website before it replaces anything.
    $stagedFiles = Get-RelativeFiles $staging
    foreach ($file in $stagedFiles) {
        if ($file -notmatch '^(SecureSQLite_Notes\.(html|js)|SpiderBasic/javascript/.+|Libraries/.+)$') {
            throw "Unexpected file in the staged website: $file"
        }
        if ($file -match $userDataPattern) { throw "Database or backup file in the staged website: $file" }
    }
    foreach ($match in [regex]::Matches($html, '(?:src|href)="(?!data:|https?:)([^"?#]+)')) {
        if (-not (Test-Path -LiteralPath (Join-Path $staging $match.Groups[1].Value.Replace('/', '\')) -PathType Leaf)) {
            throw "The compiled HTML references a file that is not staged: $($match.Groups[1].Value)"
        }
    }

    # 5. Swap: the previous Website is set aside, restored if the new one cannot be installed.
    New-Item -ItemType Directory -Path (Split-Path -Parent $website) -Force | Out-Null
    $hadPrevious = Test-Path -LiteralPath $website
    if ($hadPrevious) { Move-Item -LiteralPath $website -Destination $previous }
    try {
        Move-Item -LiteralPath $staging -Destination $website
    } catch {
        $installError = $_
        try {
            if (Test-Path -LiteralPath $website) { Remove-ManagedTree $website (Split-Path -Parent $website) 'Website' }
            if ($hadPrevious) { Move-Item -LiteralPath $previous -Destination $website }
        } catch {
            $preserveStaging = $true
            throw "Website update failed and could not be rolled back. The previous website is preserved at '$previous'. $($_.Exception.Message)"
        }
        throw $installError
    }

    Write-Host "Compiled: $website\SecureSQLite_Notes.html ($($stagedFiles.Count) files)"
    Write-Host 'Start the local web server with .\Start-Server.ps1 and open http://127.0.0.1:8060/SecureSQLite_Notes.html'
} finally {
    if (-not $preserveStaging -and (Test-Path -LiteralPath $stagingRoot)) {
        Remove-ManagedTree $stagingRoot $tempRoot 'SecureSQLite-Website-'
    }
}
