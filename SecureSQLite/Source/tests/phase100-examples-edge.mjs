// Functional check of the four standalone examples in Microsoft Edge.
// Usage: node phase100-examples-edge.mjs <site directory> <result.json>
// The site directory holds the compiled example pages (SecureSQLite_Basic.html, ...,
// SecureSQLite_Inactivity0.html = Inactivity compiled with InactivityMinutes = 0),
// Libraries/ and SpiderBasic/javascript/.
import { createServer } from 'node:http';
import { readFile, writeFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, extname, resolve, relative, sep } from 'node:path';
import { chromium } from 'playwright-core';

const site = resolve(process.argv[2]);
const resultPath = resolve(process.argv[3]);
const executablePath = process.env.PHASE060_BROWSER ||
  join(process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)', 'Microsoft', 'Edge', 'Application', 'msedge.exe');
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.wasm': 'application/wasm', '.css': 'text/css', '.json': 'application/json' };
const problems = [];
const server = createServer(async (request, response) => {
  const url = new URL(request.url, 'http://127.0.0.1');
  try {
    const file = resolve(site, '.' + decodeURIComponent(url.pathname));
    if (relative(site, file).startsWith('..' + sep)) throw Object.assign(new Error('outside'), { code: 'ENOENT' });
    const body = await readFile(file);
    response.writeHead(200, { 'Content-Type': mime[extname(file)] || 'application/octet-stream' }).end(body);
  } catch (error) {
    // The SpiderBasic-generated example pages declare no favicon; browsers request /favicon.ico by default.
    if (!/\/favicon\.ico$/.test(url.pathname)) problems.push(`HTTP 404 ${url.pathname}`);
    response.writeHead(404).end();
  }
});
await new Promise(done => server.listen(0, '127.0.0.1', done));
const origin = `http://127.0.0.1:${server.address().port}`;
const downloads = await mkdtemp(join(tmpdir(), 'sb-examples-'));
const browser = await chromium.launch({ executablePath, headless: true });
const context = await browser.newContext({ acceptDownloads: true });
const results = {};
const logText = page => page.evaluate(() => document.querySelector('textarea')?.value ?? '');

async function open(name) {
  const page = await context.newPage();
  page.on('pageerror', error => problems.push(`${name} pageerror: ${error.message}`));
  page.on('console', message => {
    if (message.type() === 'error' && !/404|Password field is not contained/.test(message.text())) problems.push(`${name} console: ${message.text()}`);
  });
  await page.goto(`${origin}/${name}.html`);
  return page;
}
async function check(name, fn) {
  try { results[name] = await fn(); } catch (error) { results[name] = `FAIL: ${error.message.split('\n')[0]}`; }
}

await check('Basic', async () => {
  const page = await open('SecureSQLite_Basic');
  await page.waitForFunction(() => /Result: (PASSED|FAILED)/.test(document.querySelector('textarea')?.value ?? ''), undefined, { timeout: 90000 });
  if (!(await logText(page)).includes('Result: PASSED')) throw new Error('Basic reported FAILED.');
  return 'PASS';
});
await check('Password', async () => {
  const page = await open('SecureSQLite_Password');
  await page.waitForFunction(() => /Password lifecycle example passed|Unexpected|ERR_(?!ENVELOPE_AUTH)/.test(document.querySelector('textarea')?.value ?? ''), undefined, { timeout: 90000 });
  const text = await logText(page);
  if (!text.includes('Password lifecycle example passed') || !text.includes('Expected refusal: ERR_ENVELOPE_AUTH')) throw new Error(text);
  return 'PASS';
});
await check('Backup', async () => {
  const page = await open('SecureSQLite_Backup');
  const download = await page.waitForEvent('download', { timeout: 90000 });
  const file = join(downloads, download.suggestedFilename());
  await download.saveAs(file);
  const button = page.getByRole('button', { name: 'Select downloaded backup', exact: true });
  await page.waitForFunction(() => !document.querySelector('.dijitButtonDisabled'), undefined, { timeout: 30000 });
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), button.click()]);
  await chooser.setFiles(file);
  await page.waitForFunction(() => /Import completed in a new empty namespace|ERR_|did not/.test(document.querySelector('textarea')?.value ?? ''), undefined, { timeout: 90000 });
  const text = await logText(page);
  if (!text.includes('Restored row: synthetic backup record') || !text.includes('Import completed')) throw new Error(text);
  return `PASS (${download.suggestedFilename()})`;
});
await check('Inactivity', async () => {
  const page = await open('SecureSQLite_Inactivity0');
  await page.waitForFunction(() => document.body.innerText.includes('Database locked. Enter the password to reopen it.'), undefined, { timeout: 90000 });
  if (await page.evaluate(() => document.body.innerText.includes('Synthetic sensitive content is visible only while unlocked.'))) {
    throw new Error('Sensitive content visible while locked.');
  }
  const prompt = page.locator('input[type=password]');
  await prompt.waitFor({ state: 'visible' });
  await prompt.fill('wrong-password-value');
  await page.getByRole('button', { name: 'Unlock', exact: true }).click();
  await page.waitForFunction(() => /ERR_ENVELOPE_AUTH/.test(document.body.innerText), undefined, { timeout: 60000 });
  await prompt.fill('sample-inactivity-password');
  await page.getByRole('button', { name: 'Unlock', exact: true }).click();
  await page.waitForFunction(() => document.body.innerText.includes('Reopened. Activity timer restarted.') || document.body.innerText.includes('Inactivity threshold'), undefined, { timeout: 60000 });
  return 'PASS';
});

const status = Object.values(results).every(value => value.startsWith('PASS')) && problems.length === 0 ? 'PASS' : 'FAIL';
const output = { status, browserVersion: browser.version(), results, problems };
await writeFile(resultPath, JSON.stringify(output, null, 2));
console.log(JSON.stringify(output, null, 2));
await browser.close();
server.close();
await rm(downloads, { recursive: true, force: true });
process.exitCode = status === 'PASS' ? 0 : 1;
