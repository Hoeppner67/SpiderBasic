# Phase 7.2 – Manual Manager and IDE acceptance

Status: **PASS after user-confirmed manual acceptance A–G.** This guide remains
for the reproducible internal Phase 7.2 project and does not repeat Phase 7.1's
already confirmed browser tests.

## Safety and preparation

- Use only the synthetic project below. Do not select personal projects or
  files.
- The Manager stores recent-project data under `%APPDATA%`. The launch steps
  below temporarily redirect the Manager process to a folder inside the test
  project and restore the PowerShell environment when it exits.
- Do not automate the Manager, SpiderBasic IDE, browser, or native dialogs.
- Do not change the active SpiderBasic IDE preferences. Block F must remain
  No IDE settings were changed by the assistant. The user-confirmed F result
  is recorded as PASS.
- No version aliases are separate app versions. The existing test-server
  script requires four paths, and all four Phase 7.2 aliases point to the
  same `Export` directory. Do not use its version-switch controls.
- The test server's `Offline` action simulates an Origin outage only. It does
  not disconnect the computer or browser from the network.

### Files

Test root:

`C:\Users\Thors\Documents\Entwicklung\SpiderBasic\SpiderBasic-PWA-Toolkit\Source\Tests\Phase72 Manager-IDE-Acceptance ÖÜ`

Relevant files:

