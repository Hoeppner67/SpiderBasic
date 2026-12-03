import { createServer } from 'node:http';
import { readFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, extname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright-core';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const executablePath = process.env.PHASE0452F_BROWSER ||
  join(process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)', 'Microsoft', 'Edge', 'Application', 'msedge.exe');
const mime = { '.html': 'text/html', '.mjs': 'text/javascript', '.js': 'text/javascript', '.wasm': 'application/wasm' };
function withTimeout(promise, milliseconds, message) {
  let timer;
  return Promise.race([
    promise,
    new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(message)), milliseconds); })
  ]).finally(() => clearTimeout(timer));
}
let signalCommitPause;
let commitPause = new Promise(resolve => { signalCommitPause = resolve; });
const server = createServer(async (request, response) => {
  try {
    const url = new URL(request.url, 'http://127.0.0.1');
    if (url.pathname === '/__phase0452g/commit-paused' && request.method === 'POST') {
      request.resume();
      response.writeHead(204).end();
      signalCommitPause();
      return;
    }
    const filename = resolve(root, '.' + decodeURIComponent(url.pathname));
    const path = relative(root, filename);
    if (path === '' || path === '..' || path.startsWith('..' + sep) || resolve(root, path) !== filename) {
      response.writeHead(404).end();
      return;
    }
    const body = await readFile(filename);
    response.writeHead(200, { 'Content-Type': mime[extname(filename)] || 'application/octet-stream' }).end(body);
  } catch (error) {
    response.writeHead(error.code === 'ENOENT' ? 404 : 500).end();
  }
});

