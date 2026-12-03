import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { access, mkdtemp, readFile, rm } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';

if (process.argv.length !== 3) {
  throw new Error('Usage: node entropy-browser-probe.mjs <checkout>');
}

const checkout = resolve(process.argv[2]);
const edge = join(process.env['ProgramFiles(x86)'], 'Microsoft', 'Edge', 'Application', 'msedge.exe');
await access(edge);
const profile = await mkdtemp(join(tmpdir(), 'sqlcipher-entropy-edge-'));
const files = new Map([
  ['/candidate/dist/sqlcipher.mjs', join(checkout, 'dist', 'sqlcipher.mjs')],
  ['/candidate/lib/sqlite-api.mjs', join(checkout, 'lib', 'sqlite-api.mjs')],
]);
const page = `<!doctype html>
<meta charset="utf-8">
<script type="module">
import initModule from '/candidate/dist/sqlcipher.mjs';
import { SQLiteAPI } from '/candidate/lib/sqlite-api.mjs';

const cryptoObject = globalThis.crypto;
const originalRandom = cryptoObject.getRandomValues.bind(cryptoObject);
const key = 'entropy-browser-probe-key';

async function init() {
  return new SQLiteAPI(await initModule());
}

function inspectFile(module, path) {
  const bytes = module.FS.readFile(path).slice();
  module.FS.unlink(path);
  const header = new TextDecoder().decode(bytes.subarray(0, 16));
  return {
    fileSize: bytes.byteLength,
    encrypted: bytes.byteLength >= 16 && header !== 'SQLite format 3\\0',
  };
}

async function createEncryptedDatabase(api, path) {
  const db = api.open(path, key);
  try {
    db.exec('CREATE TABLE probe(value INTEGER); INSERT INTO probe VALUES(42)');
    return {
      value: db.query('SELECT value FROM probe')[0].value,
      ...inspectFile(api.module, path),
    };
  } finally {
    db.close();
  }
}

async function run() {
  let persistentCalls = 0;
  const persistentApi = await init();
  cryptoObject.getRandomValues = () => {
    persistentCalls++;
    throw new Error('synthetic entropy failure');
  };

  let initialFailure;
  try {
    persistentApi.open('/persistent-failure.db');
  } catch (error) {
    initialFailure = { name: error.name, message: error.message };
  } finally {
    cryptoObject.getRandomValues = originalRandom;
  }

  let sameModuleBlocked = false;
  try {
    persistentApi.open('/same-module-recovery.db');
  } catch (error) {
    sameModuleBlocked = error.message.includes('reinitialized after a failed open');
  }

  const persistent = {
    calls: persistentCalls,
    failure: initialFailure,
    sameModuleBlocked,
    followupFileExists: persistentApi.module.FS.analyzePath('/same-module-recovery.db').exists,
  };

  const freshApi = await init();
  const freshRecovery = await createEncryptedDatabase(freshApi, '/fresh-module.db');

  let transientCalls = 0;
  const transientApi = await init();
  cryptoObject.getRandomValues = view => {
    transientCalls++;
    if (transientCalls === 1) throw new Error('synthetic transient entropy failure');
    return originalRandom(view);
  };
  let transientRecovery;
  let transientFailure;
  try {
    transientRecovery = await createEncryptedDatabase(transientApi, '/transient-recovery.db');
  } catch (error) {
    transientFailure = { name: error.name, message: error.message };
  } finally {
    cryptoObject.getRandomValues = originalRandom;
  }

  globalThis.__entropyProbe = {
    persistent,
    freshRecovery,
    transient: {
      calls: transientCalls,
      recovery: transientRecovery,
      failure: transientFailure,
    },
  };
}

run().catch(error => {
  globalThis.__entropyProbe = { unexpectedError: { name: error.name, message: error.message, stack: error.stack } };
});
</script>`;

