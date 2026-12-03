// Documentation-Assets.js
// Copyright (c) 2026 Thorsten Hoeppner
// SpiderBasic Module License (SBML) 1.0
// SPDX-License-Identifier: LicenseRef-SBML-1.0
// Commercial and non-commercial use permitted; standalone resale prohibited.
// See LICENSE for full terms. Contact: Thorsten.Hoeppner@mailbox.org

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

async function main() {
  const [playwrightPath, browserPath] = process.argv.slice(2);
  if (!playwrightPath || !browserPath) {
    throw new Error('Usage: node Documentation-Assets.js <playwright-core path> <browser executable>');
  }
  const { chromium } = require(playwrightPath);
  const browser = await chromium.launch({ executablePath: browserPath, headless: true });
  try {
    const page = await browser.newPage();
    const referenceStyle = path.join(__dirname, '..', 'Documentation-Sources', 'Reference-Assets', 'style.css');
    const publishedStyle = path.join(__dirname, '..', '..', 'Documentation', 'assets', 'style.css');
    assert.deepEqual(fs.readFileSync(publishedStyle), fs.readFileSync(referenceStyle),
      'published stylesheet must match the retained WebUI stylesheet');
    await page.setContent(`<!doctype html><html lang="en"><body data-language-root="../">
      <button data-theme-toggle>Theme</button>
      <div class="code-wrap"><button data-copy>Copy</button><pre><code class="language-purebasic"></code></pre></div>
      <label for="api-search">Search</label><input id="api-search">
      <ul id="api-search-results" hidden></ul><p data-search-empty hidden>No results</p>
      <a class="language-link" href="../../de/commands/example.html">Deutsch</a>
    </body></html>`);
    const source = 'If PWA::IsOnline() And x < 10 & y > 0\n  OtherModule::Run("<tag> & ä") ; <comment>\nEndIf\n<svg onload="globalThis.injected=true"></svg>';
    await page.locator('code').evaluate((element, value) => { element.textContent = value; }, source);
    await page.evaluate(() => {
      window.ModuleSearchIndex = { en: [{ title: 'PWA::ApplyUpdate()', terms: 'pwa applyupdate update', description: 'Apply an update', category: 'PWA', href: 'commands/pwa-applyupdate.html' }] };
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: { writeText: async (value) => { window.copiedText = value; } }
      });
    });
    await page.addScriptTag({ path: path.join(__dirname, '..', '..', 'Documentation', 'assets', 'documentation.js') });

    assert.equal(await page.locator('code').textContent(), source, 'highlighting must preserve all original characters');
    assert.equal(await page.locator('code svg').count(), 0, 'source markup must never become executable HTML');
    assert.equal(await page.evaluate(() => globalThis.injected), undefined);
    assert.equal(await page.locator('code .token-call').count(), 2, 'arbitrary module prefixes must be highlighted');
    await page.locator('[data-copy]').click();
    await page.waitForFunction(() => window.copiedText !== undefined);
    assert.equal(await page.evaluate(() => window.copiedText), source, 'copy must preserve the original source');
    await page.locator('#api-search').fill('applyupdate');
    assert.equal(await page.locator('#api-search-results a').count(), 1);
    assert.equal(await page.locator('#api-search-results a').getAttribute('href'), '../commands/pwa-applyupdate.html');
    await page.locator('[data-theme-toggle]').click();
    assert.ok(['light', 'dark'].includes(await page.locator('html').getAttribute('data-theme')));
    const theme = await page.locator('html').getAttribute('data-theme');
    await page.locator('[data-theme-toggle]').click();
    assert.notEqual(await page.locator('html').getAttribute('data-theme'), theme);
    await page.close();

    const manual = await browser.newPage({ viewport: { width: 1200, height: 800 } });
    await manual.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: { writeText: async (value) => { window.copiedText = value; } }
      });
    });
    await manual.goto(pathToFileURL(path.join(__dirname, '..', '..', 'Documentation', 'index.html')).href);
    await manual.locator('a[href="de/index.html"]').click();
    await manual.locator('#api-search').fill('ApplyUpdate');
    await manual.locator('#api-search-results a').first().click();
    assert.equal(await manual.locator('h1').textContent(), 'PWA::ApplyUpdate()');
    assert.match(await manual.locator('[rel="next"]').getAttribute('href'), /^pwa-/);
    await manual.locator('[data-copy]').first().click();
    await manual.waitForFunction(() => window.copiedText !== undefined);
    assert.equal(await manual.evaluate(() => window.copiedText), 'PWA::ApplyUpdate()');
    await manual.locator('.language-link').click();
    assert.equal(await manual.locator('html').getAttribute('lang'), 'en');
    assert.equal(await manual.locator('h1').textContent(), 'PWA::ApplyUpdate()');
    await manual.locator('a[href="index.html#const-pwa-event-updateapplied"]').click();
    assert.equal(await manual.evaluate(() => location.hash), '#const-pwa-event-updateapplied');
    assert.equal(await manual.locator('#const-pwa-event-updateapplied').count(), 1);
    await manual.locator('#api-search').fill('Error_MultipleClients');
    assert.match(await manual.locator('#api-search-results a').first().getAttribute('href'), /const-pwa-error-multipleclients/);
    await manual.locator('#api-search').fill('Project configuration');
    await manual.locator('#api-search-results a[href="../guides/configuration.html"]').click();
    assert.equal(await manual.locator('h1').textContent(), 'Project configuration');
    assert.match(await manual.locator('main').textContent(), /schemaVersion/);
    await manual.locator('.language-link').click();
    assert.equal(await manual.locator('h1').textContent(), 'Projektkonfiguration');
    assert.match(await manual.url(), /\/de\/guides\/configuration\.html$/);
    await manual.locator('a[href="../chapters/index.html"]').first().click();
    await manual.locator('a[href="internal-cli.html"]').first().click();
    await manual.locator('a[href="../commands/cli-run.html"]').first().click();
    assert.equal(await manual.locator('h1').textContent(), 'CLI::Run()');
    assert.ok(await manual.locator('.sidebar-command-list a').count() > 0);
    await manual.setViewportSize({ width: 390, height: 800 });
    await manual.locator('[data-menu-toggle]').click();
    assert.equal(await manual.locator('.site-layout').evaluate((element) => element.classList.contains('nav-open')), true);
    await manual.locator('[data-menu-toggle]').click();
    assert.equal(await manual.locator('.site-layout').evaluate((element) => element.classList.contains('nav-open')), false);
    await manual.close();
    const current = await browser.newPage({ viewport: { width: 1200, height: 800 }, colorScheme: 'light' });
    await current.goto(pathToFileURL(path.join(__dirname, '..', '..', 'Documentation', 'de', 'commands', 'pwa-applyupdate.html')).href);
    const screenshotDir = process.argv[4];
    if (screenshotDir) {
      await current.screenshot({ path: path.join(screenshotDir, 'pwa-documentation.png') });
    }
    await current.close();
    console.log('PASS: file:// navigation, search, language, copy, responsive menu, theme and safe Basic highlighting');
  } finally {
    await browser.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
