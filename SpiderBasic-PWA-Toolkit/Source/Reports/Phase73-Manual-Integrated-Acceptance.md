# Phase 7.3.2 – Manual integrated browser acceptance

Status: **USER-CONFIRMED PASS (6/6)**. The user reports that the manual blocks
A–F below were performed and passed. Do not repeat the passed checks unless a
specific technical issue requires it. This result is separate from automated
evidence in `Phase73-IntegratedApplication-TestReport.md`; no extra
observations are inferred. Do not enter commands in the browser developer
console.

| Block | Description | User-confirmed result |
|---|---|---|
| A | WebUI surface and initialization | PASS |
| B | Encrypted database and record management | PASS |
| C | Installation and offline restart | PASS |
| D | DirtyGuard and persistent storage | PASS |
| E | Update and recovery with data retention | PASS |
| F | Multiple application instances and database conflicts | PASS |

Historical copyable commands and procedural notes are retained below for
reproducibility; they are not instructions to repeat this accepted run.

The internal application uses SpiderBasic 4.00, PWA 0.7.0, WebUI 1.0.1 and
SecureSQLite 1.0.0. It is for synthetic records only.

## Paths and safe test boundaries

```powershell
$test = 'C:\Users\Thors\Documents\Entwicklung\SpiderBasic\SpiderBasic-PWA-Toolkit\Source\Tests\Phase73'
$server = 'C:\Users\Thors\Documents\Entwicklung\SpiderBasic\SpiderBasic-PWA-Toolkit\Source\Tests\Phase71-Control-TestServer.ps1'
$edge = 'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
$profile = 'C:\Users\Thors\AppData\Local\Temp\PWA-Phase732-Manual'
```

Only use this isolated Edge profile and the existing loopback test-server
controller. Do not change personal browser profiles, system networking or port
reservations. The `Offline` action below only makes this test Origin
unreachable; it does not switch Windows or the browser offline. No actual
storage exhaustion is part of these tests. Use a synthetic database name,
synthetic records and a runtime-only synthetic password. Never put passwords
in source, LocalStorage, reports or logs.

## Start the server and open the app

Start (or verify) the owned server, then explicitly set the baseline candidate
and return the test Origin online. If a server is already running, its dynamic
port and Origin are retained.

```powershell
& $server -Action Start -TestRoot $test
& $server -Action SetVersion -Version 100 -TestRoot $test
& $server -Action Online -TestRoot $test
$metadata = Get-Content -LiteralPath (Join-Path $test '.phase71-server.json') -Raw | ConvertFrom-Json
$state = Get-Content -LiteralPath (Join-Path $test '.phase71-state.json') -Raw | ConvertFrom-Json
$url = "http://127.0.0.1:$($metadata.port)/index.html"
"URL: $url; Version: $($state.version); Mode: $($state.mode)"
Invoke-WebRequest -Uri $url -Method Head -Proxy $null | Select-Object StatusCode
```

Open the app in the existing isolated Edge profile. This launches a browser
window; it does not automate browser or native dialogs.

```powershell
& $edge "--user-data-dir=$profile" --new-window $url
```

Wait for the page to finish initializing. The UI title is
**Phase 7.3 - Integrated PWA**. Do not use a different origin or port during
the version-switch tests.

## A – WebUI, initialization and current status

1. Confirm the page shows **Encrypted record test**, **Synthetic records**,
   and **PWA status**.
2. Confirm the database message reaches its ready state.
3. In the PWA status text, check the displayed toolkit/app/Builder versions,
   cache version, PWA support, online/offline-ready state, install
   availability, update availability, and DirtyGuard state.
4. Confirm the PWA message reports no error at baseline.

Record any missing status or visible error. Do not infer success from the
automated WebUI-rendering result.

## B – Create, persist, reload and reopen synthetic records

1. Enter a new synthetic database name and a synthetic password of at least
   ten characters; click **Create new database**.
2. Enter a synthetic label and description; click **Save**.
3. Confirm the row appears in the record list and note its displayed ID.
4. Change the label or description. Confirm the visible DirtyGuard status
   becomes active. Click **Save** and confirm DirtyGuard clears only after the
   persistent operation succeeds.
5. Click **Reload page**. After initialization, enter the same database name
   and password and click **Unlock database**. Use **Load** with the displayed
   record ID if needed; confirm the saved values remain.
6. Lock the database with **Lock database**. Try a deliberately incorrect
   synthetic password once and confirm it is rejected. Then unlock with the
   correct password and confirm the record remains readable.
7. Optionally use **New**, **Delete**, and **Discard** with synthetic data;
   verify each visible result before proceeding.

Do not treat entering a password or seeing a row before commit as proof of
persistence. The app does not expose a fault-injection control for an
ambiguous commit. Click **Resolve commit** only if the app explicitly reports
that a commit outcome is unknown; otherwise report that case as NOT TESTED.

## C – Installation and test-Origin outage

