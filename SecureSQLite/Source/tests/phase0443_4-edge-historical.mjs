import { spawn } from 'node:child_process';
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import crypto from 'node:crypto';

const root = 'http://127.0.0.1:41732';
const downloadDir = await mkdtemp(join(tmpdir(), 'phase0443_4-download-'));
const profile = await mkdtemp(join(tmpdir(), 'phase0443_4-edge-profile-'));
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
  await send('Network.setCacheDisabled', { cacheDisabled: true }, sessionId);
  await send('Page.navigate', {
    url: `${root}/examples/browser/Phase0443_4_HistoricalRestoreTest.html`
  }, sessionId);
  await sleep(3000);
  await evaluate(sessionId, "document.querySelector('#initialize').click()");
  await sleep(3000);
  await evaluate(sessionId, "document.querySelector('#prepare-export').click()");
  await sleep(3000);
  await evaluate(sessionId, "document.querySelector('#download').click()");
  await sleep(3000);

  let names = await readdir(downloadDir);
  for (let attempt = 0; names.length === 0 && attempt < 20; attempt++) {
    await sleep(500);
    names = await readdir(downloadDir);
  }
  const name = names.find(item => item.endsWith('.sbsnap'));
  if (!name) throw new Error('No historical snapshot download was created.');
  const filePath = join(downloadDir, name);
  const bytes = await readFile(filePath);

  const documentNode = await send('DOM.getDocument', { depth: 1 }, sessionId);
  const inputNode = await send('DOM.querySelector', {
    nodeId: documentNode.root.nodeId,
    selector: '#import-file'
  }, sessionId);
  await send('DOM.setFileInputFiles', {
    files: [filePath],
    nodeId: inputNode.nodeId
  }, sessionId);
  await sleep(3000);
  await evaluate(sessionId, "document.querySelector('#confirm').click()");
  await sleep(4000);

  const report = await evaluate(sessionId, 'window.phase0443_4Report || null');
  const h04 = report?.checks?.find(check => check.id === 'H04');
  if (!h04 || h04.status !== 'PASSED') {
    throw new Error(`HistoricalRestore browser check failed: ${JSON.stringify(report)}`);
  }
  const result = {
    reportVersion: 1,
    status: 'PASSED',
    browser: version,
    runner: 'Microsoft Edge headless CDP over DevToolsActivePort',
    generatedAt: new Date().toISOString(),
    downloadedFile: {
      name,
      size: bytes.length,
      sha256: crypto.createHash('sha256').update(bytes).digest('hex')
    },
    referenceReport: report
  };
  await writeFile(
    resolve('tests/phase0443_4-edge-historical-result.json'),
    JSON.stringify(result, null, 2)
  );
  await writeFile(
    resolve(downloadDir, 'Phase0443_4_ReferenceReport.json'),
    JSON.stringify(report, null, 2)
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