const server = createServer(async (request, response) => {
  const pathname = new URL(request.url, 'http://127.0.0.1').pathname;
  try {
    if (pathname === '/') {
      response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      response.end(page);
      return;
    }

    const file = files.get(pathname);
    if (!file) {
      response.writeHead(404);
      response.end('Not found');
      return;
    }

    response.writeHead(200, { 'content-type': 'text/javascript; charset=utf-8' });
    response.end(await readFile(file));
  } catch (error) {
    response.writeHead(500);
    response.end(error.message);
  }
});

const sleep = milliseconds => new Promise(resolveSleep => setTimeout(resolveSleep, milliseconds));
const child = spawn(edge, [
  '--headless=new',
  '--remote-debugging-address=127.0.0.1',
  '--remote-debugging-port=0',
  `--user-data-dir=${profile}`,
  '--no-first-run',
  '--no-default-browser-check',
  '--disable-background-networking',
  '--disable-extensions',
  'about:blank',
], { stdio: 'ignore' });
let socket;
const pending = new Map();
let requestId = 0;
const externalRequests = [];
const address = await new Promise((resolveAddress, reject) => {
  server.once('error', reject);
  server.listen(0, '127.0.0.1', () => resolveAddress(server.address()));
});
const origin = `http://127.0.0.1:${address.port}`;

async function main() {
  let endpoint;
  for (let attempt = 0; attempt < 100; attempt++) {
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

  const [, path] = endpoint.trim().split('\n');
  socket = new WebSocket(`ws://127.0.0.1:${endpoint.trim().split('\n')[0]}${path}`);
  await new Promise((resolveSocket, rejectSocket) => {
    socket.addEventListener('open', resolveSocket, { once: true });
    socket.addEventListener('error', rejectSocket, { once: true });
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
      if (/^https?:/i.test(url) && new URL(url).origin !== origin) externalRequests.push(url);
    }
  });

  const send = (method, params = {}, sessionId) => new Promise((resolveSend, rejectSend) => {
    const id = ++requestId;
    pending.set(id, { resolve: resolveSend, reject: rejectSend });
    socket.send(JSON.stringify({ id, method, params, sessionId }));
  });

  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  await send('Network.enable', {}, sessionId);
  await send('Page.enable', {}, sessionId);
  await send('Page.navigate', { url: `${origin}/` }, sessionId);

  let result;
  for (let attempt = 0; attempt < 300; attempt++) {
    const evaluation = await send('Runtime.evaluate', {
      expression: 'globalThis.__entropyProbe ?? null',
      returnByValue: true,
    }, sessionId);
    if (evaluation.exceptionDetails) throw new Error(JSON.stringify(evaluation.exceptionDetails));
    result = evaluation.result.value;
    if (result) break;
    await sleep(100);
  }
  if (!result) throw new Error('Browser entropy probe timed out.');

  assert.equal(result.unexpectedError, undefined, JSON.stringify(result.unexpectedError));
  assert.equal(result.persistent.failure?.message, 'Failed to open database: 1');
  assert.equal(result.persistent.sameModuleBlocked, true);
  assert.equal(result.persistent.followupFileExists, false);
  assert.equal(String(result.freshRecovery.value), '42');
  assert.equal(result.freshRecovery.encrypted, true);
  assert.ok(result.transient.calls >= 2);
  assert.equal(result.transient.failure, undefined);
  assert.equal(String(result.transient.recovery.value), '42');
  assert.equal(result.transient.recovery.encrypted, true);
  assert.deepEqual(externalRequests, []);
  console.log(JSON.stringify({ browser: await send('Browser.getVersion'), ...result, externalRequests }, null, 2));
  await send('Target.closeTarget', { targetId });
}

try {
  await main();
} finally {
  if (socket?.readyState === WebSocket.OPEN) {
    socket.close();
  }
  if (child.exitCode === null) {
    const exited = new Promise(resolveExit => child.once('exit', resolveExit));
    child.kill();
    await exited;
  }
  await new Promise(resolveClose => server.close(resolveClose));
  await rm(profile, { recursive: true, force: true });
}
