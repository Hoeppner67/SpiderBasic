// Phase6-RuntimeBrowser.js
// Copyright (c) 2026 Thorsten Hoeppner
// SpiderBasic Module License (SBML) 1.0
// SPDX-License-Identifier: LicenseRef-SBML-1.0
// Commercial and non-commercial use permitted; standalone resale prohibited.
// See LICENSE for full terms. Contact: Thorsten.Hoeppner@mailbox.org

// Exercises the actual worker template in a fresh browser against a local server.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright-core');

const executablePath = process.argv[2];
if (!executablePath) {
  console.error('Usage: node Phase6-RuntimeBrowser.js <edge-executable>');
  process.exit(2);
}

const values = {
  __VERSION__: '"runtime-browser-test"',
  __APP_VERSION__: '"test"',
  __FILES__: '["index.html","./asset.js?v=one","./asset.js?v=two","./assets/Gr%C3%BC%C3%9Fe%20file.js?version=encoded"]',
  __EXCLUDED__: '["runtime/excluded"]',
  __RUNTIME_CACHE_ENABLED__: 'true',
  __RUNTIME_CACHE_MAX_ENTRIES__: '2',
  __RUNTIME_CACHE_MAX_BYTES__: '5',
  __RUNTIME_CACHE_ALLOWLIST__: '["runtime/"]',
  __NAVIGATION_FALLBACK__: 'false'
};
const worker = fs.readFileSync(path.join(__dirname, '..', 'Templates', 'phase1-worker.js'), 'utf8')
  .replace(/__[A-Z_]+__/g, key => {
    assert.ok(Object.hasOwn(values, key), `Missing replacement: ${key}`);
    return values[key];
  });

async function main() {
  let precacheAssetRequests = 0;
  const server = http.createServer((request, response) => {
    const url = new URL(request.url, 'http://localhost');
    if (url.pathname === '/sw.js') {
      response.writeHead(200, { 'Content-Type': 'text/javascript', 'Cache-Control': 'no-store' });
      response.end(worker);
    } else if (url.pathname === '/index.html') {
      response.writeHead(200, { 'Content-Type': 'text/html', 'Cache-Control': 'no-store' });
      response.end('<!doctype html><title>Runtime cache test</title>');
    } else if (url.pathname === '/asset.js') {
      precacheAssetRequests += 1;
      const body = `version=${url.searchParams.get('v')}`;
      response.writeHead(200, { 'Content-Type': 'text/javascript', 'Content-Length': Buffer.byteLength(body) });
      response.end(body);
    } else if (decodeURIComponent(url.pathname) === '/assets/Grüße file.js') {
      precacheAssetRequests += 1;
      const body = 'encoded-path';
      response.writeHead(200, { 'Content-Type': 'text/javascript', 'Content-Length': Buffer.byteLength(body) });
      response.end(body);
    } else if (url.pathname.startsWith('/runtime/')) {
      const name = url.pathname.slice('/runtime/'.length);
      const body = name === 'large' ? '123456' : name === 'bytes' ? '1234' : '12';
      const headers = { 'Content-Type': 'text/plain', 'Cache-Control': name === 'private' ? 'private' : 'public' };
      if (name === 'missing') headers['Transfer-Encoding'] = 'chunked';
      else headers['Content-Length'] = Buffer.byteLength(body);
      response.writeHead(200, headers);
      response.end(body);
    } else {
      response.writeHead(404);
      response.end();
    }
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  let browser;
  try {
    const origin = `http://127.0.0.1:${server.address().port}`;
    browser = await chromium.launch({ executablePath, headless: true, timeout: 30000 });
    const context = await browser.newContext();
    try {
      const page = await context.newPage();
      await page.goto(`${origin}/index.html`);
      await page.evaluate(async () => {
        await navigator.serviceWorker.register('./sw.js');
        await navigator.serviceWorker.ready;
      });
      await page.reload();
      await page.waitForFunction(() => !!navigator.serviceWorker.controller);
      const fetchResource = (name, credentials = 'omit') => page.evaluate(async ({ name, credentials }) => {
        const response = await fetch(`runtime/${name}`, { credentials });
        return response.text();
      }, { name, credentials });
      const entries = () => page.evaluate(async () => {
        const name = (await caches.keys()).find(key => key.endsWith(':runtime'));
        if (!name) return [];
        return (await (await caches.open(name)).keys()).map(request => new URL(request.url).pathname);
      });
      const staticCacheURLs = () => page.evaluate(async () => {
        const name = (await caches.keys()).find(key => key.endsWith(':runtime-browser-test'));
        if (!name) return [];
        return (await (await caches.open(name)).keys()).map(request => {
          const url = new URL(request.url);
          return url.pathname + url.search;
        }).filter(url => url.includes('/asset.js') || url.includes('/assets/'));
      });

      const cachedStaticURLs = await staticCacheURLs();
      assert.deepEqual(cachedStaticURLs.sort(), [
        '/asset.js?v=one',
        '/asset.js?v=two',
        '/assets/Gr%C3%BC%C3%9Fe%20file.js?version=encoded'
      ]);
      assert.equal(precacheAssetRequests, 3);

      for (const name of ['missing', 'private', 'large', 'excluded', 'query?x=1']) {
        await fetchResource(name);
      }
      await fetchResource('credentials', 'include');
      assert.deepEqual(await entries(), []);

      for (const name of ['one', 'two', 'three']) await fetchResource(name);
      assert.deepEqual(await entries(), ['/runtime/two', '/runtime/three']);
      await fetchResource('bytes');
      assert.deepEqual(await entries(), ['/runtime/bytes']);
      await context.setOffline(true);
      assert.equal(await fetchResource('bytes'), '1234');
      await assert.rejects(() => fetchResource('one'));
      const fetchStatic = name => page.evaluate(async url => (await fetch(url)).text(), name);
      assert.equal(await fetchStatic('./asset.js?v=one'), 'version=one');
      assert.equal(await fetchStatic('./asset.js?v=two'), 'version=two');
      assert.equal(await fetchStatic('./assets/Gr%C3%BC%C3%9Fe%20file.js?version=encoded'), 'encoded-path');
      await assert.rejects(() => fetchStatic('./asset.js?v=three'));
      await assert.rejects(() => fetchStatic('./asset.js'));
      assert.equal(precacheAssetRequests, 3, 'Offline precache hits should not reach the network.');
      console.log(`PASS: Edge ${browser.version()} exact-query precache, encoded URL and runtime cache limits/offline behavior`);
    } finally {
      await context.close();
    }
  } finally {
    try {
      if (browser) await browser.close();
    } finally {
      await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    }
  }
}

main().catch(error => {
  console.error('FAIL:', error.stack || error);
  process.exitCode = 1;
});
