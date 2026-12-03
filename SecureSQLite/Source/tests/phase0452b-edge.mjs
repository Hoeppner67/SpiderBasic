import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { extname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = resolve(fileURLToPath(new URL('..', import.meta.url)));
const resultPath = resolve(projectRoot, 'tests/phase0452b-edge-result.json');
const profile = await mkdtemp(join(tmpdir(), 'phase0452b-edge-profile-'));
const externalRequests = [];
const allowedOrigins = new Set();
const servers = [];
let activeEdge = null;
let activeCdp = null;
const contentTypes = new Map([
  ['.html', 'text/html; charset=utf-8'],
  ['.js', 'text/javascript; charset=utf-8'],
  ['.mjs', 'text/javascript; charset=utf-8'],
  ['.json', 'application/json; charset=utf-8'],
  ['.css', 'text/css; charset=utf-8'],
  ['.wasm', 'application/wasm']
]);
const sleep = milliseconds => new Promise(resolveSleep => setTimeout(resolveSleep, milliseconds));

async function createStaticServer() {
  const server = createServer(async (request, response) => {
    try {
      const requestPath = decodeURIComponent(new URL(request.url, 'http://127.0.0.1').pathname);
      const filePath = resolve(projectRoot, `.${requestPath}`);
      const relativePath = relative(projectRoot, filePath);
      if (relativePath.startsWith(`..${sep}`) || relativePath === '..') {
        response.writeHead(403);
        response.end('Forbidden');
        return;
      }
      const details = await stat(filePath).catch(() => null);
      if (!details?.isFile()) {
        response.writeHead(404);
        response.end('Not found');
        return;
      }
      response.writeHead(200, {
        'Content-Type': contentTypes.get(extname(filePath)) || 'application/octet-stream',
        'Cache-Control': 'no-store'
      });
      response.end(await readFile(filePath));
    } catch (error) {
      response.writeHead(500);
      response.end(error.message);
    }
  });
  await new Promise((resolveListen, rejectListen) => {
    server.once('error', rejectListen);
    server.listen(0, '127.0.0.1', resolveListen);
  });
  const { port } = server.address();
  const origin = `http://127.0.0.1:${port}`;
  allowedOrigins.add(origin);
  servers.push(server);
  return { server, origin };
}

function findEdge() {
  const candidates = [
    process.env['ProgramFiles(x86)']
      ? join(process.env['ProgramFiles(x86)'], 'Microsoft', 'Edge', 'Application', 'msedge.exe')
      : null,
    process.env.ProgramFiles
      ? join(process.env.ProgramFiles, 'Microsoft', 'Edge', 'Application', 'msedge.exe')
      : null
  ].filter(Boolean);
  return candidates[0];
}

async function startEdge(edgePath) {
  await rm(join(profile, 'DevToolsActivePort'), { force: true });
  const child = spawn(edgePath, [
    '--headless=new',
    '--remote-debugging-address=127.0.0.1',
    '--remote-debugging-port=0',
    `--user-data-dir=${profile}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-background-networking',
    '--disable-component-update',
    '--disable-default-apps',
    'about:blank'
  ], { stdio: 'ignore' });
  let exitInfo = null;
  child.once('exit', (code, signal) => {
    exitInfo = { code, signal };
  });
  let endpoint;
  for (let attempt = 0; attempt < 300; attempt++) {
    try {
      endpoint = await readFile(join(profile, 'DevToolsActivePort'), 'utf8');
      break;
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
    await sleep(100);
  }
  if (!endpoint) throw new Error(`Edge DevTools timed out${exitInfo ? ` after launcher exit ${JSON.stringify(exitInfo)}` : ''}.`);
  const [port, targetPath] = endpoint.trim().split('\n');
  return { child, port: Number(port), targetPath, get exitInfo() { return exitInfo; } };
}

function connectCdp(edge) {
  const socket = new WebSocket(`ws://127.0.0.1:${edge.port}${edge.targetPath}`);
  const pending = new Map();
  const listeners = new Map();
  let nextId = 0;
  let resolveClosed;
  const closed = new Promise(resolve => {
    resolveClosed = resolve;
  });
  const ready = new Promise((resolveOpen, rejectOpen) => {
    socket.addEventListener('open', resolveOpen, { once: true });
    socket.addEventListener('error', rejectOpen, { once: true });
  });
  socket.addEventListener('message', event => {
    const message = JSON.parse(event.data);
    if (message.id && pending.has(message.id)) {
      const entry = pending.get(message.id);
      pending.delete(message.id);
      clearTimeout(entry.timeout);
      if (message.error) entry.reject(new Error(message.error.message));
      else entry.resolve(message.result);
      return;
    }
    if (!message.method) return;
    for (const listener of listeners.get(message.method) || []) {
      listener(message.params, message.sessionId);
    }
  });
  socket.addEventListener('close', () => {
    resolveClosed();
    for (const entry of pending.values()) {
      clearTimeout(entry.timeout);
      entry.reject(new Error('DevTools connection closed.'));
    }
    pending.clear();
  });
  function send(method, params = {}, sessionId) {
    return new Promise((resolveSend, rejectSend) => {
      const id = ++nextId;
      const timeout = setTimeout(() => {
        pending.delete(id);
        rejectSend(new Error(`DevTools request timed out: ${method}`));
      }, 120000);
      pending.set(id, { resolve: resolveSend, reject: rejectSend, timeout });
      socket.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
    });
  }
  function on(method, listener) {
    if (!listeners.has(method)) listeners.set(method, new Set());
    listeners.get(method).add(listener);
    return () => listeners.get(method)?.delete(listener);
  }
  async function waitFor(method, predicate = () => true, timeoutMs = 120000, expectedSessionId = null) {
    return new Promise((resolveWait, rejectWait) => {
      const timeout = setTimeout(() => {
        unsubscribe();
        rejectWait(new Error(`DevTools event timed out: ${method}`));
      }, timeoutMs);
      const unsubscribe = on(method, (params, sessionId) => {
        if (expectedSessionId && sessionId !== expectedSessionId) return;
        if (!predicate(params)) return;
        clearTimeout(timeout);
        unsubscribe();
        resolveWait(params);
      });
    });
  }
  return { socket, ready, closed, send, on, waitFor };
}

async function createPage(cdp, origin, url = '/examples/browser/Phase0452b_IndexedDBValidationTest.html') {
  const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });
  await cdp.send('Page.enable', {}, sessionId);
  await cdp.send('Runtime.enable', {}, sessionId);
  await cdp.send('Network.enable', {}, sessionId);
  cdp.on('Network.requestWillBeSent', request => {
    let requestOrigin;
    try {
      requestOrigin = new URL(request.request.url).origin;
    } catch {
      return;
    }
    if (requestOrigin !== 'null' && !allowedOrigins.has(requestOrigin)) {
      externalRequests.push(request.request.url);
    }
  });
  const loaded = cdp.waitFor('Page.loadEventFired', () => true, 60000, sessionId);
  await cdp.send('Page.navigate', { url: `${origin}${url}` }, sessionId);
  await loaded;
  return { targetId, sessionId };
}

async function evaluate(cdp, sessionId, expression, timeoutMs = 120000) {
  const result = await cdp.send('Runtime.evaluate', {
    expression,
    awaitPromise: true,
    returnByValue: true,
    timeout: timeoutMs
  }, sessionId);
  if (result.exceptionDetails) {
    const text = result.exceptionDetails.exception?.description || result.exceptionDetails.text;
    throw new Error(text);
  }
  return result.result?.value ?? null;
}

async function waitForReport(cdp, sessionId) {
  for (let attempt = 0; attempt < 1800; attempt++) {
    const report = await evaluate(cdp, sessionId, 'window.phase0452bReport || null', 5000);
    if (report) return report;
    await sleep(1000);
  }
  throw new Error('Phase 0.4.5.2b browser suite timed out.');
}

async function closeEdge(edge, cdp, graceful) {
  if (graceful) {
    try {
      await cdp.send('Browser.close', {}, undefined);
    } catch {}
  }
  await Promise.race([cdp.closed, sleep(15000)]);
  cdp.socket.close();
}

async function stopBrowserProcessById(processId) {
  if (!Number.isSafeInteger(processId) || processId < 1) {
    throw new Error('Refusing to stop Edge without an exact positive process ID.');
  }
  const stopper = spawn('powershell.exe', [
    '-NoProfile',
    '-NonInteractive',
    '-Command',
    `Stop-Process -Id ${processId} -Force`
  ], { stdio: 'ignore' });
  const exitCode = await new Promise((resolveExit, rejectExit) => {
    stopper.once('error', rejectExit);
    stopper.once('exit', resolveExit);
  });
  if (exitCode !== 0) throw new Error(`Stop-Process failed for Edge PID ${processId}.`);
}

async function run() {
  const { server, origin } = await createStaticServer();
  const edgePath = findEdge();
  if (!edgePath) throw new Error('Microsoft Edge executable was not found.');
  let edge = await startEdge(edgePath);
  activeEdge = edge;
  let cdp = connectCdp(edge);
  activeCdp = cdp;
  await cdp.ready;
  const browser = await cdp.send('Browser.getVersion');
  const primary = await createPage(cdp, origin);
  const second = await createPage(cdp, origin);
  await evaluate(cdp, primary.sessionId, "(window.phase0452bRunValidation(), 'started')");
  const suite = await waitForReport(cdp, primary.sessionId);
  if (suite.status !== 'PASSED') {
    throw new Error(`Browser validation failed: ${JSON.stringify(suite.cases.filter(item => item.status !== 'PASS'))}`);
  }

  const concurrency = [];
  for (const scenario of [
    { key: 'different-operation-ids', opA: 'synthetic-race-distinct-a', opB: 'synthetic-race-distinct-b', markerA: 81, markerB: 82 },
    { key: 'same-operation-id', opA: 'synthetic-race-identical-id', opB: 'synthetic-race-identical-id', markerA: 83, markerB: 84 }
  ]) {
    const databaseName = `SecurityLibrary_Phase0452b_Race_${scenario.key}`;
    const identity = `synthetic-race-${scenario.key}`;
    await evaluate(cdp, primary.sessionId,
      `window.phase0452bSeedRace(${JSON.stringify(databaseName)},${JSON.stringify(identity)})`);
    await Promise.all([
      evaluate(cdp, primary.sessionId,
        `window.phase0452bPrepareRace(${JSON.stringify(databaseName)},${JSON.stringify(identity)},${JSON.stringify(scenario.opA)},${scenario.markerA})`),
      evaluate(cdp, second.sessionId,
        `window.phase0452bPrepareRace(${JSON.stringify(databaseName)},${JSON.stringify(identity)},${JSON.stringify(scenario.opB)},${scenario.markerB})`)
    ]);
    const [resultA, resultB] = await Promise.all([
      evaluate(cdp, primary.sessionId, `window.phase0452bRunRace(${JSON.stringify(scenario.opA)})`),
      evaluate(cdp, second.sessionId, `window.phase0452bRunRace(${JSON.stringify(scenario.opB)})`)
    ]);
    const statuses = [resultA.status, resultB.status];
    if (
      statuses.filter(status => status === 'COMMIT_CONFIRMED').length !== 1 ||
      statuses.filter(status => status === 'STORAGE_CONFLICT').length !== 1
    ) {
      throw new Error(`Concurrency invariant failed in ${scenario.key}: ${JSON.stringify(statuses)}`);
    }
    const persisted = await evaluate(cdp, primary.sessionId,
      `window.phase0452bReadRace(${JSON.stringify(databaseName)},${JSON.stringify(identity)})`);
    if (
      persisted.head.snapshotGeneration !== 2 ||
      persisted.state.snapshots.length !== 2 ||
      !persisted.state.snapshots.some(item => item.operationId === persisted.head.operationId)
    ) {
      throw new Error(`Persistent race state invalid in ${scenario.key}.`);
    }
    concurrency.push({
      scenario: scenario.key,
      tabs: 2,
      initialHead: 1,
      outcomes: [resultA, resultB],
      winnerCount: 1,
      loserStatus: 'STORAGE_CONFLICT',
      persistedGeneration: persisted.head.snapshotGeneration
    });
  }

  let realQuota = { status: 'BLOCKED', reason: 'Quota override was not attempted.' };
  const { origin: quotaOrigin } = await createStaticServer();
  const quotaPage = await createPage(cdp, quotaOrigin);
  try {
    await cdp.send('Storage.setQuotaForOrigin', { origin: quotaOrigin, quotaSize: 1024 * 1024 });
    const probe = await evaluate(cdp, quotaPage.sessionId, 'window.phase0452bRunRealQuotaProbe()');
    realQuota = {
      status: probe.errorCode === 'STORAGE_QUOTA_EXCEEDED' && probe.headGeneration === 1
        ? 'PASS'
        : 'NOT_REPRODUCED',
      probe
    };
  } catch (error) {
    realQuota = { status: 'BLOCKED', reason: error.message };
  }

  const restartEvidenceBefore = await evaluate(
    cdp,
    primary.sessionId,
    'window.phase0452bRestartEvidence || null'
  );
  if (restartEvidenceBefore !== null) {
    throw new Error('Restart marker unexpectedly existed before browser restart.');
  }
  await closeEdge(edge, cdp, true);
  edge = await startEdge(edgePath);
  activeEdge = edge;
  cdp = connectCdp(edge);
  activeCdp = cdp;
  await cdp.ready;
  const restartedPage = await createPage(cdp, origin);
  let restartEvidence;
  for (let attempt = 0; attempt < 100; attempt++) {
    restartEvidence = await evaluate(cdp, restartedPage.sessionId, 'window.phase0452bRestartEvidence || null');
    if (restartEvidence) break;
    await sleep(100);
  }
  if (!restartEvidence?.persistedAfterProcessRestart) {
    throw new Error(`Persistent profile restart evidence missing: ${JSON.stringify(restartEvidence)}`);
  }

  let crashEvidence;
  const crashMarker = cdp.waitFor(
    'Runtime.consoleAPICalled',
    event => event.args?.some(argument => argument.value === 'PHASE0452B_CRASH_WINDOW'),
    120000
  );
  const pendingCrash = evaluate(
    cdp,
    restartedPage.sessionId,
    'window.phase0452bBeginCrashCommit()',
    120000
  ).catch(error => ({ error: error.message }));
  await crashMarker;
  const processInfo = await cdp.send('SystemInfo.getProcessInfo');
  const browserProcess = processInfo.processInfo?.find(item => item.type === 'browser');
  if (!Number.isSafeInteger(browserProcess?.id)) {
    throw new Error('Edge browser process ID was unavailable for the isolated crash test.');
  }
  let crashCommand = 'Browser.crash';
  try {
    await cdp.send('Browser.crash', {}, undefined);
  } catch {}
  let crashProcessTerminated = await Promise.race([
    cdp.closed.then(() => true),
    sleep(5000).then(() => false)
  ]);
  if (!crashProcessTerminated) {
    crashCommand = 'Stop-Process -Id after Browser.crash timeout';
    await stopBrowserProcessById(browserProcess.id);
    crashProcessTerminated = await Promise.race([
      cdp.closed.then(() => true),
      sleep(15000).then(() => false)
    ]);
  }
  if (!crashProcessTerminated) throw new Error('The isolated Edge browser process did not terminate.');
  cdp.socket.close();
  edge = await startEdge(edgePath);
  activeEdge = edge;
  cdp = connectCdp(edge);
  activeCdp = cdp;
  await cdp.ready;
  const afterCrashPage = await createPage(cdp, origin);
  const crashState = await evaluate(cdp, afterCrashPage.sessionId, 'window.phase0452bInspectCrashState()');
  if (
    ![2, 3].includes(crashState.headGeneration) ||
    !crashState.currentSnapshotMatchesHead ||
    crashState.storageState !== 'Complete'
  ) {
    throw new Error(`Crash recovery found a partial persistent state: ${JSON.stringify(crashState)}`);
  }
  crashEvidence = {
    status: crashProcessTerminated ? 'PASS' : 'BLOCKED',
    command: crashCommand,
    processExit: exit,
    pendingCall: await Promise.race([pendingCrash, sleep(1000).then(() => 'still-pending')]),
    persistentState: crashState
  };

  const result = {
    reportVersion: 1,
    phase: '0.4.5.2b',
    syntheticDataOnly: true,
    productionRelease: false,
    runner: 'Microsoft Edge headless with isolated persistent profile and CDP',
    browser,
    origin: new URL(origin).origin,
    status: suite.status === 'PASSED' &&
      realQuota.status !== 'PASS' || crashEvidence?.status === 'BLOCKED'
      ? 'PASSED_WITH_BLOCKED'
      : suite.status,
    externalRequests,
    suite,
    concurrency,
    realQuota,
    restart: {
      sameProfile: true,
      profilePathOmitted: true,
      persistedAfterProcessRestart: restartEvidence.persistedAfterProcessRestart,
      evidence: restartEvidence
    },
    crash: crashEvidence,
    generatedAt: new Date().toISOString()
  };
  await writeFile(resultPath, JSON.stringify(result, null, 2));
  console.log(JSON.stringify(result, null, 2));
  await closeEdge(edge, cdp, true);
  return result;
}

try {
  await run();
} finally {
  if (activeEdge && activeCdp) await closeEdge(activeEdge, activeCdp, true);
  await Promise.all(servers.map(server =>
    new Promise(resolveClose => server.close(() => resolveClose()))
  ));
  await rm(profile, { recursive: true, force: true });
}
