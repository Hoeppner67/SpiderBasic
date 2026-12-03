// Phase7-BrowserFunctions.js
// Copyright (c) 2026 Thorsten Hoeppner
// SpiderBasic Module License (SBML) 1.0
// SPDX-License-Identifier: LicenseRef-SBML-1.0
// Commercial and non-commercial use permitted; standalone resale prohibited.
// See LICENSE for full terms. Contact: Thorsten.Hoeppner@mailbox.org

const assert = require('node:assert/strict');
const { chromium } = require('playwright-core');

async function main() {
  const [executablePath, url] = process.argv.slice(2);
  assert.ok(executablePath && url, 'Usage: node Phase7-BrowserFunctions.js <edge> <module-url>');
  const browser = await chromium.launch({ executablePath, headless: true });
  try {
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto(url + '?probe=dirty#fragment', { waitUntil: 'load' });
    await page.waitForFunction(() => !!window.SpiderBasicPWABridge);
    assert.equal(await page.evaluate(() => window.SpiderBasicPWABridge.getDirtyGuard()), false);
    assert.equal(await page.evaluate(() => window.SpiderBasicPWABridge.setDirtyGuard(true)), true);
    assert.equal(await page.evaluate(() => window.SpiderBasicPWABridge.getDirtyGuard()), true);
    await page.evaluate(() => window.SpiderBasicPWABridge.setDirtyGuard(true));
    assert.equal(await page.evaluate(() => window.SpiderBasicPWABridge.getDirtyGuard()), true);
    assert.equal(await page.evaluate(() => window.SpiderBasicPWABridge.setDirtyGuard(false)), true);
    assert.equal(await page.evaluate(() => window.SpiderBasicPWABridge.getDirtyGuard()), false);
    await page.evaluate(() => window.SpiderBasicPWABridge.setDirtyGuard(false));
    assert.equal(await page.evaluate(() => window.SpiderBasicPWABridge.getDirtyGuard()), false);
    await page.evaluate(() => {
      window.__phase7UnrelatedBeforeUnload = () => {};
      window.addEventListener('beforeunload', window.__phase7UnrelatedBeforeUnload);
    });
    await page.evaluate(() => window.SpiderBasicPWABridge.setDirtyGuard(true));
    assert.equal(await page.evaluate(() => window.SpiderBasicPWABridge.getDirtyGuard()), true);
    await page.evaluate(() => window.SpiderBasicPWABridge.setDirtyGuard(false));
    assert.equal(await page.evaluate(() => typeof window.__phase7UnrelatedBeforeUnload), 'function');
    const before = page.url();
    await page.evaluate(() => window.SpiderBasicPWABridge.reloadPage());
    await page.waitForLoadState('load');
    assert.equal(new URL(page.url()).search, new URL(before).search);
    assert.equal(new URL(page.url()).hash, new URL(before).hash);
    await context.close();
  } finally {
    await browser.close();
  }
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