1. If Edge offers an installation option, use it manually. Native installation
   and standalone dialogs must not be automated. If no option is offered,
   record that browser limitation.
2. Confirm the app reports offline readiness before the outage.
3. Make only the test Origin unreachable:

   ```powershell
   & $server -Action Offline -TestRoot $test
   ```

4. In the app, click **Reload page**. If the cached app opens, unlock the
   database and verify the previously committed synthetic record. Perform one
   synthetic insert/update and **Save** if this is within the user's planned
   checks.
5. Reload again with **Reload page**, unlock, and confirm the committed
   synthetic value remains available.
6. Restore the Origin:

   ```powershell
   & $server -Action Online -TestRoot $test
   ```

This is a controlled Origin outage, not a complete network-offline state.
Do not report it as an OS/browser network-offline test.

## D – DirtyGuard, discard and persistent write controls

1. Unlock the database. Change a synthetic record and confirm DirtyGuard is
   active before saving.
2. Click **Save** and wait for the result. Confirm the saved value is listed
   and DirtyGuard returns to inactive only after commit success.
3. Change another value and click **Discard**. Confirm the unsaved value is
   discarded and DirtyGuard returns to inactive.
4. Click **Reload page**, unlock again, and verify only the committed value
   remains.
5. If a database operation is visibly unresolved, use **Resolve commit** once
   as directed by its message. Do not retry the original write or infer an
   ambiguous-commit result when no such fault occurred.

Record any error message and whether the app kept unconfirmed data protected.

## E – Successful update, failed update and recovery

Use one app tab for applying updates. Close other app tabs manually before
clicking **Apply update**; the public update API can refuse application while
other tabs remain open.

### Valid 1.0.1 update

```powershell
& $server -Action SetVersion -Version 101 -TestRoot $test
```

1. In the app click **Check update**. Confirm the update-available status or
   event.
2. Click **Apply update** and wait for the app to reload.
3. Confirm the displayed app version is 1.0.1 and the saved record is still
   readable after unlocking.

### Intentionally failed candidate

```powershell
& $server -Action SetVersion -Version failed -TestRoot $test
```

1. Click **Check update**. The candidate intentionally omits
   `Libraries/secure-sqlite-core.js`, which the worker requires in its
   precache.
2. Observe the error/status text and update events. Do not repeatedly apply
   the rejected candidate.
3. Reload and confirm the previous working app remains available and the
   previously committed record can still be unlocked and read.

### Valid recovery candidate

```powershell
& $server -Action SetVersion -Version recovery -TestRoot $test
```

1. Click **Check update** and confirm the valid recovery candidate is
   recognized as a new update.
2. Ensure other app tabs are closed, then click **Apply update** once.
3. Confirm the displayed app version is 1.0.2 and inspect the actual cache
   version shown in the PWA status.
4. Unlock the database and verify the saved synthetic record. If the final
   read/write regression does not complete, record that explicitly rather
   than assuming recovery data retention.

The failed and recovery candidates both identify as app 1.0.2 but have
different worker/cache identities. A worker becoming active alone does not
prove that the database regression passed.

## F – Multiple instances and update coordination

1. With the same isolated profile and current test Origin, open a second
   window:

   ```powershell
   & $edge "--user-data-dir=$profile" --new-window $url
   ```

2. Observe whether both pages initialize. Unlock the same synthetic database
   and record the actual on-screen result; do not assume cross-tab locking or
   synchronization.
3. Make and commit a different synthetic change in one window, then reload
   the other and record what it actually displays.
4. If testing update coordination, switch to a candidate with the server
   command in section E and attempt **Check update** / **Apply update** while
   both app windows are open. Record any public API message. Close the other
   app window manually and retry only if appropriate.
5. Confirm the stored synthetic record remains intact after any update
   attempt.

PASS only for behavior directly observed. Do not claim cross-window database
locking or concurrent-write safety from a successful page load.

## Test-server commands

All commands use the same owned controller and test root:

```powershell
# Baseline 1.0.0
& $server -Action SetVersion -Version 100 -TestRoot $test

# Valid 1.0.1
& $server -Action SetVersion -Version 101 -TestRoot $test

# Intentionally failed 1.0.2
& $server -Action SetVersion -Version failed -TestRoot $test

# Valid recovery 1.0.2
& $server -Action SetVersion -Version recovery -TestRoot $test

# Controlled outage of this loopback Origin only
& $server -Action Offline -TestRoot $test

# Restore this loopback Origin
& $server -Action Online -TestRoot $test

# Stop only the server verified by its ownership metadata
& $server -Action Stop -TestRoot $test
```

## Result template

The user-confirmed results are recorded at the beginning of this guide:
A–F **6/6 PASS**. No additional manual sub-results were supplied.
Automated browser network-offline emulation passed separately; no separate
manual result for full operating-system network-offline mode is inferred.
Integrated ambiguous-commit injection remains **BLOCKED / NOT TESTED** under
the approved deferral. The owned test server was stopped through its
controller after verifying its identity.
