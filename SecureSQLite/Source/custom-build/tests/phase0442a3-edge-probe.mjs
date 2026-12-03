import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { access, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { extname, join, relative, resolve, sep } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const checkout = resolve(process.argv[2] || fileURLToPath(new URL('../..', import.meta.url)));
const resultPath = resolve(process.argv[3] || join(checkout, 'tests', 'phase0442a3-edge-result.json'));
const startPage = process.argv[4] || 'examples/browser/Phase0442a3_KeyManagerTest.html';
const expectedPhase = process.argv[5] || '0.4.4.2a.3b';
const runName = process.argv[6] || (expectedPhase === '0.4.4.2a.4' ? 'phase0442a4' : 'phase0442a3b');
const timeoutMilliseconds = Number(process.env.PHASE0442_EDGE_TIMEOUT_MS || 120000);
const protocolTimeoutMilliseconds = Number(process.env.PHASE0442_CDP_TIMEOUT_MS || 10000);
const browserOverride = process.env.PHASE0442_BROWSER_EXECUTABLE;
const edgeRoots = [
  process.env['ProgramFiles(x86)'],
  process.env.ProgramFiles,
  'C:\\Program Files (x86)',
  'C:\\Program Files'
].filter(Boolean);
let browserExecutable = browserOverride ? resolve(browserOverride) : undefined;
if (browserExecutable) {
  try {
    await access(browserExecutable);
  } catch {
    throw new Error(`Configured Chromium executable was not found: ${browserExecutable}`);
  }
}
for (const root of browserExecutable ? [] : edgeRoots) {
  const candidate = join(root, 'Microsoft', 'Edge', 'Application', 'msedge.exe');
  try {
    await access(candidate);
    browserExecutable = candidate;
    break;
  } catch {
    continue;
  }
}
if (!browserExecutable) {
  throw new Error('Microsoft Edge was not found; set PHASE0442_BROWSER_EXECUTABLE to a Chromium executable.');
}

const profile = await mkdtemp(join(tmpdir(), 'sqlcipher-phase0442a3-edge-'));
const child = spawn(browserExecutable, [
  '--headless=new',
  '--remote-debugging-address=127.0.0.1',
  '--remote-debugging-port=0',
  `--user-data-dir=${profile}`,
  '--no-first-run',
  '--no-default-browser-check',
  '--disable-background-networking',
  '--disable-extensions',
  'about:blank'
], { stdio: 'ignore' });
const mimeTypes = new Map([
  ['.html', 'text/html; charset=utf-8'],
  ['.js', 'text/javascript; charset=utf-8'],
  ['.mjs', 'text/javascript; charset=utf-8'],
  ['.json', 'application/json; charset=utf-8'],
  ['.wasm', 'application/wasm'],
  ['.css', 'text/css; charset=utf-8']
]);
const server = createServer(async (request, response) => {
  try {
    const relativePath = decodeURIComponent(new URL(request.url, 'http://127.0.0.1').pathname)
      .replace(/^\/+/, '') || startPage;
    const file = resolve(checkout, relativePath);
    const rel = relative(checkout, file);
    if (rel === '..' || rel.startsWith(`..${sep}`) || rel.includes(`..${sep}`)) {
      response.writeHead(403);
      response.end('Forbidden');
      return;
    }
    const bytes = await readFile(file);
    response.writeHead(200, {
      'content-type': mimeTypes.get(extname(file).toLowerCase()) || 'application/octet-stream',
      'cache-control': 'no-store'
    });
    response.end(bytes);
  } catch (error) {
    if (!response.headersSent) response.writeHead(error.code === 'ENOENT' ? 404 : 500);
    response.end(error.message);
  }
});

const sleep = milliseconds => new Promise(resolveSleep => setTimeout(resolveSleep, milliseconds));
let socket;
let sessionId;
let targetId;
const pending = new Map();
const externalRequests = [];
let requestId = 0;

async function main() {
  const address = await new Promise((resolveAddress, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => resolveAddress(server.address()));
  });
  const origin = `http://127.0.0.1:${address.port}`;

  let endpoint;
  for (let attempt = 0; attempt < 150; attempt++) {
    try {
      endpoint = await readFile(join(profile, 'DevToolsActivePort'), 'utf8');
      break;
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
      if (child.exitCode !== null) throw new Error('Edge exited before DevTools became ready.');
      await sleep(100);
    }
  }
  if (!endpoint) throw new Error('Timed out waiting for Edge DevTools.');

  const [port, browserPath] = endpoint.trim().split('\n');
  socket = new WebSocket(`ws://127.0.0.1:${port}${browserPath}`);
  await new Promise((resolveSocket, rejectSocket) => {
    socket.addEventListener('open', resolveSocket, { once: true });
    socket.addEventListener('error', rejectSocket, { once: true });
  });
  socket.addEventListener('message', event => {
    const message = JSON.parse(event.data);
    if (message.id && pending.has(message.id)) {
      const request = pending.get(message.id);
      pending.delete(message.id);
      clearTimeout(request.timeout);
      if (message.error) request.reject(new Error(message.error.message));
      else request.resolve(message.result);
    } else if (message.method === 'Network.requestWillBeSent') {
      const url = message.params.request.url;
      if (/^https?:/i.test(url) && new URL(url).origin !== origin) externalRequests.push(url);
    }
  });

  const send = (method, params = {}, attachedSession) => new Promise((resolveSend, rejectSend) => {
    const id = ++requestId;
    const timeout = setTimeout(() => {
      pending.delete(id);
      rejectSend(new Error(`Timed out waiting for Chromium DevTools response to ${method}.`));
    }, protocolTimeoutMilliseconds);
    pending.set(id, { resolve: resolveSend, reject: rejectSend, timeout });
    socket.send(JSON.stringify({ id, method, params, sessionId: attachedSession }));
  });

  const target = await send('Target.createTarget', { url: 'about:blank' });
  targetId = target.targetId;
  const attached = await send('Target.attachToTarget', { targetId, flatten: true });
  sessionId = attached.sessionId;
  await send('Network.enable', {}, sessionId);
  await send('Page.enable', {}, sessionId);
  await send('Page.navigate', { url: `${origin}/${startPage}?run=${encodeURIComponent(runName)}` }, sessionId);

  let report;
  for (let attempt = 0; attempt < Math.ceil(timeoutMilliseconds / 100); attempt++) {
    const evaluation = await send('Runtime.evaluate', {
      expression: `(() => {
        const text = document.querySelector('#report')?.textContent;
        if (!text) return null;
        try {
          const result = JSON.parse(text);
          return result.completedAt ? result : null;
        } catch {
          return null;
        }
      })()`,
      returnByValue: true
    }, sessionId);
    if (evaluation.exceptionDetails) throw new Error(JSON.stringify(evaluation.exceptionDetails));
    report = evaluation.result.value;
    if (report) break;
    await sleep(100);
  }
  if (!report) throw new Error('Edge browser probe did not publish a completed result.');

  if (['0.4.4.2a.5', '0.4.4.2a.6', '0.4.4.2a.6b'].includes(expectedPhase)) {
    const reloadMarker = expectedPhase === '0.4.4.2a.6b'
      ? 'phase0442a6b-reload-probe'
      : expectedPhase === '0.4.4.2a.6'
        ? 'phase0442a6-reload-probe'
        : 'phase0442a5-reload';
    await send('Runtime.evaluate', {
      expression: `sessionStorage.setItem('${reloadMarker}', '1')`,
      returnByValue: true
    }, sessionId);
    await send('Page.reload', {}, sessionId);
    report = null;
    for (let attempt = 0; attempt < Math.ceil(timeoutMilliseconds / 100); attempt++) {
      const evaluation = await send('Runtime.evaluate', {
        expression: `(() => {
          const text = document.querySelector('#report')?.textContent;
          if (!text) return null;
          try {
            const result = JSON.parse(text);
            return result.completedAt && result.reloadProbe ? result : null;
          } catch {
            return null;
          }
        })()`,
        returnByValue: true
      }, sessionId);
      if (evaluation.exceptionDetails) throw new Error(JSON.stringify(evaluation.exceptionDetails));
      report = evaluation.result.value;
      if (report) break;
      await sleep(100);
    }
    if (!report) throw new Error('Edge reload probe did not publish a completed result.');
  }

  const browser = await send('Browser.getVersion');
  const moduleDirectory = ['0.4.4.2a.5', '0.4.4.2a.6', '0.4.4.2a.6b'].includes(expectedPhase)
    ? 'phase0442a5'
    : 'phase0442a3';
  const moduleHash = createHash('sha256')
    .update(await readFile(join(checkout, 'dist', moduleDirectory, 'sqlcipher.mjs')))
    .digest('hex');
  const result = {
    phase: expectedPhase,
    runner: 'Chromium DevTools Protocol',
    capturedAt: new Date().toISOString(),
    browser,
    candidateModule: `dist/${moduleDirectory}/sqlcipher.mjs`,
    candidateSha256: moduleHash,
    report,
    externalRequests
  };
  await writeFile(resultPath, `${JSON.stringify(result, null, 2)}\n`, 'utf8');
  console.log(JSON.stringify(result, null, 2));
  assert.equal(report.phase, expectedPhase);
  assert.equal(report.summary.failed, 0);
  assert.ok(report.summary.passed > 0);
  assert.deepEqual(externalRequests, []);
}

try {
  await main();
} finally {
  if (socket?.readyState === WebSocket.OPEN) {
    try {
      await new Promise(resolveClose => {
        socket.addEventListener('close', resolveClose, { once: true });
        socket.send(JSON.stringify({ id: ++requestId, method: 'Browser.close' }));
        setTimeout(resolveClose, 1000);
      });
    } catch {
      socket.close();
    }
  }
  if (child.exitCode === null) {
    const exited = new Promise(resolveExit => child.once('exit', resolveExit));
    const didExit = await Promise.race([exited.then(() => true), sleep(3000).then(() => false)]);
    if (!didExit) {
      child.kill();
      await exited;
    }
  }
  if (server.listening) await new Promise(resolveClose => server.close(resolveClose));
  await rm(profile, { recursive: true, force: true });
}
