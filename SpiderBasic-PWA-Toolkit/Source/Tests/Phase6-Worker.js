// Phase6-Worker.js
// Copyright (c) 2026 Thorsten Hoeppner
// SpiderBasic Module License (SBML) 1.0
// SPDX-License-Identifier: LicenseRef-SBML-1.0
// Commercial and non-commercial use permitted; standalone resale prohibited.
// See LICENSE for full terms. Contact: Thorsten.Hoeppner@mailbox.org

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'Templates', 'phase1-worker.js'), 'utf8');
const values = {
  __VERSION__: '"test"',
  __APP_VERSION__: '"test"',
  __FILES__: '["index.html"]',
  __EXCLUDED__: '[]',
  __RUNTIME_CACHE_ENABLED__: 'true',
  __RUNTIME_CACHE_MAX_ENTRIES__: '2',
  __RUNTIME_CACHE_MAX_BYTES__: '5',
  __RUNTIME_CACHE_ALLOWLIST__: '["runtime/"]',
  __NAVIGATION_FALLBACK__: 'false'
};
const script = source.replace(/__[A-Z_]+__/g, key => {
  assert.ok(Object.hasOwn(values, key), `Missing replacement: ${key}`);
  return values[key];
});
const handlers = {};
const entries = new Map();
let failKeys = false;
let failAddAll = false;
let failPut = false;
let nextHeaders = {};
let activeCacheName = '';
const installCacheName = 'spiderbasic-pwa:https://example.test/app/:test';
const runtimeCacheName = installCacheName + ':runtime';
const cacheNames = new Set(['spiderbasic-pwa:https://example.test/app/:old']);
const deletedCaches = [];
const cacheEntries = new Map();
const openFailures = new Set();
const openCalls = [];
const cacheErrors = [];
let putCalls = 0;
let addAllCalls = 0;
const cache = {
  addAll: async requests => {
    addAllCalls++;
    if (failAddAll) {
      cacheEntries.set(requests[0].url, 'partial');
      throw new DOMException('simulated storage quota exceeded', 'QuotaExceededError');
    }
  },
  put: async (url, response) => {
    putCalls++;
    if (failPut) throw new DOMException('simulated Cache Storage write denied', 'QuotaExceededError');
    entries.set(url, response);
  },
  keys: async () => [...entries.keys()],
  match: async url => entries.get(url),
  delete: async url => entries.delete(url)
};
const caches = {
  open: async name => {
    openCalls.push(name);
    if (openFailures.has(name)) {
      throw new DOMException('simulated Cache Storage open denied', 'InvalidStateError');
    }
    activeCacheName = name;
    cacheNames.add(name);
    return cache;
  },
  delete: async name => {
    deletedCaches.push(name);
    cacheNames.delete(name);
    cacheEntries.clear();
    return true;
  },
  keys: async () => {
    if (failKeys) throw new Error('simulated Cache Storage denial');
    return [...cacheNames];
  }
};
const context = {
  URL, Request, Set, Promise, Number, Boolean,
  console: { error: (...args) => cacheErrors.push(args.map(String).join(' ')) },
  self: {
    registration: { scope: 'https://example.test/app/' },
    addEventListener: (name, handler) => { handlers[name] = handler; }
  },
  caches,
  fetch: async () => {
    const response = {
      ok: true, status: 200, type: 'basic',
      headers: new Headers(nextHeaders),
      clone() { return this; }
    };
    return response;
  }
};
vm.runInNewContext(script, context);

async function request(name, headers) {
  nextHeaders = headers;
  let response;
  handlers.fetch({
    request: new Request(`https://example.test/app/runtime/${name}`, { credentials: 'omit' }),
    respondWith: promise => { response = promise; }
  });
  assert.ok(response, 'runtime request must be handled');
  return await response;
}

async function install() {
  let pending;
  handlers.install({ waitUntil: promise => { pending = promise; } });
  assert.ok(pending, 'install event must wait for cache preparation');
  return pending;
}

async function queryStatus() {
  let reply;
  let pending;
  handlers.message({
    data: { type: 'SB_PWA_STATUS' },
    ports: [{ postMessage: value => { reply = value; } }],
    waitUntil: promise => { pending = promise; }
  });
  await pending;
  return reply;
}

