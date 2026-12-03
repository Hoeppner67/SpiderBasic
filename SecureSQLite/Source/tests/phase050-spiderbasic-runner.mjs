import { createServer } from 'node:http';
import { readFile, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { createHash, randomUUID } from 'node:crypto';
import { tmpdir } from 'node:os';
import { dirname, extname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const site = join(root, 'dist', 'phase051');
const executablePath = process.env.PHASE050_BROWSER ||
  join(process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)', 'Microsoft', 'Edge', 'Application', 'msedge.exe');
const mime = {
  '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm',
  '.css': 'text/css', '.json': 'application/json'
};
const PASSWORD_ITERATIONS = 600000;
const BRIDGE_BYTES = 64 * 1048576;

const kdfRecorder = () => {
  globalThis.__SECURE_SQLITE_TEST__ = true;
  const calls = [];
  globalThis.__kdfCalls = calls;
  globalThis.__phase050InstallResolveFault = async handle => {
    const session = globalThis.SecureSQLiteBridge.diagnostics.sessionForTest(handle);
    const hooks = await import('/test/secure-sqlite/src/phase0452e/internal-test-hooks.mjs');
    const engine = hooks.getPersistentSessionTestEngine(session);
    const original = engine.commitSnapshot.bind(engine);
    engine.commitSnapshot = async (...args) => {
      await original(...args);
      throw Object.assign(new Error('Synthetic completion suppression.'), { code: 'STORAGE_COMMIT_UNKNOWN' });
    };
    globalThis.__phase050ResolveEngine = engine;
    globalThis.__phase050RestoreResolveFault = () => { engine.commitSnapshot = original; };
  };
  for (const method of ['deriveKey', 'deriveBits']) {
    const original = SubtleCrypto.prototype[method];
    SubtleCrypto.prototype[method] = function (algorithm, ...rest) {
      calls.push({
        method,
        algorithm: algorithm?.name,
        hash: typeof algorithm?.hash === 'string' ? algorithm.hash : algorithm?.hash?.name,
        iterations: algorithm?.iterations,
        saltBytes: algorithm?.salt?.byteLength
      });
      return original.call(this, algorithm, ...rest);
    };
  }
};

function expectedPatternDigest(size) {
  const bytes = Buffer.allocUnsafe(size);
  for (let position = 0; position < size; position++) {
    bytes[position] = (position * 31 + (position >> 8)) & 255;
  }
  return createHash('sha256').update(bytes).digest('hex');
}

const server = createServer(async (request, response) => {
  try {
    const url = new URL(request.url, 'http://127.0.0.1');
    const filename = resolve(site, '.' + decodeURIComponent(url.pathname));
    const path = relative(site, filename);
    if (path === '' || path === '..' || path.startsWith('..' + sep) || resolve(site, path) !== filename) {
      response.writeHead(404).end();
      return;
    }
    const body = await readFile(filename);
    response.writeHead(200, { 'Content-Type': mime[extname(filename)] || 'application/octet-stream' }).end(body);
  } catch (error) {
    response.writeHead(error.code === 'ENOENT' ? 404 : 500).end();
  }
});

const profile = await mkdtemp(join(tmpdir(), 'secure-sqlite-050-'));
const result = { phase: '0.5.1', status: 'FAIL', syntheticDataOnly: true, executablePath, scenarios: {} };
const diagnostics = [];
let context;

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

try {
  await new Promise((resolveListen, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolveListen);
  });
  const origin = `http://127.0.0.1:${server.address().port}`;
  const launch = async () => {
    const launched = await chromium.launchPersistentContext(profile, { executablePath, headless: true });
    await launched.addInitScript(kdfRecorder);
    return launched;
  };
  const openApp = async (hash) => {
    const page = await context.newPage();
    page.on('pageerror', error => diagnostics.push(`pageerror: ${error.message}`));
    page.on('console', message => {
      if (message.type() === 'error') diagnostics.push(`console: ${message.text()} ${message.location().url}`);
    });
    page.on('response', response => {
      if (response.status() >= 400) diagnostics.push(`http ${response.status()}: ${response.url()}`);
    });
    await page.goto(`${origin}/test/Phase050_IntegrationTest.html#${hash}`);
    return page;
  };
  const waitForState = (page, states, timeout = 300000) => page.waitForFunction(
    expected => expected.includes(document.body.getAttribute('data-phase050-state')),
    states,
    { timeout, polling: 100 }
  );
  const readReport = async (page) => JSON.parse(await page.evaluate(() => document.querySelector('#report').textContent));
  const finishScenario = async (name, page) => {
    await waitForState(page, ['PASSED', 'FAILED']);
    const report = await readReport(page);
    const kdfCalls = await page.evaluate(() => globalThis.__kdfCalls);
    result.scenarios[name] = { state: await page.evaluate(() => document.body.getAttribute('data-phase050-state')), report, kdfCalls };
    assert(result.scenarios[name].state === 'PASSED', `${name} failed: ${JSON.stringify(report.checks.filter(check => !check.ok))}`);
    return { report, kdfCalls };
  };

  context = await launch();
  result.browserVersion = context.browser().version();

  const bridgePage = await openApp('scenario=bridge64');
  const bridge = await finishScenario('bridge64', bridgePage);
  const sourceDigest = bridge.report.checks.find(check => check.name === 'bridge digests match').detail;
  assert(sourceDigest === expectedPatternDigest(BRIDGE_BYTES), 'The 64 MiB digest differs from the independently computed digest.');
  result.scenarios.bridge64.byteLength = BRIDGE_BYTES;
  result.scenarios.bridge64.independentSha256 = sourceDigest;
  await bridgePage.close();

  const database = `synthetic-050-${randomUUID()}`;
  const e2ePage = await openApp(`scenario=e2e&db=${database}&blob=25`);
  const e2e = await finishScenario('e2e', e2ePage);
  const pbkdf2 = e2e.kdfCalls.filter(call => call.algorithm === 'PBKDF2');
  assert(pbkdf2.length >= 8, `Too few PBKDF2 derivations were observed: ${pbkdf2.length}.`);
  assert(pbkdf2.every(call => call.iterations === PASSWORD_ITERATIONS && call.hash === 'SHA-256'),
    'A PBKDF2 derivation did not use 600000 iterations with SHA-256.');
  result.scenarios.e2e.pbkdf2 = { calls: pbkdf2.length, iterations: PASSWORD_ITERATIONS, hash: 'SHA-256' };
  await e2ePage.close();

  const reloadPage = await openApp(`scenario=verify&db=${database}&blob=25`);
  await finishScenario('reloadVerify', reloadPage);
  await reloadPage.close();

  await context.close();
  context = await launch();
  const restartPage = await openApp(`scenario=verify&db=${database}&blob=25`);
  await finishScenario('browserRestartVerify', restartPage);
  await restartPage.close();

  const transactionPage = await openApp(`scenario=transactions&db=synthetic-050-transactions-${randomUUID()}`);
  await finishScenario('sqlTransactions', transactionPage);
  await transactionPage.close();

  const resolvePage = await openApp(`scenario=resolve&db=synthetic-050-resolve-${randomUUID()}`);
  await finishScenario('resolveCommit', resolvePage);
  const resolvedHead = await resolvePage.evaluate(async () => {
    const engine = globalThis.__phase050ResolveEngine;
    const { acquireStorageLock } = await import('/test/secure-sqlite/src/phase0452e/storage-lock.mjs');
    const lock = await acquireStorageLock(engine.databaseName);
    engine.storageLock = lock;
    try {
      const head = await engine.readHead('dataset');
      return { snapshotGeneration: head.snapshotGeneration, operationId: head.operationId };
    } finally {
      await lock.release();
    }
  });
  assert(resolvedHead.snapshotGeneration === 3, `Expected one post-baseline commit, observed generation ${resolvedHead.snapshotGeneration}.`);
  assert(resolvedHead.operationId === 'resolve-unknown-commit', 'The persisted operation identity differs from the resolved commit.');
  result.scenarios.resolveCommit.storageHead = resolvedHead;
  await resolvePage.close();

  const shared = `synthetic-050-tabs-${randomUUID()}`;
  const first = await openApp(`scenario=hold&db=${shared}`);
  await waitForState(first, ['READY', 'FAILED'], 120000);
  assert(await first.evaluate(() => document.body.getAttribute('data-phase050-state')) === 'READY', 'First tab did not become ready.');
  const second = await openApp(`scenario=contend&db=${shared}`);
  await waitForState(second, ['WAITING', 'FAILED'], 120000);
  assert(await second.evaluate(() => document.body.getAttribute('data-phase050-state')) === 'WAITING', 'Second tab was not refused while the first held the lock.');
  await first.evaluate(() => { globalThis.__phase050Command = 'lock'; });
  const firstResult = await finishScenario('multiTabFirst', first);
  await second.evaluate(() => { globalThis.__phase050Command = 'retry'; });
  const secondResult = await finishScenario('multiTabSecond', second);
  const refusals = secondResult.report.checks.filter(check => check.name.startsWith('expected failure') && check.detail === 'STORAGE_BUSY');
  assert(refusals.length === 3, `Expected three refused concurrent opens, saw ${refusals.length}.`);
  assert(firstResult.report.checks.every(check => check.ok), 'First tab recorded a failed check.');
  result.scenarios.multiTabSecond.refusedWhileHeld = refusals.length;

  const packagedExample = await context.newPage();
  packagedExample.on('pageerror', error => diagnostics.push(`package pageerror: ${error.message}`));
  packagedExample.on('console', message => {
    if (message.type() === 'error') diagnostics.push(`package console: ${message.text()} ${message.location().url}`);
  });
  packagedExample.on('response', response => {
    if (response.status() >= 400) diagnostics.push(`package http ${response.status()}: ${response.url()}`);
  });
  await packagedExample.goto(`${origin}/package-smoke/examples/spiderbasic/SecureSQLite_Basic.html`);
  // The example reports its outcome as a "Result: PASSED/FAILED" line in its visible log.
  await packagedExample.waitForFunction(
    () => /Result: (PASSED|FAILED)/.test(document.querySelector('textarea')?.value ?? ''),
    undefined,
    { timeout: 120000, polling: 100 }
  );
  const packageState = await packagedExample.evaluate(() => ({
    state: /Result: (PASSED|FAILED)/.exec(document.querySelector('textarea')?.value ?? '')?.[1],
    diagnosticsAvailable: Object.prototype.hasOwnProperty.call(globalThis.SecureSQLiteBridge, 'diagnostics'),
    bridgeLoaded: typeof globalThis.SecureSQLiteBridge?.startInitialize === 'function'
  }));
  assert(packageState.state === 'PASSED', 'A packaged example from the standalone module did not pass.');
  assert(!packageState.diagnosticsAvailable, 'Test diagnostics leaked into the packaged public bridge.');
  assert(packageState.bridgeLoaded, 'The packaged example did not load the public bridge from its package-relative path.');
  result.scenarios.readyToUsePackage = {
    state: packageState.state,
    diagnosticsAvailable: packageState.diagnosticsAvailable,
    bridgeLoaded: packageState.bridgeLoaded
  };
  await packagedExample.close();

  result.status = 'PASS';
} catch (error) {
  result.error = error.stack || String(error);
  process.exitCode = 1;
} finally {
  result.diagnostics = diagnostics.slice(0, 40);
  if (context) await context.close().catch(() => {});
  await new Promise(resolveClose => server.close(resolveClose));
  await rm(profile, { recursive: true, force: true });
  await writeFile(join(root, 'tests', 'phase051-spiderbasic-edge-result.json'), JSON.stringify(result, null, 2));
  console.log(JSON.stringify({
    status: result.status,
    browserVersion: result.browserVersion,
    scenarios: Object.fromEntries(Object.entries(result.scenarios).map(([name, value]) =>
      [name, { state: value.state, checks: value.report?.checks.length, elapsedMilliseconds: value.report?.elapsedMilliseconds }])),
    error: result.error
  }, null, 2));
}