const profile = await mkdtemp(join(tmpdir(), 'secure-sqlite-0452f-'));
const databaseName = `synthetic-0452f-restart-${randomUUID()}`;
const result = { status: 'FAIL', syntheticDataOnly: true, executablePath, checks: {} };
let context;
try {
  await new Promise((resolveListen, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolveListen);
  });
  const origin = `http://127.0.0.1:${server.address().port}`;
  const launch = () => chromium.launchPersistentContext(profile, { executablePath, headless: true });
  const pageForTest = async () => {
    const page = await context.newPage();
    await page.goto(`${origin}/examples/browser/Phase0452b_IndexedDBValidationTest.html`);
    return page;
  };
  context = await launch();
  result.browserVersion = context.browser().version();
  let page = await pageForTest();
  result.checks.atomic = await page.evaluate(async () =>
    (await import('/tests/phase0452e-storage-atomic.mjs')).runAtomicEnvelopeRegression());
  result.checks.commitFailure = await page.evaluate(async () =>
    (await import('/tests/phase0452e-browser-integration.mjs')).runCommitFailureRegression());
  result.checks.passwordChange = await page.evaluate(async () =>
    (await import('/tests/phase0452e-browser-integration.mjs')).runPasswordChangeRegression());
  result.checks.backupRoundtrips = await page.evaluate(async () =>
    (await import('/tests/phase0452e-browser-integration.mjs')).runBackupRoundtripRegression());
  result.checks.backupImportFailures = await page.evaluate(async () =>
    (await import('/tests/phase0452e-browser-integration.mjs')).runBackupImportFailureRegression());
  result.checks.backup25MiB = await page.evaluate(async () =>
    (await import('/tests/phase0452e-browser-integration.mjs')).runBackupLargeRoundtripRegression());
  result.checks.prepareReload = await page.evaluate(async () =>
    (await import('/tests/phase0452e-browser-integration.mjs')).prepareReload());
  await page.reload();
  result.checks.firstReload = await page.evaluate(async () =>
    (await import('/tests/phase0452e-browser-integration.mjs')).resumeBeforeSecondReload());
  await page.reload();
  result.checks.secondReload = await page.evaluate(async () =>
    (await import('/tests/phase0452e-browser-integration.mjs')).verifyAfterReload());

  await page.evaluate(async name => {
    const init = (await import('/dist/phase0443_5/sqlcipher.mjs')).default;
    const { createPersistentDataset } = await import('/src/phase0452e/persistent-session.mjs');
    const session = await createPersistentDataset({
      module: await init(), databaseName: name, password: 'synthetic-restart-password'
    });
    await session.exec('CREATE TABLE restart_test (value TEXT)');
    await session.exec('INSERT INTO restart_test VALUES (?)', ['confirmed']);
    await session.commit('restart-commit');
    await session.release();
  }, databaseName);
  await context.close();
  context = await launch();
  page = await pageForTest();
  result.checks.browserRestart = await page.evaluate(async name => {
    const init = (await import('/dist/phase0443_5/sqlcipher.mjs')).default;
    const { openPersistentDataset } = await import('/src/phase0452e/persistent-session.mjs');
    const session = await openPersistentDataset({
      module: await init(), databaseName: name, password: 'synthetic-restart-password'
    });
    try {
      const rows = await session.query('SELECT value FROM restart_test');
      if (rows.length !== 1 || rows[0].value !== 'confirmed') throw new Error('Restart lost confirmed data.');
    } finally {
      await session.release();
    }
    await new Promise((resolveDelete, reject) => {
      const request = indexedDB.deleteDatabase(name);
      request.onsuccess = resolveDelete;
      request.onerror = () => reject(request.error);
      request.onblocked = () => reject(new Error('Synthetic restart database cleanup was blocked.'));
    });
    return { status: 'PASS', checks: ['browser-restart', 'confirmed-data', 'lock-available'] };
  }, databaseName);
  const stress = await page.evaluate(async () =>
    (await import('/tests/phase0452g-stress.mjs')).runPhase0452gStress());
  result.checks.stress = stress.checks;
  result.checks.reloadWhileLocked = [];
  for (let run = 0; run < 3; run++) {
    await page.reload();
    result.checks.reloadWhileLocked.push(await page.evaluate(async () =>
      (await import('/tests/phase0452g-stress.mjs')).resumePhase0452gHeldLockReload()));
  }
  result.checks.commitAbortExplicitRetry = [];
  for (let run = 0; run < 3; run++) {
    result.checks.commitAbortExplicitRetry.push(await page.evaluate(async () =>
      (await import('/tests/phase0452e-browser-integration.mjs')).runCommitFailureRegression()));
  }
  const stopBrowserProcessTree = async () => {
    const escapedProfile = profile.replace(/'/g, "''");
    const script = `$profile = '${escapedProfile}'; $all = @(Get-CimInstance Win32_Process); ` +
      '$roots = @($all | Where-Object { $_.Name -eq \"msedge.exe\" -and $_.CommandLine ' +
      '-and $_.CommandLine.Contains($profile) -and $_.CommandLine -notmatch \"--type=\" }); ' +
      'if ($roots.Count -ne 1) { throw \"Expected one isolated Edge browser process; found $($roots.Count).\" }; ' +
      '$rootPid = [int]$roots[0].ProcessId; ' +
      '$ids = [System.Collections.Generic.HashSet[int]]::new(); [void]$ids.Add($rootPid); ' +
      '$changed = $true; while ($changed) { $changed = $false; foreach ($p in $all) {' +
      'if ($ids.Contains([int]$p.ParentProcessId) -and $ids.Add([int]$p.ProcessId)) { $changed = $true } } }; ' +
      'foreach ($id in @($ids | Sort-Object -Descending)) { ' +
      'Stop-Process -Id $id -Force -ErrorAction SilentlyContinue }; ' +
      'for ($i = 0; $i -lt 100 -and (Get-Process -Id $rootPid -ErrorAction SilentlyContinue); $i++) {' +
      'Start-Sleep -Milliseconds 100 }; if (Get-Process -Id $rootPid -ErrorAction SilentlyContinue) {' +
      'throw \"Isolated Edge process did not terminate.\" }; ' +
      '[pscustomobject]@{ rootPid = $rootPid; terminatedProcessIds = @($ids) } | ConvertTo-Json -Compress';
    const killed = execFileSync('powershell.exe', [
      '-NoLogo', '-NoProfile', '-NonInteractive', '-Command', script
    ], { encoding: 'utf8', windowsHide: true }).trim();
    context = null;
    const processResult = JSON.parse(killed);
    return { browserPid: processResult.rootPid, terminatedProcessIds: processResult.terminatedProcessIds };
  };
  const openAfterCrash = async (name, expectedRows, expectedGeneration) => {
    context = await launch();
    page = await pageForTest();
    const crashPage = page;
    return crashPage.evaluate(async ({ name, expectedRows, expectedGeneration }) => {
      const init = (await import('/dist/phase0443_5/sqlcipher.mjs')).default;
      const { openPersistentDataset } = await import('/src/phase0452e/persistent-session.mjs');
      const module = await init();
      let wrongPasswordRejected = false;
      try {
        await openPersistentDataset({ module, databaseName: name, password: 'synthetic-wrong-password' });
      } catch (error) {
        wrongPasswordRejected = error.code === 'ERR_ENVELOPE_AUTH';
      }
      if (!wrongPasswordRejected) throw new Error('Crash recovery did not require the correct password.');
      const session = await openPersistentDataset({
        module, databaseName: name, password: 'synthetic-crash-password'
      });
      try {
        const rows = await session.query('SELECT value FROM crash_test ORDER BY value');
        if (rows.map(row => row.value).join(',') !== expectedRows.join(',')) {
          throw new Error('Crash recovery returned unconfirmed or inconsistent data.');
        }
        const testHooks = await import('/src/phase0452e/internal-test-hooks.mjs');
        const head = await testHooks.getPersistentSessionTestEngine(session).readHead('dataset');
        if (head.snapshotGeneration !== expectedGeneration) {
          throw new Error('Crash recovery accepted an unconfirmed snapshot generation.');
        }
      } finally {
        await session.release();
      }
      await new Promise((resolveDelete, reject) => {
        const request = indexedDB.deleteDatabase(name);
        request.onsuccess = resolveDelete;
        request.onerror = () => reject(request.error);
        request.onblocked = () => reject(new Error('Synthetic crash database cleanup was blocked.'));
      });
      return { status: 'PASS', checks: ['password-required', 'lock-available', 'confirmed-data', 'snapshot-consistent'] };
    }, { name, expectedRows, expectedGeneration });
  };

  const unlockedCrashName = `synthetic-0452g-unlocked-${randomUUID()}`;
  await page.evaluate(async name => {
    const init = (await import('/dist/phase0443_5/sqlcipher.mjs')).default;
    const { createPersistentDataset } = await import('/src/phase0452e/persistent-session.mjs');
    const session = await createPersistentDataset({
      module: await init(), databaseName: name, password: 'synthetic-crash-password'
    });
    await session.exec('CREATE TABLE crash_test (value INTEGER)');
    await session.exec('INSERT INTO crash_test VALUES (11)');
    await session.commit('unlocked-crash-baseline');
    window.phase0452gCrashSession = session;
  }, unlockedCrashName);
  result.checks.processAbortDuringUnlockedSession = await stopBrowserProcessTree();
  result.checks.processAbortDuringUnlockedSession.recovery = await openAfterCrash(unlockedCrashName, ['11'], 2);

  const commitCrashName = `synthetic-0452g-commit-${randomUUID()}`;
  commitPause = new Promise(resolve => { signalCommitPause = resolve; });
  const pendingCommitTest = page.evaluate(async name => {
    const init = (await import('/dist/phase0443_5/sqlcipher.mjs')).default;
    const { createPersistentDataset } = await import('/src/phase0452e/persistent-session.mjs');
    const { getPersistentSessionTestEngine } = await import('/src/phase0452e/internal-test-hooks.mjs');
    const { installIndexedDBStorageTestHook } = await import('/src/phase0452/internal-test-hooks.mjs');
    const session = await createPersistentDataset({
      module: await init(), databaseName: name, password: 'synthetic-crash-password'
    });
    await session.exec('CREATE TABLE crash_test (value INTEGER)');
    await session.exec('INSERT INTO crash_test VALUES (21)');
    await session.commit('commit-crash-baseline');
    await session.exec('INSERT INTO crash_test VALUES (22)');
    installIndexedDBStorageTestHook(getPersistentSessionTestEngine(session), stage => {
      if (stage !== 'commit_after_snapshot_put') return null;
      navigator.sendBeacon('/__phase0452g/commit-paused', 'synthetic-inflight-commit');
      const deadline = performance.now() + 25000;
      while (performance.now() < deadline) {}
    });
    window.phase0452gPendingCommit = session.commit('commit-crash-unconfirmed');
    window.phase0452gPendingCommit.catch(() => {});
  }, commitCrashName);
  pendingCommitTest.catch(() => {});
  await withTimeout(commitPause, 30000, 'Commit did not reach the in-transaction crash point.');
  result.checks.processAbortDuringCommit = await stopBrowserProcessTree();
  result.checks.processAbortDuringCommit.recovery = await openAfterCrash(commitCrashName, ['21'], 2);

  if (process.env.PHASE0452F_BENCHMARK === '1') {
    result.benchmark = [];
    const sizes = (process.env.PHASE0452F_SIZES_MIB || '1,5,10').split(',').map(Number);
    if (sizes.some(size => !Number.isInteger(size) || size < 1 || size > 100)) {
      throw new Error('Benchmark sizes must be whole MiB values between 1 and 100.');
    }
    for (const sizeMiB of sizes) for (let run = 0; run < 3; run++) {
      const name = `synthetic-0452f-benchmark-${randomUUID()}`;
      result.benchmark.push(await page.evaluate(async ({ databaseName, sizeMiB }) => {
        const init = (await import('/dist/phase0443_5/sqlcipher.mjs')).default;
        const { createPersistentDataset, openPersistentDataset } =
          await import('/src/phase0452e/persistent-session.mjs');
        const { getPersistentSessionTestEngine } = await import('/src/phase0452e/internal-test-hooks.mjs');
        const password = 'synthetic-benchmark-password';
        const times = {};
        let session;
        const measure = async (label, operation) => {
          const start = performance.now();
          const value = await operation();
          times[label] = performance.now() - start;
          return value;
        };
        try {
          const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
          await measure('pbkdf2Ms', () => crypto.subtle.deriveBits({
            name: 'PBKDF2', salt: crypto.getRandomValues(new Uint8Array(16)),
            iterations: 600000, hash: 'SHA-256'
          }, key, 256));
          const module = await init();
          session = await measure('initializeMs', () => createPersistentDataset({ module, databaseName, password }));
          await session.exec('CREATE TABLE benchmark (data BLOB, marker INTEGER)');
          const dataBytes = sizeMiB * 1048576;
          await session.exec('INSERT INTO benchmark VALUES (zeroblob(?), 0)', [dataBytes]);
          for (let i = 1; i <= 3; i++) {
            await session.exec('UPDATE benchmark SET marker = ?', [i]);
            await measure(`commit${i}Ms`, () => session.commit(`benchmark-${i}`));
          }
          const state = await getPersistentSessionTestEngine(session).readHeadAndSnapshot('dataset');
          const snapshotBytes = state.snapshot.bytes.byteLength;
          if (snapshotBytes < dataBytes) throw new Error('Benchmark snapshot is unexpectedly small.');
          const storage = await navigator.storage.estimate();
          await session.release();
          session = null;
          session = await measure('bootstrapMs', () => openPersistentDataset({ module, databaseName, password }));
          const rows = await session.query('SELECT length(data) AS size, marker FROM benchmark');
          if (rows.length !== 1 || rows[0].size !== String(dataBytes) || rows[0].marker !== '3') {
            throw new Error('Benchmark reopen did not return the committed data.');
          }
          return { sizeMiB, times, snapshotBytes, originUsageBytes: storage.usage, originQuotaBytes: storage.quota };
        } finally {
          if (session) await session.release();
          await new Promise((resolveDelete, reject) => {
            const request = indexedDB.deleteDatabase(databaseName);
            request.onsuccess = resolveDelete;
            request.onerror = () => reject(request.error);
            request.onblocked = () => reject(new Error('Synthetic benchmark cleanup was blocked.'));
          });
        }
      }, { databaseName: name, sizeMiB }));
      await page.reload();
    }
  }
  result.status = 'PASS';
} catch (error) {
  result.error = { name: error.name, message: error.message, stack: error.stack };
  process.exitCode = 1;
} finally {
  if (context) await context.close();
  await new Promise(resolveClose => server.close(resolveClose));
  await rm(profile, { recursive: true, force: true });
  console.log(JSON.stringify(result, null, 2));
}
