import { spawn } from 'node:child_process';
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import crypto from 'node:crypto';

const root = 'http://127.0.0.1:41732';
const downloadDir = await mkdtemp(join(tmpdir(), 'phase0444-download-'));
const profile = await mkdtemp(join(tmpdir(), 'phase0444-edge-profile-'));
const edge = join(process.env['ProgramFiles(x86)'], 'Microsoft', 'Edge', 'Application', 'msedge.exe');
const child = spawn(edge, [
  '--headless=new',
  '--remote-debugging-address=127.0.0.1',
  '--remote-debugging-port=0',
  `--user-data-dir=${profile}`,
  '--no-first-run',
  '--no-default-browser-check',
  '--disable-background-networking',
  'about:blank'
], { stdio: 'ignore' });
let edgeExited = false;
child.once('exit', () => { edgeExited = true; });
const sleep = milliseconds => new Promise(resolveSleep => setTimeout(resolveSleep, milliseconds));
let endpoint;
for (let attempt = 0; attempt < 200; attempt++) {
  if (edgeExited) throw new Error('Edge terminated before DevTools was ready.');
  try {
    endpoint = await readFile(join(profile, 'DevToolsActivePort'), 'utf8');
    break;
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  await sleep(100);
}
if (!endpoint) throw new Error('Edge DevTools timed out.');
const [port, targetPath] = endpoint.trim().split('\n');
const socket = new WebSocket(`ws://127.0.0.1:${port}${targetPath}`);
await new Promise((resolveOpen, rejectOpen) => {
  socket.addEventListener('open', resolveOpen, { once: true });
  socket.addEventListener('error', rejectOpen, { once: true });
});
let requestId = 0;
const pending = new Map();
socket.addEventListener('message', event => {
  const message = JSON.parse(event.data);
  if (!message.id || !pending.has(message.id)) return;
  const request = pending.get(message.id);
  pending.delete(message.id);
  if (message.error) request.reject(new Error(message.error.message));
  else request.resolve(message.result);
});
function send(method, params = {}, sessionId) {
  return new Promise((resolveSend, rejectSend) => {
    const id = ++requestId;
    pending.set(id, { resolve: resolveSend, reject: rejectSend });
    socket.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
  });
}
async function evaluate(sessionId, expression) {
  const result = await send('Runtime.evaluate', {
    expression,
    awaitPromise: true,
    returnByValue: true
  }, sessionId);
  if (result.exceptionDetails) throw new Error(JSON.stringify(result.exceptionDetails));
  return result.result?.value;
}
async function waitReport(sessionId, id) {
  for (let attempt = 0; attempt < 200; attempt++) {
    const report = await evaluate(sessionId, 'window.phase0444Report || null');
    if (report?.checks?.some(check => check.id === id)) return report;
    await sleep(100);
  }
  throw new Error(`Timed out waiting for ${id}`);
}
async function setFile(sessionId, selector, filePath) {
  const documentNode = await send('DOM.getDocument', { depth: 1 }, sessionId);
  const inputNode = await send('DOM.querySelector', {
    nodeId: documentNode.root.nodeId,
    selector
  }, sessionId);
  await send('DOM.setFileInputFiles', {
    files: [filePath],
    nodeId: inputNode.nodeId
  }, sessionId);
}
async function waitDownload(namePrefix) {
  let names = await readdir(downloadDir);
  for (let attempt = 0; attempt < 30; attempt++) {
    const match = names.find(name => name.startsWith(namePrefix) && name.endsWith('.sbsnap'));
    if (match) return match;
    await sleep(500);
    names = await readdir(downloadDir);
  }
  throw new Error(`Download ${namePrefix} not found`);
}

try {
  const version = await send('Browser.getVersion');
  await send('Browser.setDownloadBehavior', {
    behavior: 'allow',
    downloadPath: downloadDir,
    eventsEnabled: true
  });
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  await send('Page.enable', {}, sessionId);
  await send('Runtime.enable', {}, sessionId);
  await send('DOM.enable', {}, sessionId);
  await send('Network.enable', {}, sessionId);
  await send('Page.navigate', {
    url: `${root}/examples/browser/Phase0444_A1A2B1IntegrationTest.html`
  }, sessionId);
  await sleep(3000);

  await evaluate(sessionId, "document.querySelector('#initialize').click()");
  await waitReport(sessionId, 'A01');
  await evaluate(sessionId, "document.querySelector('#prepare-a1').click()");
  await waitReport(sessionId, 'A02');
  await evaluate(sessionId, "document.querySelector('#download-a1').click()");
  await waitReport(sessionId, 'A03');
  const a1Name = await waitDownload('SecurityLibrary-A1');
  const a1Path = join(downloadDir, a1Name);

  await evaluate(sessionId, "document.querySelector('#evolve-a').click()");
  await waitReport(sessionId, 'A04');
  await evaluate(sessionId, "document.querySelector('#prepare-a2').click()");
  await waitReport(sessionId, 'A05');
  await evaluate(sessionId, "document.querySelector('#download-a2').click()");
  await waitReport(sessionId, 'A06');
  const a2Name = await waitDownload('SecurityLibrary-A2');

  await setFile(sessionId, '#a1-file', a1Path);
  await waitReport(sessionId, 'A07');
  await setFile(sessionId, '#historical-a1-file', a1Path);
  await waitReport(sessionId, 'B01');
  await evaluate(sessionId, "document.querySelector('#confirm-historical').click()");
  await waitReport(sessionId, 'B02');

  await evaluate(sessionId, "document.querySelector('#prepare-b1').click()");
  await waitReport(sessionId, 'B03');
  await evaluate(sessionId, "document.querySelector('#download-b1').click()");
  await waitReport(sessionId, 'B04');
  const b1Name = await waitDownload('SecurityLibrary-B1');
  const b1Path = join(downloadDir, b1Name);

  await setFile(sessionId, '#b1-file', b1Path);
  await waitReport(sessionId, 'B05');
  const report = await evaluate(sessionId, 'window.phase0444Report');

  const downloaded = [];
  for (const name of [a1Name, a2Name, b1Name]) {
    const bytes = await readFile(join(downloadDir, name));
    downloaded.push({
      name,
      size: bytes.length,
      sha256: crypto.createHash('sha256').update(bytes).digest('hex')
    });
  }
  const result = {
    reportVersion: 1,
    status: report.summary.failed === 0 ? 'PASSED' : 'FAILED',
    browser: version,
    runner: 'Microsoft Edge headless CDP over DevToolsActivePort',
    generatedAt: new Date().toISOString(),
    downloadedFiles: downloaded,
    referenceReport: report
  };
  await writeFile(
    resolve('tests/phase0444-a1a2b1-edge-result.json'),
    JSON.stringify(result, null, 2)
  );
  console.log(JSON.stringify(result, null, 2));
  await send('Target.closeTarget', { targetId });
} finally {
  socket.close();
  child.kill();
  for (let attempt = 0; attempt < 20 && !edgeExited; attempt++) await sleep(100);
  await sleep(500);
  await rm(profile, { recursive: true, force: true }).catch(() => {});
}
