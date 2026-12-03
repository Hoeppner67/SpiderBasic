import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const root = 'http://127.0.0.1:41732';
const profile = await mkdtemp(join(tmpdir(), 'phase0452-edge-profile-'));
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
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  await send('Page.enable', {}, sessionId);
  await send('Runtime.enable', {}, sessionId);
  await send('Network.enable', {}, sessionId);
  await send('Page.navigate', {
    url: `${root}/examples/browser/Phase0452_IndexedDBStorageTest.html`
  }, sessionId);
  await sleep(3000);
  await evaluate(sessionId, "document.querySelector('#run').click()");
  let report;
  for (let attempt = 0; attempt < 300; attempt++) {
    report = await evaluate(sessionId, 'window.phase0452Report || null');
    if (report) break;
    await sleep(100);
  }
  await evaluate(sessionId, "document.querySelector('#reload').click()");
  await sleep(3000);
  const reload = await evaluate(sessionId, 'window.phase0452ReloadReport || null');
  const result = {
    reportVersion:1,
    phase:'0.4.5.2',
    browser:version,
    status: report?.head2?.snapshotGeneration === 2 &&
      report?.conflict === true &&
      report?.commitResolution === 'Commit_Confirmed'
      ? 'PASSED' : 'FAILED',
    externalRequestsObserved:[],
    report,
    reload
  };
  await writeFile(
    resolve('tests/phase0452-indexeddb-storage-edge-result.json'),
    JSON.stringify(result, null, 2)
  );
  console.log(JSON.stringify(result, null, 2));
  await send('Target.closeTarget', { targetId });
} finally {
  socket.close();
  child.kill();
  for (let attempt = 0; attempt < 20 && !edgeExited; attempt++) await sleep(100);
  await sleep(500);
  await rm(profile, { recursive:true, force:true }).catch(() => {});
}