- SpiderBasic app: `ManagerAcceptance.sb`
- Project config: `ManagerAcceptance.pwa.json`
- Export: `Export\`
- Synthetic fixtures: `Assets\test-logo.png`, `Assets\test-photo.png`,
  `Assets\dynamic-fixture.json`
- Project-format fixtures: `Legacy-Project.json`, `Foreign-File.json`,
  `Corrupt-Project.json`, `Unsupported-Project.json`,
  `Missing-Resource.pwa.json`, `ReadOnly-Target.pwa.json`
- Missing-Builder executable: `Tools\No-Builder\PWA-Manager.exe`
- Existing server controller:
  `Source\Tests\Phase71-Control-TestServer.ps1`

## Launch the Manager safely

In PowerShell:

```powershell
$test = 'C:\Users\Thors\Documents\Entwicklung\SpiderBasic\SpiderBasic-PWA-Toolkit\Source\Tests\Phase72 Manager-IDE-Acceptance ÖÜ'
$oldAppData = $env:APPDATA
$env:APPDATA = Join-Path $test 'Temporary-AppData'
New-Item -ItemType Directory -Path $env:APPDATA -Force | Out-Null
try {
    & (Join-Path $test 'Tools\PWA-Manager.exe') (Join-Path $test 'ManagerAcceptance.pwa.json')
} finally {
    $env:APPDATA = $oldAppData
}
```

Wait for the Manager window to close before using the same PowerShell window
for another Manager launch. This confines its recent-project data to
`Temporary-AppData`.

## Manual blocks A–G

For each block, record PASS, FAIL, or NOT TESTED. Do not infer a GUI or IDE
result from the automated CLI checks.

### A — Manager startup and project loading

1. Launch the test Manager using the safe command above.
2. Confirm the title/status identifies PWA Manager 0.7.0 and the configured
   `SpiderBasic PWA Manager and IDE Test` project loads.
3. Inspect the `Allgemein`, `Icons`, `Ressourcen`, `Offline`, and `Diagnose`
   pages. Confirm the visible controls are usable and that the window can be
   resized.
4. On `Diagnose`, click `Diagnose`, then `Bericht speichern` and save only
   under the test root. Confirm a report is produced; do not copy it to a
   personal location.
5. Close the Manager and report the visible result and any error text.

Expected: the project loads, page controls remain responsive, and diagnostics
complete without an unhandled failure.

### B — Project files and save protection

1. Reopen the valid `ManagerAcceptance.pwa.json` using the safe launch command.
2. Change a harmless synthetic value such as `App-Name`, then use `Speichern`
   and reopen the same project to verify the change persisted.
3. Use `Speichern unter` to create a second `.pwa.json` under the test root.
4. Close the Manager. Launch it separately with each of
   `Foreign-File.json`, `Corrupt-Project.json`, `Unsupported-Project.json`,
   and `Missing-Resource.pwa.json`. Observe the Manager's validation/error
   response; do not save over these fixtures.
5. If testing `Legacy-Project.json`, first copy it to a new file under the
   test root and operate only on that copy.
6. Optional read-only check: note the SHA-256 and read-only attribute of
   `ReadOnly-Target.pwa.json`, launch it, change one harmless synthetic field,
   and click `Speichern`. Do not clear the read-only attribute. Confirm the
   save is rejected and the file hash and attribute are unchanged; if it
   changes, stop and record FAIL without further writes.

Expected: a new project can be saved; foreign, malformed, unsupported, or
invalid fixtures are rejected or reported; the optional read-only save is
rejected without altering its fixture.

### C — Manifest and icons

1. Open `ManagerAcceptance.pwa.json`.
2. On `Allgemein`, change a synthetic description, theme colour, or app version.
   Do not change the app identity, scope, or output directory.
3. On `Icons`, use `PNG auswählen` and select the test-root
   `Assets\test-logo.png`. Keep generated icon destinations under `Export`.
4. Click `Speichern`, then `Prüfen` and `PWA erstellen`.
5. Use `Export öffnen` and `Manifest öffnen`. Confirm the manifest uses
   relative `./assets/...` icon paths and that the six generated icon files
   are present under `Export\assets`.

Expected: validation succeeds, manifest changes reflect the synthetic values,
and icon targets stay within the test export.

### D — Resource and offline settings

1. In `Ressourcen`, inspect the resource list and the `Offline verfügbar`
   control. Use `Quelldateien hinzufügen` to add only
   `Assets\test-photo.png` or `Assets\dynamic-fixture.json`; use an `assets/...`
   relative target and mark it offline.
2. Use `App-Datei aufnehmen` only for an existing file in `Export`.
3. In `Offline`, inspect `Automatische Ressourcenerkennung`,
   `Statische HTML/CSS/JavaScript-Analyse`, and `Navigations-Fallback auf die
   Einstiegsdatei`. Leave `Begrenzten Runtime-Cache aktivieren` off unless
   testing an explicit allowlist with a synthetic resource.
4. Click `Speichern`, `Prüfen`, `Dry-Run`, and `Diagnose`. Save any report
   under the test root.
5. Click `PWA erstellen`; inspect `Export\sw.js` and verify the selected
   synthetic resource is included only when configured as offline.

Expected: resource source and relative target are shown accurately, dry-run
does not publish PWA files, and a normal build reflects the selected offline
resources.

### E — Builder success and error reporting

1. With the valid project open, click `Prüfen`, `Dry-Run`, and `PWA erstellen`.
   Observe the Manager status after each action.
2. Close it and launch `Tools\No-Builder\PWA-Manager.exe` with the valid config
   using the same temporary `APPDATA` pattern. Observe the missing-Builder
   diagnostic; do not copy executables into that fixture folder.
3. Reopen the normal Manager and project. Use
   `Missing-Resource.pwa.json` to observe a validation failure. Do not change
   the fixture to make the failure disappear.
4. Report whether errors are visible and whether the Manager remains usable.

Expected: valid operations report success; missing Builder/resource cases
show an actionable failure rather than a success-shaped result.

### F — SpiderBasic IDE external tool

**User-confirmed PASS.** Do not modify the active SpiderBasic IDE preferences
or `SpiderBasic.prefs` during reproduction. No assistant-side IDE settings
change was used.

If a disposable IDE/settings environment is separately approved and supplied:

1. In that disposable environment, open `Tools / Config tools`.
2. Add a tool whose program is the full path to
   `Tools\PWA-Manager.exe`, and whose argument is the quoted absolute path to
   `ManagerAcceptance.pwa.json`. Set its working directory to the test root.
3. Select `Menu Or Shortcut`; leave `Run hidden` disabled. Do not use an
   automatic post-compile trigger; SpiderBasic documents no trigger specific
   to completion of a Web-App export.
4. Invoke the menu item after an export and confirm the Manager opens the
   specified project. Remove the test tool in the disposable environment.

The documented `%PROJECT` token represents the open IDE project, not the
Web-App export directory. Do not substitute `%EXECUTABLE` for an export path.
The active IDE remains untouched; this historical result does not imply that
the assistant changed IDE settings.

### G — Re-export and browser launch

1. In SpiderBasic IDE, open `ManagerAcceptance.sb`. Do not change IDE settings
   or `SpiderBasic.prefs`. Make a small synthetic visible-text change and
   export the app to the existing `Export` directory using the normal
   SpiderBasic 4.00 web-app export flow. Do not run the build script with
   `-Rebuild`; that option preserves old output but recreates the test config.
2. Open `ManagerAcceptance.pwa.json` in the normal test Manager. Confirm the
   output directory, relative scope, icons, and managed synthetic resources
   are still configured. Set application version to `1.0.1-phase72`, save,
   then click `Prüfen` and `PWA erstellen`.
3. Start the existing control server, using the test root:

```powershell
$test = 'C:\Users\Thors\Documents\Entwicklung\SpiderBasic\SpiderBasic-PWA-Toolkit\Source\Tests\Phase72 Manager-IDE-Acceptance ÖÜ'
$server = 'C:\Users\Thors\Documents\Entwicklung\SpiderBasic\SpiderBasic-PWA-Toolkit\Source\Tests\Phase71-Control-TestServer.ps1'
& $server -Action Start -TestRoot $test
$metadata = Get-Content -LiteralPath (Join-Path $test '.phase71-server.json') -Raw | ConvertFrom-Json
$url = "http://127.0.0.1:$($metadata.port)/index.html"
$url
```

4. In a separate PowerShell window, open only the prepared isolated Edge
   profile (do not use a personal profile):

```powershell
$edge = 'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
$profile = 'C:\Users\Thors\AppData\Local\Temp\PWA-Phase71-09898aa559f64914a395003ba864c9cc\EdgeProfile'
$url = Read-Host 'Paste the loopback URL printed by the server PowerShell window'
& $edge "--user-data-dir=$profile" --new-window $url
```
Copy the printed loopback URL (including its dynamic port) when prompted.
Confirm the changed visible text and app version. This is a manual browser
check; do not use the browser console or automate native browser dialogs.
The alias paths for `101`, `failed`, and `recovery` are not distinct builds
and must not be used to claim update behavior.

To simulate an Origin outage only, use
`& $server -Action Offline -TestRoot $test`, and restore the Origin with
`& $server -Action Online -TestRoot $test`. Neither command disconnects the
machine from the network. A full network-offline test is not part of this
acceptance. Stop the owned test server when finished:

```powershell
& $server -Action Stop -TestRoot $test
```

Expected: the current generated export is served from the same loopback
Origin, the updated app/version appears, Origin outage and network-offline
limitations are not conflated, and the test server stops through its own
ownership-checked controller.

## Result template

Reply with only the actual manual results; do not infer missing observations:

```text
Phase 7.2 Manager/IDE acceptance
A — Manager startup and project loading: PASS (user-confirmed)
B — Project files and save protection: PASS (user-confirmed)
C — Manifest and icons: PASS (user-confirmed)
D — Resource and offline settings: PASS (user-confirmed)
E — Builder success and error reporting: PASS (user-confirmed)
F — SpiderBasic IDE external tool: PASS (user-confirmed)
G — Re-export and browser launch: PASS (user-confirmed)
Observed error text (if any):
Test server stopped: YES / NO
```

Phase 7.2 is **PASS**. Do not treat Phase 7.1's 7/7 browser result as
Phase 7.2 acceptance; this guide records the separate 7/7 Manager/IDE result.