async function main() {
  await request('missing', { 'Cache-Control': 'public' });
  assert.equal(entries.size, 0, 'missing Content-Length must not be cached');
  await request('invalid', { 'Cache-Control': 'public', 'Content-Length': '2.5' });
  await request('large', { 'Cache-Control': 'public', 'Content-Length': '6' });
  await request('private', { 'Cache-Control': 'private', 'Content-Length': '2' });
  assert.equal(entries.size, 0);
  for (const name of ['one', 'two', 'three']) {
    await request(name, { 'Cache-Control': 'public', 'Content-Length': '2' });
  }
  assert.equal(entries.size, 2, 'entry and declared byte limits must be enforced');
  assert.equal([...entries.keys()].some(url => url.endsWith('/one')), false);

  openFailures.add(installCacheName);
  const opensBeforeFailure = openCalls.length;
  await assert.rejects(install(), error => error.name === 'InvalidStateError');
  assert.equal(openCalls.length, opensBeforeFailure + 1, 'a cache-open failure must not retry in a loop');
  assert.ok(cacheNames.has('spiderbasic-pwa:https://example.test/app/:old'),
    'cache-open failure during update must preserve the previous version');
  assert.equal(cacheNames.has(installCacheName), false, 'failed cache open must not mark the candidate ready');
  assert.deepEqual(deletedCaches, [], 'no cache should be deleted when opening the candidate failed');
  openFailures.delete(installCacheName);

  failAddAll = true;
  const updatePrecacheCalls = addAllCalls;
  await assert.rejects(install(), error => error.name === 'QuotaExceededError');
  assert.equal(addAllCalls, updatePrecacheCalls + 1,
    'a failed update precache must not retry in a loop');
  assert.equal(activeCacheName, installCacheName);
  assert.deepEqual(deletedCaches, [activeCacheName], 'failed precache must delete its partial cache');
  assert.equal(cacheEntries.size, 0, 'partial precache entries must be removed');
  assert.ok(cacheNames.has('spiderbasic-pwa:https://example.test/app/:old'),
    'precache failure during update must preserve the previous version');
  assert.equal(cacheNames.has(activeCacheName), false, 'failed version cache must not remain');

  cacheNames.delete('spiderbasic-pwa:https://example.test/app/:old');
  openFailures.add(installCacheName);
  const firstInstallOpenCalls = openCalls.length;
  await assert.rejects(install(), error => error.name === 'InvalidStateError');
  assert.equal(openCalls.length, firstInstallOpenCalls + 1,
    'a failed first-install cache open must not retry in a loop');
  assert.equal(cacheNames.has(installCacheName), false);
  assert.equal(cacheNames.has('spiderbasic-pwa:https://example.test/app/:old'), false);
  assert.equal((await queryStatus()).ready, false,
    'offline readiness must remain false when first-install Cache Storage cannot open');
  openFailures.delete(installCacheName);

  const firstInstallFailureDeletes = deletedCaches.length;
  const firstInstallPrecacheCalls = addAllCalls;
  await assert.rejects(install(), error => error.name === 'QuotaExceededError');
  assert.equal(addAllCalls, firstInstallPrecacheCalls + 1,
    'a failed first-install precache must not retry in a loop');
  assert.equal(deletedCaches.length, firstInstallFailureDeletes + 1,
    'failed first-install precache must clean up its partial cache');
  assert.equal(cacheNames.has(installCacheName), false,
    'failed first-install precache must not leave an incomplete cache');
  const firstInstallStatus = await queryStatus();
  assert.equal(firstInstallStatus.ready, false, 'offline readiness must remain false after failed first install');
  assert.equal(firstInstallStatus.error, undefined);
  failAddAll = false;

  failPut = true;
  const putCallsBeforeFailure = putCalls;
  const logsBeforeFailure = cacheErrors.length;
  const writeFailureResponse = await request('write-failure', {
    'Cache-Control': 'public', 'Content-Length': '2'
  });
  assert.equal(writeFailureResponse.status, 200,
    'a runtime-cache write failure must not discard the network response');
  assert.equal(putCalls, putCallsBeforeFailure + 1, 'a failed runtime write must not retry in a loop');
  assert.ok(cacheErrors.slice(logsBeforeFailure).some(message => message.includes('runtime cache write failed')),
    'runtime cache write failure must be diagnosed');

  failPut = false;
  await request('after-write-failure', { 'Cache-Control': 'public', 'Content-Length': '2' });
  assert.ok([...entries.keys()].some(url => url.endsWith('/after-write-failure')),
    'runtime cache queue must recover after a failed write');

  openFailures.add(runtimeCacheName);
  const runtimeOpenCallsBeforeFailure = openCalls.length;
  await assert.rejects(request('open-failure', {
    'Cache-Control': 'public', 'Content-Length': '2'
  }), /Cache Storage open denied/);
  assert.equal(openCalls.length, runtimeOpenCallsBeforeFailure + 1,
    'a runtime cache-open failure must not retry in a loop');
  openFailures.delete(runtimeCacheName);
  await request('after-open-failure', { 'Cache-Control': 'public', 'Content-Length': '2' });
  assert.ok([...entries.keys()].some(url => url.endsWith('/after-open-failure')),
    'runtime cache must recover after a cache-open failure');

  cacheNames.add(installCacheName);
  openFailures.add(installCacheName);
  const failedOpenStatus = await queryStatus();
  assert.equal(failedOpenStatus.ready, false);
  assert.equal(failedOpenStatus.error, 'CACHE_STORAGE');
  cacheNames.delete(installCacheName);
  openFailures.delete(installCacheName);

  failKeys = true;
  const failedStatus = await queryStatus();
  assert.equal(failedStatus.ready, false);
  assert.equal(failedStatus.error, 'CACHE_STORAGE');
  assert.ok(cacheErrors.some(message => message.includes('offline status check failed')),
    'Cache Storage status failure must be diagnosed');
  console.log('PASS: first-install/update precache rollback, cache-open/write failures, runtime recovery and diagnostics');
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
