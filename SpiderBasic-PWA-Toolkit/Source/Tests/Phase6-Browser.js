// Phase6-Browser.js
// Copyright (c) 2026 Thorsten Hoeppner
// SpiderBasic Module License (SBML) 1.0
// SPDX-License-Identifier: LicenseRef-SBML-1.0
// Commercial and non-commercial use permitted; standalone resale prohibited.
// See LICENSE for full terms. Contact: Thorsten.Hoeppner@mailbox.org

// Requires playwright-core and an independently served set of test exports.
const assert = require('node:assert/strict');
const http = require('node:http');
const { chromium } = require('playwright-core');

const [base, executablePath] = process.argv.slice(2);
if (!base || !executablePath) {
  console.error('Usage: node Phase6-Browser.js <export-base-url> <edge-executable>');
  process.exit(2);
}

async function main() {
  const server = http.createServer((request, response) => {
    response.writeHead(200, {
      'Cache-Control': 'no-store',
      'Access-Control-Allow-Origin': '*',
      'Content-Type': request.url.startsWith('/probe') ? 'text/plain' : 'text/html'
    });
    response.end(request.url.startsWith('/probe') ? request.url : '<!doctype html><title>Preflight</title>');
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  let browser;
  const origin = `http://127.0.0.1:${server.address().port}`;
  let serial = 0;
  try {
    browser = await chromium.launch({ executablePath, headless: true, timeout: 30000 });
    console.log(`Browser: ${browser.version()}, fresh process and temporary Playwright profile`);

    async function isolated(name, test) {
      const context = await browser.newContext();
      context.setDefaultTimeout(15000);
      context.setDefaultNavigationTimeout(30000);
      try {
        await test(context);
        console.log(`PASS: ${name}`);
      } finally {
        try {
          await context.setOffline(false);
        } finally {
          await context.close();
        }
      }
    }

    await isolated('network preflight', async context => {
      const page = await context.newPage();
      await page.goto(origin, { waitUntil: 'load' });
      assert.equal(await page.title(), 'Preflight');
      assert.equal(await page.evaluate(() => navigator.serviceWorker.controller), null);
      const probe = async () => {
        const path = `/probe?nonce=${++serial}-${Date.now()}`;
        return page.evaluate(async url => {
          try {
            const r = await fetch(url, { cache: 'no-store' });
            return { status: r.status, body: await r.text() };
          } catch (e) {
            return { error: String(e) };
          }
        }, origin + path);
      };
      assert.equal((await probe()).status, 200);
      assert.equal(await page.evaluate(() => navigator.onLine), true);
      const exportPage = await context.newPage();
      assert.equal((await exportPage.goto(`${base}/Bridge/index.html`, { waitUntil: 'load' })).status(), 200);
      await exportPage.close();
      await context.setOffline(true);
      assert.ok((await probe()).error, 'uncached request must fail offline');
      await context.setOffline(false);
      assert.equal((await probe()).status, 200, 'uncached request must recover after offline');
    });

    for (const [name, path, attribute, expected] of [
      ['Bridge', 'Bridge', 'data-phase00-sync', '[42,"Grüße ✓"]'],
      ['SQLite', 'SQLite', 'data-phase00-sqlite', '42']
    ]) {
      await isolated(`${name}: online and full offline restart`, async context => {
        const page = await context.newPage();
        await page.goto(`${base}/${path}/index.html`, { waitUntil: 'load' });
        await page.waitForFunction(([key, value]) => document.documentElement.getAttribute(key) === value, [attribute, expected]);
        if (name === 'Bridge') {
          await page.waitForFunction(() => document.documentElement.dataset.phase00Events === '17,18,');
        }
        await page.evaluate(() => navigator.serviceWorker.ready);
        await page.reload({ waitUntil: 'load' });
        await page.waitForFunction(() => !!navigator.serviceWorker.controller);
        await context.setOffline(true);
        await page.reload({ waitUntil: 'load' });
        await page.waitForFunction(([key, value]) => document.documentElement.getAttribute(key) === value, [attribute, expected]);
        if (name === 'Bridge') {
          await page.waitForFunction(() => document.documentElement.dataset.phase00Events === '17,18,');
        } else {
          const value = await page.evaluate(() => {
            if (!spider_OpenDatabase(1)) throw new Error('SQLite open failed');
            try {
              if (!spider_DatabaseUpdate(1, 'CREATE TABLE offline_test (value INTEGER)') ||
                  !spider_DatabaseUpdate(1, 'INSERT INTO offline_test VALUES (84)') ||
                  !spider_DatabaseQuery(1, 'SELECT value FROM offline_test') ||
                  !spider_NextDatabaseRow(1)) throw new Error(spider_DatabaseError());
              const result = spider_GetDatabaseLong(1, 0);
              spider_FinishDatabaseQuery(1);
              return result;
            } finally {
              spider_CloseDatabase(1);
            }
          });
          assert.equal(value, 84);
        }
        assert.equal(await page.evaluate(() => navigator.onLine), false);
      });
    }

    await isolated('PWA module: ready, online/offline events and offline restart', async context => {
      const page = await context.newPage();
      await page.goto(`${base}/Module/index.html`, { waitUntil: 'load' });
      await page.waitForFunction(() => document.body.innerText.includes('Offline bereit: 1'));
      await page.reload({ waitUntil: 'load' });
      await page.waitForFunction(() => !!navigator.serviceWorker.controller);
      await page.waitForFunction(() => document.body.innerText.includes('Online: 1'));
      await page.evaluate(async () => {
        const request = indexedDB.open('phase6-persistence', 1);
        const db = await new Promise((resolve, reject) => {
          request.onupgradeneeded = () => request.result.createObjectStore('values');
          request.onsuccess = () => resolve(request.result);
          request.onerror = () => reject(request.error);
        });
        await new Promise((resolve, reject) => {
          const tx = db.transaction('values', 'readwrite');
          tx.objectStore('values').put('survives-offline-reload', 'key');
          tx.oncomplete = resolve;
          tx.onerror = () => reject(tx.error);
        });
        db.close();
      });
      await context.setOffline(true);
      await page.waitForFunction(() => document.body.innerText.includes('Online: 0'));
      await page.reload({ waitUntil: 'load' });
      await page.waitForFunction(() => document.body.innerText.includes('Offline bereit: 1') && document.body.innerText.includes('Online: 0'));
      const persisted = await page.evaluate(async () => {
        const request = indexedDB.open('phase6-persistence', 1);
        const db = await new Promise((resolve, reject) => {
          request.onsuccess = () => resolve(request.result);
          request.onerror = () => reject(request.error);
        });
        try {
          return await new Promise((resolve, reject) => {
            const read = db.transaction('values').objectStore('values').get('key');
            read.onsuccess = () => resolve(read.result);
            read.onerror = () => reject(read.error);
          });
        } finally {
          db.close();
        }
      });
      assert.equal(persisted, 'survives-offline-reload');
      await context.setOffline(false);
      await page.waitForFunction(() => document.body.innerText.includes('Online: 1'));
    });

    await isolated('cache isolation between two PWA scopes', async context => {
      const bridge = await context.newPage();
      const sqlite = await context.newPage();
      await bridge.goto(`${base}/Bridge/index.html`, { waitUntil: 'load' });
      await sqlite.goto(`${base}/SQLite/index.html`, { waitUntil: 'load' });
      await Promise.all([bridge.evaluate(() => navigator.serviceWorker.ready), sqlite.evaluate(() => navigator.serviceWorker.ready)]);
      const names = await bridge.evaluate(() => caches.keys());
      assert.ok(names.some(name => name.startsWith(`spiderbasic-pwa:${base}/Bridge/:`)));
      assert.ok(names.some(name => name.startsWith(`spiderbasic-pwa:${base}/SQLite/:`)));
    });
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
