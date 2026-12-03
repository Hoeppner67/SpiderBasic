import fs from 'node:fs/promises';
import crypto from 'node:crypto';
import path from 'node:path';

const cdpPort = process.env.PHASE0443_2_CDP_PORT || '9225';
const downloadDir = path.resolve('tests', 'phase0443_2-download-temp');
await fs.rm(downloadDir, { recursive: true, force: true });
await fs.mkdir(downloadDir, { recursive: true });

function connect(url) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    ws.addEventListener('open', () => resolve(ws));
    ws.addEventListener('error', reject);
  });
}

function createClient(ws) {
  let nextId = 1;
  const pending = new Map();
  ws.addEventListener('message', event => {
    const message = JSON.parse(event.data);
    if (!message.id) return;
    const handler = pending.get(message.id);
    if (!handler) return;
    pending.delete(message.id);
    if (message.error) handler.reject(new Error(JSON.stringify(message.error)));
    else handler.resolve(message.result);
  });
  return method => new Promise((resolve, reject) => {
    const id = nextId++;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method }));
  });
}

async function sleep(milliseconds) {
  await new Promise(resolve => setTimeout(resolve, milliseconds));
}

async function evaluate(client, expression) {
  const result = await client('Runtime.evaluate', {
    expression,
    awaitPromise: true,
    returnByValue: true
  });
  if (result.exceptionDetails) {
    throw new Error(result.exceptionDetails.text || 'Runtime evaluation failed');
  }
  return result.result?.value;
}

const browserInfo = await fetch(`http://127.0.0.1:${cdpPort}/json/version`).then(r => r.json());
const targets = await fetch(`http://127.0.0.1:${cdpPort}/json`).then(r => r.json());
const target = targets.find(item => item.type === 'page' && item.url === 'about:blank') ||
  targets.find(item => item.type === 'page');
if (!target) throw new Error('No Edge page target is available');

const pageWs = await connect(target.webSocketDebuggerUrl);
const client = createClient(pageWs);
await client('Page.enable');
await client('Runtime.enable');
await client('Page.setDownloadBehavior', {
  behavior: 'allow',
  downloadPath: downloadDir
});
await client('Page.navigate', {
  url: 'http://127.0.0.1:41732/examples/browser/Phase0443_2_FileExportTest.html'
});

await sleep(3000);
await evaluate(client, "document.querySelector('#initialize').click()");
await sleep(3000);
await evaluate(client, "document.querySelector('#prepare').click()");
await sleep(3000);

const reportBeforeDownload = await evaluate(
  client,
  'window.phase0443_2Report || null'
);
await evaluate(client, "document.querySelector('#download').click()");
await sleep(3000);

let files = await fs.readdir(downloadDir);
for (let attempt = 0; attempt < 10 && files.length === 0; attempt++) {
  await sleep(1000);
  files = await fs.readdir(downloadDir);
}

const reportAfterDownload = await evaluate(
  client,
  'window.phase0443_2Report || null'
);

const resultFiles = [];
for (const name of files) {
  if (name.endsWith('.crdownload')) continue;
  const fullPath = path.join(downloadDir, name);
  const bytes = await fs.readFile(fullPath);
  resultFiles.push({
    name,
    size: bytes.length,
    sha256: crypto.createHash('sha256').update(bytes).digest('hex')
  });
}

const report = {
  phase: '0.4.4.3.2',
  browser: 'Microsoft Edge 158.0.4370.45',
  runner: 'Independent CDP remote-debugging',
  pageUrl: 'http://127.0.0.1:41732/examples/browser/Phase0443_2_FileExportTest.html',
  downloadMode: 'Automated CDP test click',
  manualDownloadConfirmed: false,
  reportBeforeDownload,
  reportAfterDownload,
  downloadedFiles: resultFiles
};

await fs.writeFile(
  path.join('tests', 'phase0443_2-edge-download-result.json'),
  JSON.stringify(report, null, 2)
);
pageWs.close();
console.log(JSON.stringify(report, null, 2));
