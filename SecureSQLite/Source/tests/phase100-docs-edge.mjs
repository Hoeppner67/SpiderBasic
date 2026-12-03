import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, extname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const site = resolve(process.argv[2] || join(root, 'Documentation'));
const resultPath = resolve(process.argv[3] || join(root, 'dist', 'phase100', 'rc4', 'edge-documentation-result.json'));
const version = (await readFile(join(root, '..', 'VERSION'), 'utf8')).trim();
const executablePath = process.env.PHASE100_BROWSER ||
  join(process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)', 'Microsoft', 'Edge', 'Application', 'msedge.exe');
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8'
};
const result = { status: 'FAIL', browser: executablePath, checks: [] };
const errors = [];
const externalRequests = [];
let server;
let browser;
let context;

try {
  server = createServer(async (request, response) => {
    try {
      const url = new URL(request.url, 'http://127.0.0.1');
      const filename = resolve(site, `.${decodeURIComponent(url.pathname)}`);
      const path = relative(site, filename);
      if (path === '..' || path.startsWith(`..${sep}`) || resolve(site, path) !== filename) {
        response.writeHead(404).end();
        return;
      }
      const body = await readFile(filename);
      response.writeHead(200, { 'Content-Type': mime[extname(filename)] || 'application/octet-stream' }).end(body);
    } catch (error) {
      response.writeHead(error.code === 'ENOENT' ? 404 : 500).end();
    }
  });
  await new Promise((resolveListen, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolveListen);
  });
  browser = await chromium.launch({ executablePath, headless: true });
  const origin = `http://127.0.0.1:${server.address().port}`;
  context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin });
  const page = await context.newPage();
  page.on('pageerror', error => errors.push(`pageerror: ${error.message}`));
  page.on('console', message => {
    if (message.type() === 'error' && !/404/.test(message.text())) errors.push(`console: ${message.text()}`);
  });
  page.on('response', response => {
    if (response.status() >= 400 && !/\/favicon\.ico(?:\?|$)/i.test(response.url())) {
      errors.push(`HTTP ${response.status()}: ${response.url()}`);
    }
  });
  page.on('request', request => {
    if (/^https?:/i.test(request.url()) && !request.url().startsWith(origin)) externalRequests.push(request.url());
  });

  await page.goto(`${origin}/index.html`);
  assert.ok((await page.title()).includes(`SecureSQLite ${version}`));
  await page.getByRole('link', { name: /Deutsche Referenz/ }).click();
  assert.equal(await page.locator('html').getAttribute('lang'), 'de');
  assert.match(await page.locator('h1').first().innerText(), /SecureSQLite-Dokumentation|SecureSQLite-Referenz/);
  result.checks.push('offline home page and German navigation');

  await page.locator('#api-search').fill('StartInspect');
  const searchResult = page.locator('#api-search-results a').filter({ hasText: 'SecureSQLite::StartInspect()' }).first();
  await searchResult.waitFor({ state: 'visible' });
  await searchResult.click();
  assert.match(page.url(), /\/de\/commands\/startinspect\.html$/);
  assert.equal(await page.locator('html').getAttribute('lang'), 'de');
  assert.match(await page.locator('main').innerText(), /GetInitializeStatus|EMPTY|Namespace/);
  result.checks.push('localized search and command navigation');

  await page.locator('.language-link').click();
  assert.match(page.url(), /\/en\/commands\/startinspect\.html$/);
  assert.equal(await page.locator('html').getAttribute('lang'), 'en');
  const copyButton = page.locator('[data-copy]').first();
  await copyButton.click();
  await page.getByRole('button', { name: 'Copied' }).waitFor({ state: 'visible' });
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), 'SecureSQLite::StartInspect(DatabaseName.s)');
  result.checks.push('deep-link language switch and syntax copy');

  await page.setViewportSize({ width: 390, height: 844 });
  const menuToggle = page.locator('[data-menu-toggle]');
  await menuToggle.click();
  assert.equal(await page.locator('.site-layout .sidebar').isVisible(), true);
  assert.equal(await menuToggle.getAttribute('aria-expanded'), 'true');
  await page.locator('[data-theme-toggle]').click();
  assert.ok(['light', 'dark'].includes(await page.locator('html').getAttribute('data-theme')));
  result.checks.push('responsive navigation and theme toggle');

  assert.deepEqual(externalRequests, [], 'Documentation must not request remote resources.');
  assert.deepEqual(errors, [], `Browser reported errors: ${errors.join('; ')}`);

  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(pathToFileURL(join(site, 'index.html')).href);
  assert.match(await page.title(), /Documentation/);
  await page.getByRole('link', { name: /English reference/ }).click();
  assert.equal(await page.locator('html').getAttribute('lang'), 'en');
  await page.locator('#api-search').fill('StartCommit');
  await page.locator('#api-search-results a').filter({ hasText: 'SecureSQLite::StartCommit()' }).first()
    .waitFor({ state: 'visible' });
  result.checks.push('direct file:// use with local scripts and search');

  result.status = 'PASS';
  result.browserVersion = browser.version();
} catch (error) {
  result.error = error.stack || String(error);
  process.exitCode = 1;
} finally {
  if (context) await context.close().catch(() => {});
  if (browser) await browser.close().catch(() => {});
  if (server) await new Promise(resolveClose => server.close(resolveClose));
  await writeFile(resultPath, JSON.stringify(result, null, 2));
  console.log(JSON.stringify(result, null, 2));
}
