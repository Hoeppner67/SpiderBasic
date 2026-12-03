// Phase6-Update.js
// Copyright (c) 2026 Thorsten Hoeppner
// SpiderBasic Module License (SBML) 1.0
// SPDX-License-Identifier: LicenseRef-SBML-1.0
// Commercial and non-commercial use permitted; standalone resale prohibited.
// See LICENSE for full terms. Contact: Thorsten.Hoeppner@mailbox.org

// Use only a disposable export: this test temporarily replaces its service worker.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright-core');

const [url, exportDirectory, executablePath, mode] = process.argv.slice(2);
if (!url || !exportDirectory || !executablePath || (mode && mode !== '--sqlite')) {
  console.error('Usage: node Phase6-Update.js <export-url> <disposable-export-directory> <edge-executable> [--sqlite]');
  process.exit(2);
}

async function main() {
  const workerFile = path.join(exportDirectory, 'sw.js');
  const original = await fs.readFile(workerFile, 'utf8');
  const match = original.match(/const VERSION = "([a-f0-9]{64})";/);
  assert.ok(match, 'Expected generated worker version');
  const nextVersion = 'f'.repeat(64);
  assert.notEqual(match[1], nextVersion);
  let browser;
  let context;
  try {
    browser = await chromium.launch({ executablePath, headless: true, timeout: 30000 });
    context = await browser.newContext();
    context.setDefaultTimeout(20000);
    context.setDefaultNavigationTimeout(30000);
    if (mode === '--sqlite') {
      await context.addInitScript(() => {
        window.addEventListener('load', () => window.SpiderBasicPWABridge.initialize());
      });
    }
    const first = await context.newPage();
    await first.goto(url, { waitUntil: 'load' });
    await first.waitForFunction(() => window.SpiderBasicPWABridge?.offlineReady === true);
    await first.reload({ waitUntil: 'load' });
    await first.waitForFunction(() => !!navigator.serviceWorker.controller && window.SpiderBasicPWABridge?.offlineReady);
    await first.evaluate(async () => {
      const request = indexedDB.open('phase6-update', 1);
      const db = await new Promise((resolve, reject) => {
        request.onupgradeneeded = () => request.result.createObjectStore('values');
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      await new Promise((resolve, reject) => {
        const tx = db.transaction('values', 'readwrite');
        tx.objectStore('values').put('preserved', 'key');
        tx.oncomplete = resolve;
        tx.onerror = () => reject(tx.error);
      });
      db.close();
    });
    if (mode === '--sqlite') {
      await first.waitForFunction(() => document.documentElement.dataset.phase00Sqlite === '42');
      await first.evaluate(async () => {
        if (!spider_OpenDatabase(7)) throw new Error('SQLite open failed');
        let bytes;
        try {
          if (!spider_DatabaseUpdate(7, 'CREATE TABLE persisted (value INTEGER)') ||
              !spider_DatabaseUpdate(7, 'INSERT INTO persisted VALUES (314)')) {
            throw new Error(spider_DatabaseError());
          }
          bytes = spider_DatabaseID(7).export();
        } finally {
          spider_CloseDatabase(7);
        }
        const request = indexedDB.open('phase6-update', 1);
        const db = await new Promise((resolve, reject) => {
          request.onsuccess = () => resolve(request.result);
          request.onerror = () => reject(request.error);
        });
        try {
          await new Promise((resolve, reject) => {
            const tx = db.transaction('values', 'readwrite');
            tx.objectStore('values').put(bytes, 'sqlite');
            tx.oncomplete = resolve;
            tx.onerror = () => reject(tx.error);
          });
        } finally {
          db.close();
        }
      });
    }
    const second = await context.newPage();
    await second.goto(url, { waitUntil: 'load' });
    await second.waitForFunction(() => !!navigator.serviceWorker.controller);

    await fs.writeFile(workerFile, 'this is deliberately invalid JavaScript !!!', 'utf8');
    const failed = await first.evaluate(async () => {
      try {
        await (await navigator.serviceWorker.getRegistration()).update();
        return false;
      } catch {
        return true;
      }
    });
    assert.equal(failed, true, 'invalid worker update should fail');
    assert.equal(await first.evaluate(() => !!navigator.serviceWorker.controller), true);
    console.log('PASS: failed worker update retains the existing controller');

    const updated = original.replace(match[0], `const VERSION = "${nextVersion}";`);
    await new Promise(resolve => setTimeout(resolve, 1200));
    await fs.writeFile(workerFile, updated, 'utf8');
    await first.evaluate(async () => (await navigator.serviceWorker.getRegistration()).update());
    await first.waitForFunction(() => window.SpiderBasicPWABridge.hasUpdate());
    const firstApply = await first.evaluate(() => {
      const accepted = window.SpiderBasicPWABridge.applyUpdate();
      return { accepted, error: window.SpiderBasicPWABridge.errorCode() };
    });
    assert.equal(firstApply.accepted, true, `ApplyUpdate refused: ${firstApply.error}`);
    await first.waitForFunction(() => window.SpiderBasicPWABridge.errorCode() === 'MULTIPLE_CLIENTS');
    await second.close();
    assert.equal(await first.evaluate(() => window.SpiderBasicPWABridge.applyUpdate()), true);
    await first.waitForFunction(version => window.SpiderBasicPWABridge?.cacheVersion() === version, nextVersion);
    const cachesAfter = await first.evaluate(() => caches.keys());
    const prefix = `spiderbasic-pwa:${new URL('.', url).href}:`;
    const scoped = cachesAfter.filter(name => name.startsWith(prefix));
    assert.deepEqual(scoped, [prefix + nextVersion]);
    const stored = await first.evaluate(async () => {
      const request = indexedDB.open('phase6-update', 1);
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
    assert.equal(stored, 'preserved');
    console.log('PASS: multi-tab refusal, update, reload, old-cache cleanup and IndexedDB persistence');
    if (mode === '--sqlite') {
      await first.waitForFunction(() => document.documentElement.dataset.phase00Sqlite === '42');
      const sqliteValue = await first.evaluate(async () => {
        const request = indexedDB.open('phase6-update', 1);
        const db = await new Promise((resolve, reject) => {
          request.onsuccess = () => resolve(request.result);
          request.onerror = () => reject(request.error);
        });
        let bytes;
        try {
          bytes = await new Promise((resolve, reject) => {
            const read = db.transaction('values').objectStore('values').get('sqlite');
            read.onsuccess = () => resolve(read.result);
            read.onerror = () => reject(read.error);
          });
        } finally {
          db.close();
        }
        if (!(bytes instanceof Uint8Array) || !spider_OpenDatabase(7, { view8: bytes })) {
          throw new Error('Persisted SQLite database could not be opened');
        }
        try {
          if (!spider_DatabaseQuery(7, 'SELECT value FROM persisted') || !spider_NextDatabaseRow(7)) {
            throw new Error(spider_DatabaseError());
          }
          const value = spider_GetDatabaseLong(7, 0);
          spider_FinishDatabaseQuery(7);
          return value;
        } finally {
          spider_CloseDatabase(7);
        }
      });
      assert.equal(sqliteValue, 314);
      console.log('PASS: exported SQLite database persisted in IndexedDB and reopened after update and cache cleanup');
    }
  } finally {
    try {
      await fs.writeFile(workerFile, original, 'utf8');
    } finally {
      try {
        if (context) {
          try { await context.setOffline(false); } finally { await context.close(); }
        }
      } finally {
        if (browser) await browser.close();
      }
    }
  }
}

main().catch(error => {
  console.error('FAIL:', error.stack || error);
  process.exitCode = 1;
});
