import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import { extname, join, resolve, relative, sep } from 'node:path';
import { chromium } from 'playwright-core';

const [siteArgument, resultArgument] = process.argv.slice(2);
if (!siteArgument || !resultArgument) throw new Error('Provide the extracted website root and result JSON path.');

const site = resolve(siteArgument);
const resultPath = resolve(resultArgument);
const executablePath = process.env.PHASE090_BROWSER ||
  join(process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)', 'Microsoft', 'Edge', 'Application', 'msedge.exe');
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.wasm': 'application/wasm',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8'
};
const result = { status: 'FAIL', syntheticDataOnly: true, executablePath };
const errors = [];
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
  context = await browser.newContext();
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
  const origin = `http://127.0.0.1:${server.address().port}`;
  await page.goto(`${origin}/SecureSQLite_Basic.html`);
  // The example reports its outcome as a "Result: PASSED/FAILED" line in its visible log.
  await page.waitForFunction(
    () => /Result: (PASSED|FAILED)/.test(document.querySelector('textarea')?.value ?? ''),
    undefined,
    { timeout: 90000, polling: 50 }
  );
  const state = await page.evaluate(() => /Result: (PASSED|FAILED)/.exec(document.querySelector('textarea')?.value ?? '')?.[1]);
  assert.equal(state, 'PASSED', `Packaged example reported ${state ?? 'no status'}.`);
  assert.deepEqual(errors, [], `Browser reported errors: ${errors.join('; ')}`);
  result.status = 'PASS';
  result.browserVersion = browser.version();
  result.checks = ['compiled packaged example ran', 'persistent commit confirmed', 'synthetic row read back'];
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
