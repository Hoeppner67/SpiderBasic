import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const root = process.argv[2] ?? 'http://127.0.0.1:41732/dist/phase042/';
const edge = join(process.env['ProgramFiles(x86)'], 'Microsoft', 'Edge', 'Application', 'msedge.exe');
const profile = await mkdtemp(join(tmpdir(), 'sqlcipher-phase042-'));
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const child = spawn(edge, [
  '--headless=new', '--remote-debugging-address=127.0.0.1', '--remote-debugging-port=0',
  `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check',
  '--disable-background-networking', 'about:blank'
], { stdio: 'ignore' });
let exited = false;
child.once('exit', () => { exited = true; });
let socket;
const pending = new Map();
const externalRequests = [];
let requestId = 0;
const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
  const id = ++requestId;
  pending.set(id, { resolve, reject });
  socket.send(JSON.stringify({ id, method, params, sessionId }));
});

async function main() {
  let endpoint;
  for (let i = 0; i < 100; i++) {
    if (exited) throw new Error('Edge terminated before DevTools was ready.');
    try {
      endpoint = await readFile(join(profile, 'DevToolsActivePort'), 'utf8');
      break;
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
      await sleep(100);
    }
  }
  if (!endpoint) throw new Error('Edge DevTools timed out.');
  const [port, path] = endpoint.trim().split('\n');
  socket = new WebSocket(`ws://127.0.0.1:${port}${path}`);
  await new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true });
    socket.addEventListener('error', reject, { once: true });
  });
  socket.addEventListener('message', event => {
    const message = JSON.parse(event.data);
    if (message.id && pending.has(message.id)) {
      const request = pending.get(message.id);
      pending.delete(message.id);
      if (message.error) request.reject(new Error(message.error.message));
      else request.resolve(message.result);
    } else if (message.method === 'Network.requestWillBeSent') {
      const url = message.params.request.url;
      if (/^https?:/i.test(url) && new URL(url).origin !== new URL(root).origin) externalRequests.push(url);
    } else if (message.method === 'Fetch.requestPaused') {
      send('Fetch.failRequest', { requestId: message.params.requestId, errorReason: 'BlockedByClient' }, message.sessionId)
        .catch(error => console.error(error));
    }
  });
  const version = await send('Browser.getVersion');

  async function check(name, button, stateAttribute, expectedState, blockedPattern = '', search = '') {
    const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
    await send('Network.enable', {}, sessionId);
    await send('Network.setCacheDisabled', { cacheDisabled: true }, sessionId);
    if (blockedPattern) {
      await send('Fetch.enable', { patterns: [{ urlPattern: blockedPattern }] }, sessionId);
    }
    await send('Page.enable', {}, sessionId);
    const pageUrl = new URL(`${name}.html`, root);
    pageUrl.search = search;
    await send('Page.navigate', { url: pageUrl.href }, sessionId);
    async function evaluate(expression) {
      const result = await send('Runtime.evaluate', { expression, returnByValue: true }, sessionId);
      if (result.exceptionDetails) throw new Error(JSON.stringify(result.exceptionDetails));
      return result.result.value;
    }
    if (button) {
      let clicked = false;
      for (let i = 0; i < 200; i++) {
        clicked = await evaluate(`(() => { const button = [...document.querySelectorAll('[role=button]')].find(item => item.textContent.includes(${JSON.stringify(button)})); if (!button || button.getAttribute('aria-disabled') === 'true') return false; button.click(); return true; })()`);
        if (clicked) break;
        await sleep(100);
      }
      if (!clicked) throw new Error(`${name}: button not found or disabled.`);
    }
    let state;
    const maxChecks = name.includes('Phase0441_SnapshotProbe') ? 3600 : 200;
    for (let i = 0; i < maxChecks; i++) {
      state = await evaluate(`document.body?.getAttribute(${JSON.stringify(stateAttribute)}) ?? null`);
      if (state === expectedState || state === 'PASSED' || state === 'FAILED') break;
      await sleep(100);
    }
    const report = await evaluate("document.querySelector('textarea')?.value ?? document.querySelector('#report')?.textContent ?? ''");
    if (state !== expectedState) throw new Error(`${name}: expected ${expectedState}, got ${state}: ${report}`);
    await send('Target.closeTarget', { targetId });
    return { name, state, report };
  }

  async function checkPhase041(candidate = '') {
    const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
    await send('Network.enable', {}, sessionId);
    await send('Page.enable', {}, sessionId);
    const pageUrl = new URL('examples/browser/SQLCipher_IntegrationTest.html', root);
    if (candidate) pageUrl.searchParams.set('candidate', candidate);
    await send('Page.navigate', { url: pageUrl.href }, sessionId);
    async function evaluate(expression) {
      const result = await send('Runtime.evaluate', { expression, returnByValue: true }, sessionId);
      if (result.exceptionDetails) throw new Error(JSON.stringify(result.exceptionDetails));
      return result.result.value;
    }
    let started = false;
    for (let i = 0; i < 200; i++) {
      started = await evaluate("(() => { const button = document.querySelector('#initialize'); if (document.readyState !== 'complete' || !button || button.disabled) return false; button.click(); return true; })()");
      if (started) break;
      await sleep(100);
    }
    if (!started) throw new Error('Phase 0.4.1 initialization button unavailable.');
    let ready = false;
    for (let i = 0; i < 200; i++) {
      ready = await evaluate("!!document.querySelector('#run-tests') && !document.querySelector('#run-tests').disabled");
      if (ready) break;
      await sleep(100);
    }
    if (!ready) throw new Error('Phase 0.4.1 initialization did not finish.');
    await evaluate("document.querySelector('#run-tests').click()");
    let completed = false;
    for (let i = 0; i < 300; i++) {
      completed = await evaluate("!document.querySelector('#run-tests').disabled");
      if (completed) break;
      await sleep(100);
    }
    if (!completed) throw new Error('Phase 0.4.1 core checks timed out.');
    const report = await evaluate(`({
      versions: document.querySelector('#versions').textContent,
      summary: document.querySelector('#summary').textContent,
      rows: [...document.querySelectorAll('#results tr')].map(row => [...row.cells].map(cell => cell.textContent))
    })`);
    const expected = ['I-01', 'I-02', 'D-01', 'V-01', 'S-01', 'T-01', 'X-03', 'W-01',
      'E-01', 'E-02', 'X-04', 'E-03', 'E-04', 'E-05', 'E-08', 'K-01', 'E-06', 'E-07'];
    if (report.rows.length !== expected.length ||
        expected.some(id => !report.rows.some(row => row[0] === id && row[3] === 'BESTANDEN')) ||
        report.rows.some(row => row[3] !== 'BESTANDEN')) {
      throw new Error(`Phase 0.4.1 browser regression failed: ${JSON.stringify(report)}`);
    }
    if (candidate && (!report.versions.includes('3.54.1') || !report.versions.includes('4.20.0'))) {
      throw new Error(`Phase 0.4.4.2a core test loaded unexpected runtime versions: ${JSON.stringify(report.versions)}`);
    }
    await send('Target.closeTarget', { targetId });
    return { name: 'SQLCipher_IntegrationTest', state: 'PASSED', report };
  }

  const results = [];
  const ideProbe = process.argv[3] === '--ide-probe';
  const phase0442aCore = process.argv[3] === '--phase0442a-core';
  const phase0442aSnapshot = process.argv[3] === '--phase0442a-snapshot';
  const phase0442aSpiderBasic = process.argv[3] === '--phase0442a-spiderbasic';
  const phase043 = process.argv[3] === '--phase043' || process.argv[3] === '--phase043-ide' || phase0442aSpiderBasic;
  const phase043Ide = process.argv[3] === '--phase043-ide';
  const benchmark = process.argv[3] === '--phase043-benchmark';
  const phase041 = process.argv[3] === '--phase041';
  const nativeExport = process.argv[3] === '--phase043-native-export';
  const phase0441 = process.argv[3] === '--phase0441';
  const phase0442a = process.argv[3] === '--phase0442a';
  const candidateBuild = process.argv[4] ?? 'phase0442a';
  const candidateModes = phase0442aCore || phase0442aSnapshot || phase0442aSpiderBasic || phase0442a;
  if (candidateModes && !['phase0442a', 'phase0442a-repro', 'phase0442a3'].includes(candidateBuild)) {
    throw new Error(`Unsupported SQLCipher evaluation candidate: ${candidateBuild}`);
  }
  const candidateResultPrefix = candidateBuild === 'phase0442a3'
    ? 'phase0442a3'
    : candidateBuild === 'phase0442a-repro'
      ? 'phase0442a-repro'
      : 'phase0442a';
  if (phase0442aCore) {
    results.push(await checkPhase041(candidateBuild));
  } else if (phase0442aSnapshot) {
    const result = await check(
      'examples/browser/Phase0441_SnapshotProbe',
      '',
      'data-phase0441-state',
      'PASSED',
      '',
      `?candidate=${candidateBuild}`
    );
    const probe = JSON.parse(result.report);
    if (probe.tests.length !== 12 || probe.tests.some(test => test.status !== 'PASSED') ||
        probe.journals.length !== 6 || probe.performance.length !== 6 ||
        probe.versions?.sqlite !== '3.54.1' || probe.versions?.sqlcipher !== '4.20.0 community') {
      throw new Error(`Phase 0.4.4.2a snapshot regression failed: ${JSON.stringify(probe)}`);
    }
    results.push({ ...result, report: probe });
  } else if (phase0442a) {
    const result = await check(
      'examples/browser/Phase0442_SnapshotProbe',
      '',
      'data-phase0442-state',
      'PASSED',
      '',
      `?candidate=${candidateBuild}`
    );
    const probe = JSON.parse(result.report);
    if (probe.runtimeVersions?.sqlite !== '3.54.1' ||
        probe.runtimeVersions?.sqlcipher !== '4.20.0 community' ||
        !probe.runtimeVersions?.openSSLProvider?.startsWith('OpenSSL 3.5.9') ||
        probe.summary?.passed !== 12 || probe.summary?.expectedLimitations !== 1 ||
        probe.summary?.failed !== 0 || probe.externalRequests?.length !== 0) {
      throw new Error(`Phase 0.4.4.2a Edge probe did not meet expectations: ${JSON.stringify(probe)}`);
    }
    results.push({ ...result, report: probe });
  } else if (phase0441) {
    const result = await check('examples/browser/Phase0441_SnapshotProbe', '', 'data-phase0441-state', 'PASSED');
    const probe = JSON.parse(result.report);
    if (probe.tests.length !== 12 || probe.tests.some(test => test.status !== 'PASSED') ||
        probe.journals.length !== 6 || probe.performance.length !== 6) {
      throw new Error('Phase 0.4.4.1 probe did not complete all expected tests.');
    }
    results.push({ ...result, report: probe });
  } else if (nativeExport) {
    await send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: profile });
    const request = await check('SQLite_NativeExportTest', 'Export-Test', 'data-native-export-state', 'REQUESTED');
    let bytes;
    for (let i = 0; i < 100; i++) {
      try {
        bytes = await readFile(join(profile, 'phase043-native-synthetic.sqlite'));
        break;
      } catch (error) {
        if (error.code !== 'ENOENT') throw error;
        await sleep(100);
      }
    }
    if (!bytes || bytes.subarray(0, 16).toString('utf8') !== 'SQLite format 3\0') {
      throw new Error('Native synthetic database download is missing or has an invalid SQLite header.');
    }
    const { init } = await import('../vendor/sqlcipher-wasm/lib/sqlite-api.mjs');
    const sqlite = await init();
    const path = '/phase043-native-export-check.sqlite';
    sqlite.module.FS.writeFile(path, bytes);
    const db = sqlite.open(path);
    try {
      if (db.query('SELECT n FROM synthetic')[0]?.n !== '42') {
        throw new Error('Native synthetic download does not contain the expected data.');
      }
    } finally {
      db.close();
      sqlite.module.FS.unlink(path);
    }
    results.push({ ...request, state: 'PASSED', downloadBytes: bytes.length });
  } else if (phase041) {
    results.push(await checkPhase041());
  } else if (benchmark) {
    const result = await check('SQLite_Benchmark', 'Benchmark ausführen', 'data-phase043-benchmark-state', 'PASSED');
    for (const backend of ['Native SQL.js', 'SQLCipher über SQLite']) {
      for (const metric of ['Öffnen', 'Zweite Datenbank parallel öffnen', 'Zwei Datenbanken schließen',
        '100 INSERT Autocommit', '100 INSERT in Transaktion', '1000 INSERT Autocommit', '1000 INSERT in Transaktion',
        '10000 INSERT Autocommit', '10000 INSERT in Transaktion', '1.000 parametrisierte Abfragen',
        'Abfrage 10.000 Zeilen', 'Navigation und drei Getter für 10.000 Zeilen']) {
        if (!result.report.includes(`${backend} | ${metric}`)) throw new Error(`Benchmark is missing ${backend}: ${metric}`);
      }
    }
    results.push(result);
  } else if (phase043) {
    const suiteName = phase043Ide ? 'SQLite043_IDEProbe' : 'SQLite_TestSuite';
    const search = phase0442aSpiderBasic ? `?candidate=${candidateBuild}` : '';
    const success = await check(suiteName, 'Alle Tests', 'data-phase043-state', 'PASSED', '', search);
    for (const required of ['I-01 |', 'C-25 |', 'D-21 |', 'T-23 |', 'E-16 |', 'Q-35 |']) {
      if (!success.report.includes(required)) throw new Error(`Phase 0.4.3 report is missing ${required}`);
    }
    if (phase0442aSpiderBasic && !success.report.includes('Ergebnis: 134 bestanden, 0 fehlgeschlagen')) {
      throw new Error(`Phase 0.4.4.2a SpiderBasic suite did not report 134 passes: ${success.report}`);
    }
    results.push(success);
    if (!phase043Ide) {
      for (const name of ['SQLite_CompatibilityTest', 'SQLite_DataTypesTest', 'SQLite_TransactionTest', 'SQLite_ErrorTest', 'SQLite_SQLTest']) {
        results.push(await check(name, 'Alle Tests', 'data-phase043-state', 'PASSED', '', search));
      }
    } else {
      const bridgeFailure = await check(suiteName, '', 'data-phase043-state', 'FAILED', '*phase042-assets/src/spiderbasic-bridge.js*');
      if (!bridgeFailure.report.includes('I-BRIDGE')) throw new Error('Blocked phase 0.4.3 IDE bridge did not report failure.');
      results.push(bridgeFailure);
    }
    const adapterFailure = await check(suiteName, 'Alle Tests', 'data-phase043-state', 'FAILED',
      phase043Ide ? '*sqlcipher-adapter.js*' : '*sqlcipher-adapter.mjs*', search);
    if (!adapterFailure.report.includes('I-01') || !adapterFailure.report.includes('FEHLGESCHLAGEN')) {
      throw new Error('Blocked phase 0.4.3 adapter did not report initialization failure.');
    }
    results.push(adapterFailure);
  } else if (ideProbe) {
    const success = await check('SQLite_IDEProbe', 'Alle Tests', 'data-phase042-state', 'PASSED');
    for (const required of ['Ergebnis: 10 bestanden, 0 fehlgeschlagen.', 'I-00 |', 'I-01 |', 'S-3 |', 'S-4 |', 'S-5 |', 'S-6 |']) {
      if (!success.report.includes(required)) throw new Error(`IDE success report is missing ${required}`);
    }
    results.push(success);
    const bridgeFailure = await check('SQLite_IDEProbe', '', 'data-phase042-state', 'FAILED', '*phase042-assets/src/spiderbasic-bridge.js*');
    if (!bridgeFailure.report.includes('I-BRIDGE') || !bridgeFailure.report.includes('Build-Phase042.ps1')) {
      throw new Error('Blocked IDE SQLCipher bridge did not report a load failure.');
    }
    results.push(bridgeFailure);
    const adapterFailure = await check('SQLite_IDEProbe', 'Alle Tests', 'data-phase042-state', 'FAILED', '*sqlcipher-adapter.js*');
    if (!adapterFailure.report.includes('Initialisierung') || !adapterFailure.report.includes('FEHLGESCHLAGEN')) {
      throw new Error('Blocked IDE adapter did not report an initialization failure.');
    }
    results.push(adapterFailure);
    const testFailure = await check('SQLite_IDEProbe', 'Alle Tests', 'data-phase042-state', 'FAILED', '*phase042-bridge-test.js*');
    if (!testFailure.report.includes('B-ALL') || !testFailure.report.includes('B-LOAD')) {
      throw new Error('Blocked isolated IDE bridge did not report a test failure.');
    }
    results.push(testFailure);
  } else {
    results.push(await check('JavaScriptBridge_Test', 'Bridge-Test', 'data-phase042-bridge-state', 'PASSED'));
    results.push(await check('SQLite_MinimalTest', 'Alle Tests', 'data-phase042-state', 'PASSED'));
    results.push(await check('SQLite_NativeReference', 'Native Referenz', 'data-native-state', 'FAILED'));
    results.push(await check('SQLite_MinimalTest', 'Alle Tests', 'data-phase042-state', 'FAILED', '*sqlcipher-adapter.mjs*'));
    if (process.argv[3] === '--loader-probe') {
      results.push(await check('Bridge_IDEProbe', 'Bridge-Test', 'data-phase042-bridge-state', 'PASSED'));
      const loadFailure = await check('Bridge_IDEProbe', '', 'data-phase042-bridge-state', 'FAILED', '*phase042-bridge-test.js*');
      if (!loadFailure.report.includes('B-LOAD') || !loadFailure.report.includes('Lokale JavaScript-Datei konnte nicht geladen werden.')) {
        throw new Error('Blocked bridge script did not report a load failure.');
      }
      results.push(loadFailure);
    }
    if (!results[2].report.includes('CloseDatabase') || !results[2].report.includes('FEHLGESCHLAGEN')) {
      throw new Error('Native reference failure did not match the observed close behavior.');
    }
    if (!results[3].report.includes('Initialisierung') || !results[3].report.includes('FEHLGESCHLAGEN')) {
      throw new Error('Blocked adapter load did not produce the expected initialization failure.');
    }
  }
  if (externalRequests.length) throw new Error(`Unexpected external requests: ${externalRequests.join(', ')}`);
  const report = { browser: version.product, userAgent: version.userAgent, generatedAt: new Date().toISOString(), externalRequests, results };
  const output = phase0442aCore ? `./${candidateResultPrefix}-core-edge-result.json`
    : phase0442aSnapshot ? `./${candidateResultPrefix}-snapshot-edge-result.json`
    : phase0442aSpiderBasic ? `./${candidateResultPrefix}-spiderbasic-edge-result.json`
    : phase0442a ? `./${candidateResultPrefix}-edge-result.json`
    : phase0441 ? './phase0441-edge-result.json'
    : nativeExport ? './phase043-native-export-edge-result.json'
    : phase041 ? './phase043-phase041-edge-result.json'
    : benchmark ? './phase043-benchmark-edge-result.json'
    : phase043 ? (phase043Ide ? './phase043-ide-edge-result.json' : './phase043-edge-result.json')
    : (ideProbe ? './phase042-ide-edge-result.json' : './phase042-edge-result.json');
  await writeFile(new URL(output, import.meta.url), JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ browser: version.product, results: results.map(({ name, state }) => ({ name, state })), externalRequests }));
}

try {
  await main();
} finally {
  if (socket?.readyState === WebSocket.OPEN) {
    try { await Promise.race([send('Browser.close'), sleep(2000)]); } catch (error) { console.error(error.message); }
    socket.close();
  }
  if (!exited) await Promise.race([new Promise(resolve => child.once('exit', resolve)), sleep(5000)]);
  if (!exited) throw new Error(`Edge did not exit; profile retained at ${profile}`);
  await rm(profile, { recursive: true, force: true });
}
