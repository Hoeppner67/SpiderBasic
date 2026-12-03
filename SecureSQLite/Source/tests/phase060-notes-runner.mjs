import { createServer } from 'node:http';
import { readFile, mkdtemp, rm, writeFile, mkdir } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { tmpdir } from 'node:os';
import { dirname, extname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const releaseRoot = resolve(process.env.PHASE060_STAGE || join(root, 'dist', 'phase090', 'rc1'));
const production = resolve(process.env.PHASE060_WEBSITE || join(releaseRoot, 'notes-project', 'Website'));
const testSite = join(releaseRoot, 'notes-test');
const screenshots = join(releaseRoot, 'screenshots');
const resultPath = join(releaseRoot, 'edge-notes-result.json');
const executablePath = process.env.PHASE060_BROWSER ||
  join(process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)', 'Microsoft', 'Edge', 'Application', 'msedge.exe');
const mime = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.wasm': 'application/wasm', '.css': 'text/css', '.json': 'application/json'
};

const PASSWORD_A = 'Synthetisch-Passwort-Alpha-1';
const PASSWORD_B = 'Synthetisch-Passwort-Beta-22';
const WRONG = 'Synthetisch-Falsch-999';
const UNICODE_TITLE = 'Übung – Größe ✓ 日本語 😀';
const UNICODE_BODY = 'Zeile 1: „Anführungszeichen“ äöüß ÄÖÜ € µ\nZeile 2: 日本語のテキスト 😀 Ωμέγα';
const INJECTION_TITLE = "x'); DROP TABLE notes; --";
const SECRET_MARKERS = [UNICODE_TITLE, 'Anführungszeichen', INJECTION_TITLE, 'Geheimnotiz-Alpha'];
const missingResources = [];
const servedPaths = new Set();

const FIELD = { DbName: 0, Pw1: 1, Pw2: 2, ImpDb: 3, ImpPw: 4, Search: 5, Title: 6, PwCur: 7, PwNew: 8, PwRep: 9, ExportPw: 10, IdleMinutes: 11 };

function startServer(directory) {
  const server = createServer(async (request, response) => {
    try {
      const url = new URL(request.url, 'http://127.0.0.1');
      const filename = resolve(directory, '.' + decodeURIComponent(url.pathname));
      const path = relative(directory, filename);
      if (path === '' || path === '..' || path.startsWith('..' + sep)) {
        missingResources.push(`${directory}: ${url.pathname}`);
        response.writeHead(404).end();
        return;
      }
      const body = await readFile(filename);
      if (directory === production) servedPaths.add(path.split(sep).join('/'));
      response.writeHead(200, { 'Content-Type': mime[extname(filename)] || 'application/octet-stream' }).end(body);
    } catch (error) {
      if (error.code === 'ENOENT') missingResources.push(`${directory}: ${new URL(request.url, 'http://127.0.0.1').pathname}`);
      response.writeHead(error.code === 'ENOENT' ? 404 : 500).end();
    }
  });
  return new Promise((resolveListen, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => resolveListen({ server, origin: `http://127.0.0.1:${server.address().port}` }));
  });
}

const profile = await mkdtemp(join(tmpdir(), 'secure-sqlite-060-'));
const downloads = await mkdtemp(join(tmpdir(), 'secure-sqlite-060-dl-'));
await mkdir(screenshots, { recursive: true });
const result = { phase: process.env.PHASE060_VERSION || '0.9.0-rc.1', status: 'FAIL', syntheticDataOnly: true, executablePath, tests: [], diagnostics: [] };
const consoleLog = [];
const dialogs = [];

const prod = await startServer(production);
const test = await startServer(testSite);
let context;

const sleep = ms => new Promise(resolveSleep => setTimeout(resolveSleep, ms));
function assert(condition, message) { if (!condition) throw new Error(message); }

async function launch() {
  const launched = await chromium.launchPersistentContext(profile, {
    executablePath, headless: true, acceptDownloads: true, viewport: { width: 1000, height: 720 }
  });
  await launched.addInitScript(() => {
    globalThis.__SECURE_SQLITE_TEST__ = true;
    globalThis.__kdfCalls = [];
    for (const method of ['deriveKey', 'deriveBits']) {
      const original = SubtleCrypto.prototype[method];
      SubtleCrypto.prototype[method] = function (algorithm, ...rest) {
        globalThis.__kdfCalls.push({
          algorithm: algorithm?.name,
          hash: typeof algorithm?.hash === 'string' ? algorithm.hash : algorithm?.hash?.name,
          iterations: algorithm?.iterations
        });
        return original.call(this, algorithm, ...rest);
      };
    }
  });
  return launched;
}

async function openApp(origin, query, { initScript } = {}) {
  const page = await context.newPage();
  if (initScript) await page.addInitScript(initScript);
  page.on('pageerror', error => result.diagnostics.push(`pageerror: ${error.message}`));
  page.on('console', message => {
    consoleLog.push(message.text());
    if (message.type() === 'error' && !/404/.test(message.text())) result.diagnostics.push(`console: ${message.text()}`);
  });
  page.on('dialog', async dialog => { dialogs.push(dialog.type()); await dialog.accept(); });
  await page.goto(`${origin}/SecureSQLite_Notes.html${query}`);
  return page;
}

const input = (page, name) => page.locator(`#dijit_form_TextBox_${FIELD[name]}`);
const editor = page => page.locator('#dijit_form_SimpleTextarea_0');
const button = (page, name) => page.getByRole('button', { name, exact: true });

// The application sets no test attributes. Its state is derived from what the user sees:
// the visible page, the save-state label, the password confirmation field and the busy label.
function readUiState() {
  const visible = element => Boolean(element) && element.offsetParent !== null;
  const labelVisible = label => [...document.querySelectorAll('.dijitButtonText')]
    .some(element => element.textContent.trim() === label && visible(element));
  const views = [['import', 'Backup-Datei auswählen …'], ['access', 'Prüfen'], ['tools', 'Passwort ändern'], ['main', 'Neue Notiz']];
  const saveStates = [['saved', '✔ Gespeichert'], ['saving', '… Speicherung läuft'], ['unsaved', '● Ungespeicherte Änderungen'],
    ['failed', '✖ Speicherung fehlgeschlagen'], ['unclear', '? Speicherzustand unklar'], ['locked', '🔒 Datenbank gesperrt']];
  const text = document.body?.innerText || '';
  return {
    view: (views.find(([, label]) => labelVisible(label)) || ['notice'])[0],
    saveState: (saveStates.find(([, label]) => text.includes(label)) || [''])[0],
    accessMode: visible(document.querySelector('#dijit_form_TextBox_2')) ? '2' : '1',
    busy: text.includes('Bitte warten')
  };
}
// Keeps the former attribute names as lookup keys for the derived UI state.
const attr = async (page, name) => {
  const state = await page.evaluate(readUiState);
  return { 'data-notes-view': state.view, 'data-notes-save-state': state.saveState,
    'data-notes-access-mode': state.accessMode, 'data-notes-busy': state.busy ? '1' : '0' }[name];
};

async function waitView(page, view, timeout = 120000) {
  await page.waitForFunction(({ source, expected }) => new Function(`return (${source})()`)().view === expected,
    { source: readUiState.toString(), expected: view }, { timeout, polling: 50 });
}
async function waitSave(page, state, timeout = 60000) {
  await page.waitForFunction(({ source, expected }) => new Function(`return (${source})()`)().saveState === expected,
    { source: readUiState.toString(), expected: state }, { timeout, polling: 50 });
}
async function waitText(page, text, timeout = 60000) {
  await page.waitForFunction(expected => document.body?.innerText.includes(expected), text, { timeout, polling: 50 });
}
async function waitIdle(page, timeout = 60000) {
  await page.waitForFunction(source => !new Function(`return (${source})()`)().busy, readUiState.toString(), { timeout, polling: 25 });
}
const bodyText = page => page.evaluate(() => document.body.innerText);
const listItems = page => page.evaluate(() => [...document.querySelectorAll('.dgrid-row')].map(row => row.textContent.trim()));
const domContains = (page, text) => page.evaluate(needle => {
  const html = document.documentElement.innerHTML;
  const values = [...document.querySelectorAll('input,textarea')].map(element => element.value || '');
  return html.includes(needle) || values.some(value => value.includes(needle));
}, text);
async function assertNoSecrets(page, markers = SECRET_MARKERS) {
  for (const marker of markers) assert(!(await domContains(page, marker)), `Sensitive content is still present in the DOM: ${marker.slice(0, 12)}`);
}
async function shot(page, name) { await page.screenshot({ path: join(screenshots, `${name}.png`) }); }

async function createDatabase(page, password = PASSWORD_A) {
  await waitView(page, 'access');
  await waitIdle(page);
  assert(await attr(page, 'data-notes-access-mode') === '2', 'The first start did not offer database creation.');
  await input(page, 'Pw1').fill(password);
  await input(page, 'Pw2').fill(password);
  await button(page, 'Datenbank erstellen').click();
  await waitView(page, 'main');
  await waitSave(page, 'saved');
  await waitIdle(page);
}
async function inspectNamespace(page, databaseName) {
  await page.waitForFunction(
    () => typeof globalThis.SecureSQLiteBridge?.startInspect === 'function' && globalThis.SecureSQLiteBridge.isReady() === 1,
    undefined,
    { timeout: 30000 }
  );
  const job = await page.evaluate(name => globalThis.SecureSQLiteBridge.startInspect(name), databaseName);
  if (!job) throw new Error(`StartInspect failed immediately: ${await page.evaluate(() => SecureSQLiteBridge.errorName())}`);
  await page.waitForFunction(id => globalThis.SecureSQLiteBridge.jobStatus(id) !== 1, job, { timeout: 30000 });
  return page.evaluate(id => {
    const bridge = globalThis.SecureSQLiteBridge;
    const status = bridge.jobStatus(id);
    const result = status === 2
      ? { state: JSON.parse(bridge.jobInfo(id)).state, errorCode: '' }
      : { state: 'ERROR', errorCode: bridge.jobErrorName(id) };
    if (!bridge.finishJob(id)) throw new Error('FinishJob did not release the inspection job.');
    return result;
  }, job);
}
async function inspectWithoutNamespaceEnumeration(page, databaseName) {
  await page.waitForFunction(
    () => typeof globalThis.SecureSQLiteBridge?.startInspect === 'function' && globalThis.SecureSQLiteBridge.isReady() === 1,
    undefined,
    { timeout: 30000 }
  );
  return page.evaluate(async name => {
    const descriptor = Object.getOwnPropertyDescriptor(IDBFactory.prototype, 'databases');
    Object.defineProperty(IDBFactory.prototype, 'databases', { configurable: true, value: undefined });
    try {
      const bridge = globalThis.SecureSQLiteBridge;
      const job = bridge.startInspect(name);
      if (!job) return { state: 'ERROR', errorCode: bridge.errorName() };
      while (bridge.jobStatus(job) === 1) await new Promise(resolveJob => setTimeout(resolveJob, 1));
      const status = bridge.jobStatus(job);
      const result = status === 2
        ? { state: JSON.parse(bridge.jobInfo(job)).state, errorCode: '' }
        : { state: 'ERROR', errorCode: bridge.jobErrorName(job) };
      if (!bridge.finishJob(job)) throw new Error('FinishJob did not release the inspection job.');
      return result;
    } finally {
      Object.defineProperty(IDBFactory.prototype, 'databases', descriptor);
    }
  }, databaseName);
}
async function createEmptyNamespace(page, databaseName) {
  await page.evaluate(name => new Promise((resolveOpen, reject) => {
    const request = indexedDB.open(name, 1);
    request.onupgradeneeded = () => {
      for (const store of ['datasets', 'snapshots', 'commits', 'keyPackages', 'recoveryKeyPackages']) {
        request.result.createObjectStore(store, { keyPath: 'key' });
      }
    };
    request.onerror = () => reject(request.error);
    request.onsuccess = () => { request.result.close(); resolveOpen(); };
  }), databaseName);
}
async function namespaceSnapshot(page, databaseName) {
  return page.evaluate(name => new Promise((resolveSnapshot, reject) => {
    const open = indexedDB.open(name);
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const database = open.result;
      const stores = [...database.objectStoreNames];
      const tx = database.transaction(stores, 'readonly');
      const snapshot = { version: database.version, stores, records: {}, hashes: {} };
      for (const name of stores) {
        const store = tx.objectStore(name);
        const keys = store.getAllKeys();
        const values = store.getAll();
        keys.onsuccess = () => { snapshot.records[name] = keys.result.map(String).sort(); };
        values.onsuccess = () => {
          const bytes = values.result.flatMap(record =>
            [record.bytes, record.envelope, record.authenticationTag].filter(value => value instanceof Uint8Array)
          );
          snapshot.hashes[name] = Promise.all(bytes.map(async value => {
            const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', value));
            return [...digest].map(byte => byte.toString(16).padStart(2, '0')).join('');
          }));
        };
      }
      tx.oncomplete = async () => {
        try {
          for (const name of stores) snapshot.hashes[name] = await snapshot.hashes[name];
          database.close();
          resolveSnapshot(snapshot);
        } catch (error) { reject(error); }
      };
      tx.onerror = () => { database.close(); reject(tx.error); };
    };
  }), databaseName);
}
async function cloneNamespace(page, sourceName, targetName) {
  const records = await page.evaluate(name => new Promise((resolveRecords, reject) => {
    const open = indexedDB.open(name);
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const database = open.result;
      const stores = [...database.objectStoreNames];
      const tx = database.transaction(stores, 'readonly');
      const output = {};
      for (const store of stores) {
        const request = tx.objectStore(store).getAll();
        request.onsuccess = () => { output[store] = request.result; };
      }
      tx.oncomplete = () => { database.close(); resolveRecords(output); };
      tx.onerror = () => { database.close(); reject(tx.error); };
    };
  }), sourceName);
  await page.evaluate(({ name, records }) => new Promise((resolveClone, reject) => {
    const open = indexedDB.open(name, 1);
    open.onupgradeneeded = () => {
      for (const store of Object.keys(records)) open.result.createObjectStore(store, { keyPath: 'key' });
    };
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const database = open.result;
      const stores = Object.keys(records);
      const tx = database.transaction(stores, 'readwrite');
      for (const store of stores) for (const record of records[store]) tx.objectStore(store).put(record);
      tx.oncomplete = () => { database.close(); resolveClone(); };
      tx.onerror = () => { database.close(); reject(tx.error); };
    };
  }), { name: targetName, records });
}
async function corruptNamespace(page, databaseName, corruption) {
  await page.evaluate(({ name, corruption }) => new Promise((resolveDamage, reject) => {
    const open = indexedDB.open(name);
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const database = open.result;
      const tx = database.transaction(['datasets', 'snapshots', 'commits', 'keyPackages'], 'readwrite');
      const heads = tx.objectStore('datasets');
      if (corruption === 'missing-head') heads.clear();
      else if (corruption === 'missing-envelope') tx.objectStore('keyPackages').delete('dataset:1');
      else {
        const request = heads.get('dataset');
        request.onsuccess = () => {
          const head = request.result;
          if (corruption === 'missing-snapshot') tx.objectStore('snapshots').delete(`dataset:${head.snapshotGeneration}`);
          else if (corruption === 'missing-commit') tx.objectStore('commits').delete(head.operationId);
          else if (corruption === 'contradictory-head') {
            head.dataRevision++;
            heads.put(head);
          }
        };
      }
      tx.oncomplete = () => { database.close(); resolveDamage(); };
      tx.onerror = () => { database.close(); reject(tx.error); };
    };
  }), { name: databaseName, corruption });
}
async function unlock(page, password = PASSWORD_A) {
  await waitView(page, 'access');
  await waitIdle(page);
  assert(await attr(page, 'data-notes-access-mode') === '1', 'A password prompt was expected for existing data.');
  await input(page, 'Pw1').fill(password);
  await button(page, 'Entsperren').click();
  await waitView(page, 'main');
  await waitSave(page, 'saved');
  await waitIdle(page);
}
async function addNote(page, title, content) {
  await button(page, 'Neue Notiz').click();
  await input(page, 'Title').fill(title);
  await editor(page).fill(content);
  await button(page, 'Speichern').click();
  await page.waitForFunction(expected => [...document.querySelectorAll('.dgrid-row')].some(row => row.textContent.includes(expected)), title.slice(0, 12), { timeout: 60000 });
  await waitIdle(page);
  await waitSave(page, 'saved');
}
async function waitIdleTitle(page, title) {
  await page.waitForFunction(expected => document.querySelector('#dijit_form_TextBox_6').value === expected, title, { timeout: 60000, polling: 50 });
}
async function lockNow(page) {
  await button(page, 'Datenbank sperren').click();
  await waitView(page, 'access');
  await waitSave(page, 'locked');
}
async function installFault(page, mode) {
  await page.evaluate(async requested => {
    const bridge = globalThis.SecureSQLiteBridge;
    let session = null;
    for (let handle = 1; handle < 80 && !session; handle++) {
      try { session = bridge.diagnostics.sessionForTest(handle); } catch { /* handle is not open */ }
    }
    if (!session) throw new Error('No open session found.');
    const hooks = await import('/Libraries/phase0452e-internal-test-hooks.mjs');
    const engine = hooks.getPersistentSessionTestEngine(session);
    if (!globalThis.__fault || globalThis.__fault.engine !== engine) {
      const state = { engine, original: engine.commitSnapshot.bind(engine), calls: 0, mode: 'none' };
      globalThis.__fault = state;
      engine.commitSnapshot = async (...args) => {
        state.calls++;
        if (state.mode === 'quota') throw Object.assign(new Error('Simulated quota failure'), { code: 'STORAGE_QUOTA_EXCEEDED' });
        if (state.mode === 'unknown-written') {
          await state.original(...args);
          throw Object.assign(new Error('Simulated lost acknowledgement'), { code: 'STORAGE_COMMIT_UNKNOWN' });
        }
        if (state.mode === 'unknown-lost') throw Object.assign(new Error('Simulated lost outcome'), { code: 'STORAGE_COMMIT_UNKNOWN' });
        return state.original(...args);
      };
    }
    globalThis.__fault.mode = requested;
  }, mode);
}
const faultCalls = page => page.evaluate(() => globalThis.__fault?.calls ?? 0);
const diagnostics = page => page.evaluate(() => ({
  jobs: globalThis.SecureSQLiteBridge.diagnostics.openJobCount(),
  sessions: globalThis.SecureSQLiteBridge.diagnostics.openSessionCount()
}));
async function waitNoJobs(page) {
  await page.waitForFunction(() => globalThis.SecureSQLiteBridge.diagnostics.openJobCount() === 0, undefined, { timeout: 5000, polling: 25 });
}

let failureProbe = null;
async function record(name, action) {
  const started = Date.now();
  try {
    const detail = await action();
    result.tests.push({ name, status: 'PASS', milliseconds: Date.now() - started, detail: detail ?? undefined });
    console.log(`PASS ${name}`);
  } catch (error) {
    let snapshot = '';
    const target = failureProbe ? failureProbe() : null;
    if (target) {
      snapshot = await target.evaluate(source => {
        const state = new Function(`return (${source})()`)();
        return `${state.view}/${state.saveState}/busy=${state.busy} :: ${document.body?.innerText.slice(-400)}`;
      }, readUiState.toString()).catch(() => '');
      await target.screenshot({ path: join(screenshots, `FAIL-${result.tests.length}.png`) }).catch(() => {});
    }
    result.tests.push({ name, status: 'FAIL', milliseconds: Date.now() - started, error: String(error.message || error).slice(0, 600), snapshot });
    console.log(`FAIL ${name}: ${error.message}\n  ${snapshot.replace(/\n/g, ' | ')}`);
  }
}

const dbMain = `notes-${randomUUID().slice(0, 8)}`;
const dbRestored = `${dbMain}-restored`;
const dbOld = `${dbMain}-old`;
let main;
failureProbe = () => main;

try {
  context = await launch();
  result.browserVersion = context.browser().version();
  const url = `?db=${dbMain}`;

  await record('Erststart: Datenbank kann erstellt werden', async () => {
    main = await openApp(prod.origin, url);
    await waitView(main, 'access');
    assert(await attr(main, 'data-notes-access-mode') === '2', 'Create mode expected.');
    assert((await bodyText(main)).includes('Neue Datenbank erstellen'), 'Create heading missing.');
    const calls = await main.evaluate(() => globalThis.__kdfCalls.length);
    const inspected = await inspectNamespace(main, dbMain);
    assert(inspected.state === 'EMPTY', `A missing namespace must be EMPTY, got ${JSON.stringify(inspected)}.`);
    assert(await main.evaluate(async name => !(await indexedDB.databases()).some(entry => entry.name === name), dbMain),
      'Inspect created the missing IndexedDB namespace.');
    assert(await main.evaluate(before => globalThis.__kdfCalls.length === before, calls),
      'Inspect derived a key for an empty namespace.');
    await shot(main, '01-erststart');
    await input(main, 'Pw1').fill(PASSWORD_A);
    await input(main, 'Pw2').fill(PASSWORD_A + 'x');
    await button(main, 'Datenbank erstellen').click();
    await waitText(main, 'stimmen nicht überein');
    assert(await attr(main, 'data-notes-view') === 'access', 'A mismatched password must not create a database.');
    await input(main, 'Pw1').fill('kurz');
    await input(main, 'Pw2').fill('kurz');
    await button(main, 'Datenbank erstellen').click();
    await waitText(main, 'mindestens 10');
    await createDatabase(main);
    await shot(main, '02-leere-liste');
    const noPassword = await main.evaluate(() => [...document.querySelectorAll('input[type=password]')].every(element => element.value === ''));
    assert(noPassword, 'Password fields were not cleared after use.');
    return { database: dbMain };
  });

  await record('Inspect: leere und vollständige Namespaces, KDF-Freiheit und unveränderte Daten', async () => {
    const emptyName = `${dbMain}-empty`;
    await createEmptyNamespace(main, emptyName);
    const emptyBefore = await namespaceSnapshot(main, emptyName);
    const calls = await main.evaluate(() => globalThis.__kdfCalls.length);
    const empty = await inspectNamespace(main, emptyName);
    const emptyAfter = await namespaceSnapshot(main, emptyName);
    assert(empty.state === 'EMPTY', `An existing empty namespace must be EMPTY, got ${JSON.stringify(empty)}.`);
    assert(JSON.stringify(emptyBefore) === JSON.stringify(emptyAfter), 'Inspect changed an existing empty namespace.');

    await lockNow(main);
    const completeBefore = await namespaceSnapshot(main, dbMain);
    const beforeKdf = await main.evaluate(() => globalThis.__kdfCalls.length);
    const present = await inspectNamespace(main, dbMain);
    const completeAfter = await namespaceSnapshot(main, dbMain);
    assert(present.state === 'PRESENT', `A structurally complete namespace must be PRESENT, got ${JSON.stringify(present)}.`);
    assert(JSON.stringify(completeBefore) === JSON.stringify(completeAfter), 'Inspect changed a complete namespace.');
    assert(await main.evaluate(before => globalThis.__kdfCalls.length === before, beforeKdf),
      'Inspect derived a key for a complete namespace.');

    const unsupportedName = `${dbMain}-version`;
    await main.evaluate(name => new Promise((resolveOpen, reject) => {
      const request = indexedDB.open(name, 2);
      request.onupgradeneeded = () => request.result.createObjectStore('unsupported', { keyPath: 'key' });
      request.onerror = () => reject(request.error);
      request.onsuccess = () => { request.result.close(); resolveOpen(); };
    }), unsupportedName);
    const unsupported = await inspectNamespace(main, unsupportedName);
    assert(unsupported.state === 'ERROR' && unsupported.errorCode === 'STORAGE_VERSION_UNSUPPORTED',
      `An unsupported schema must fail closed, got ${JSON.stringify(unsupported)}.`);

    const unavailable = await inspectWithoutNamespaceEnumeration(main, `${dbMain}-unknown`);
    assert(unavailable.state === 'ERROR' && unavailable.errorCode === 'STORAGE_UNAVAILABLE',
      `Missing namespace enumeration must fail closed, got ${JSON.stringify(unavailable)}.`);

    for (const corruption of ['missing-head', 'missing-snapshot', 'missing-commit', 'missing-envelope', 'contradictory-head']) {
      const name = `${dbMain}-${corruption}`;
      await cloneNamespace(main, dbMain, name);
      await corruptNamespace(main, name, corruption);
      const before = await namespaceSnapshot(main, name);
      const result = await inspectNamespace(main, name);
      const after = await namespaceSnapshot(main, name);
      assert(result.state === 'INCOMPLETE',
        `${corruption} must be INCOMPLETE, got ${JSON.stringify(result)}.`);
      assert(JSON.stringify(before) === JSON.stringify(after), `Inspect changed the ${corruption} fixture.`);
    }

    await unlock(main);
    return { empty: empty.state, present: present.state, incompleteFixtures: 5, errors: [unsupported.errorCode, unavailable.errorCode] };
  });

  await record('Notiz erstellen: dauerhaft gespeichert (Umlaute/Unicode, SQL-Zeichen)', async () => {
    await addNote(main, UNICODE_TITLE, UNICODE_BODY);
    assert(await attr(main, 'data-notes-save-state') === 'saved', 'Saved state expected.');
    assert((await editor(main).inputValue()) === UNICODE_BODY, 'Unicode content was altered.');
    await addNote(main, INJECTION_TITLE, 'Geheimnotiz-Alpha 100% sicher_test');
    await addNote(main, 'Einkaufsliste', 'Äpfel, Brot, Milch');
    const items = await listItems(main);
    assert(items.length === 3, `Three notes expected, saw ${items.length}.`);
    assert(items.some(item => item.includes(UNICODE_TITLE)), 'Unicode title missing in the list.');
    assert(items.some(item => item.includes(INJECTION_TITLE)), 'SQL-like title was not stored literally.');
    await shot(main, '03-notizen');
    return { notes: items.length };
  });

  await record('Doppelklick auf Speichern startet nur eine Operation', async () => {
    await button(main, 'Neue Notiz').click();
    await input(main, 'Title').fill('Doppelklick');
    await editor(main).fill('nur einmal');
    await button(main, 'Speichern').dblclick();
    await main.waitForFunction(() => [...document.querySelectorAll('.dgrid-row')].some(row => row.textContent.includes('Doppelklick')), undefined, { timeout: 60000 });
    await waitIdle(main);
    await waitSave(main, 'saved');
    const items = await listItems(main);
    assert(items.filter(item => item.includes('Doppelklick')).length === 1, 'A repeated click created more than one note.');
    assert(items.length === 4, `Four notes expected, saw ${items.length}.`);
  });

  await record('Notiz bearbeiten: Änderungen dauerhaft gespeichert', async () => {
    await main.locator('.dgrid-row').filter({ hasText: 'Einkaufsliste' }).first().click();
    await waitIdleTitle(main, 'Einkaufsliste');
    await waitIdle(main);
    await editor(main).fill('Äpfel, Brot, Milch, Käse');
    await button(main, 'Speichern').click();
    await sleep(100);
    await waitIdle(main);
    await waitSave(main, 'saved');
    const actual = await editor(main).inputValue();
    assert(actual === 'Äpfel, Brot, Milch, Käse', `The edit was not applied. Title="${await input(main, 'Title').inputValue()}" Editor="${actual}"`);
    assert((await listItems(main)).length === 4, 'An edit must not create another note.');
    await lockNow(main);
    await unlock(main);
    await main.locator('.dgrid-row').filter({ hasText: 'Einkaufsliste' }).first().click();
    await main.waitForFunction(() => document.querySelector('#dijit_form_SimpleTextarea_0').value.includes('Käse'), undefined, { timeout: 30000 });
  });

  await record('Suche: korrekte Ergebnisse (Wildcards werden nicht ausgewertet)', async () => {
    const search = input(main, 'Search');
    const countFor = async text => {
      await search.fill('');
      await search.pressSequentially(text, { delay: 20 });
      await sleep(1100);
      await waitIdle(main);
      return (await listItems(main)).length;
    };
    assert(await countFor('pfel') === 1, 'Search for "pfel" must find exactly the shopping list.');
    assert(await countFor('Geheimnotiz') === 1, 'Search in the content failed.');
    assert(await countFor('%') === 1, 'A literal percent sign must not act as a wildcard.');
    assert(await countFor('_') === 1, 'A literal underscore must not act as a wildcard.');
    assert(await countFor('nichts-gefunden-xyz') === 0, 'An unknown term must return no notes.');
    assert(await countFor('') === 4, 'Clearing the search must list all notes.');
  });

  await record('Notiz löschen: Bestätigung und persistente Löschung', async () => {
    await main.locator('.dgrid-row').filter({ hasText: 'Doppelklick' }).first().click();
    await waitIdleTitle(main, 'Doppelklick');
    await button(main, 'Löschen').click();
    await waitText(main, 'endgültig löschen');
    await shot(main, '04-loeschen-bestaetigung');
    await button(main, 'Abbrechen').click();
    assert((await listItems(main)).length === 4, 'Cancelling must keep the note.');
    await button(main, 'Löschen').click();
    await button(main, 'Endgültig löschen').click();
    await waitSave(main, 'saved');
    await main.waitForFunction(() => document.querySelectorAll('.dgrid-row').length === 3, undefined, { timeout: 30000 });
    assert(!(await listItems(main)).some(item => item.includes('Doppelklick')), 'The note was not deleted.');
  });

  await record('Seitenreload: Datenbestand bleibt erhalten (Passwort erforderlich)', async () => {
    await main.reload();
    await unlock(main);
    const items = await listItems(main);
    assert(items.length === 3, `Three notes expected after reload, saw ${items.length}.`);
    await main.locator('.dgrid-row').filter({ hasText: 'Übung' }).first().click();
    await waitIdleTitle(main, UNICODE_TITLE);
    assert((await editor(main).inputValue()) === UNICODE_BODY, 'Unicode content differs after reload.');
  });

  await record('Zweites Fenster: exklusive Session bleibt erhalten', async () => {
    const second = await openApp(prod.origin, url);
    await waitView(second, 'notice');
    await waitText(second, 'STORAGE_BUSY');
    await shot(second, '05-zweites-fenster');
    assert(await attr(second, 'data-notes-view') === 'notice', 'The second window must not reach the data.');
    const inspection = await inspectNamespace(second, dbMain);
    assert(inspection.state === 'ERROR' && inspection.errorCode === 'STORAGE_BUSY',
      `Inspect must respect the session lock, got ${JSON.stringify(inspection)}.`);
    await addNote(main, 'Während zweites Fenster offen', 'weiterhin bedienbar');
    await button(second, 'Erneut versuchen').click();
    await waitText(second, 'STORAGE_BUSY');
    await lockNow(main);
    await button(second, 'Erneut versuchen').click();
    await waitView(second, 'access');
    await unlock(second);
    assert((await listItems(second)).length === 4, 'The second window did not see the committed note.');
    await second.close();
    await sleep(500);
    await main.reload();
    await unlock(main);
  });

  await record('Manuelle Sperrung: erneute Passwortabfrage, Inhalte verborgen', async () => {
    await lockNow(main);
    await assertNoSecrets(main);
    assert((await listItems(main)).length === 0, 'The list was not cleared on lock.');
    assert((await bodyText(main)).includes('Datenbank gesperrt'), 'Locked state missing.');
    await shot(main, '06-gesperrt');
    await unlock(main);
  });

  await record('Falsches Passwort: Zugriff abgewiesen, nichts überschrieben', async () => {
    await lockNow(main);
    await input(main, 'Pw1').fill(WRONG);
    await button(main, 'Entsperren').click();
    await waitText(main, 'ERR_ENVELOPE_AUTH');
    assert(await attr(main, 'data-notes-view') === 'access', 'Access must stay on the password prompt.');
    assert(await attr(main, 'data-notes-access-mode') === '1', 'A wrong password must never offer a new database.');
    assert(!(await bodyText(main)).includes('Datenbank erstellen'), 'Creating a database must not be offered.');
    await unlock(main);
    assert((await listItems(main)).length === 4, 'The notes changed after a rejected password.');
  });

  await record('Passwortwechsel: neues Passwort funktioniert', async () => {
    await button(main, 'Sicherheit und Backup').click();
    await waitView(main, 'tools');
    await shot(main, '07-sicherheit');
    assert((await bodyText(main)).includes('Aktuell: 15 Minute'), 'The default inactivity time must be 15 minutes.');
    await input(main, 'ExportPw').fill(PASSWORD_A);
    const [oldBackup] = await Promise.all([
      main.waitForEvent('download', { timeout: 120000 }),
      button(main, 'Verschlüsseltes Backup exportieren').click()
    ]);
    await oldBackup.saveAs(join(downloads, 'backup-old-password.ssbackup'));
    await waitText(main, 'Verschlüsseltes Backup erstellt');
    await input(main, 'PwCur').fill(WRONG);
    await input(main, 'PwNew').fill(PASSWORD_B);
    await input(main, 'PwRep').fill(PASSWORD_B);
    await button(main, 'Passwort ändern').click();
    await waitText(main, 'Das bisherige Passwort ist falsch');
    await input(main, 'PwCur').fill(PASSWORD_A);
    await input(main, 'PwNew').fill(PASSWORD_B);
    await input(main, 'PwRep').fill(PASSWORD_B + 'x');
    await button(main, 'Passwort ändern').click();
    await waitText(main, 'stimmen nicht überein');
    await input(main, 'PwCur').fill(PASSWORD_A);
    await input(main, 'PwNew').fill(PASSWORD_B);
    await input(main, 'PwRep').fill(PASSWORD_B);
    await button(main, 'Passwort ändern').click();
    await waitText(main, 'Das Passwort wurde geändert');
    await button(main, 'Zurück zu den Notizen').click();
    await waitView(main, 'main');
    await lockNow(main);
    await input(main, 'Pw1').fill(PASSWORD_A);
    await button(main, 'Entsperren').click();
    await waitText(main, 'ERR_ENVELOPE_AUTH');
    await unlock(main, PASSWORD_B);
    assert((await listItems(main)).length === 4, 'Notes missing after the password change.');
  });

  await record('Backup-Export: verschlüsselte Datei erstellt', async () => {
    await button(main, 'Sicherheit und Backup').click();
    await waitView(main, 'tools');
    await input(main, 'ExportPw').fill(WRONG);
    await button(main, 'Verschlüsseltes Backup exportieren').click();
    await waitText(main, 'Es wurde kein Backup erstellt');
    await input(main, 'ExportPw').fill(PASSWORD_B);
    const [download] = await Promise.all([
      main.waitForEvent('download', { timeout: 120000 }),
      button(main, 'Verschlüsseltes Backup exportieren').click()
    ]);
    const file = join(downloads, 'backup-new-password.ssbackup');
    await download.saveAs(file);
    assert(/^SecureSQLite_Notes_Backup_\d{4}-\d{2}-\d{2}_\d{6}\.ssbackup$/.test(download.suggestedFilename()), `Unexpected file name ${download.suggestedFilename()}.`);
    const bytes = await readFile(file);
    assert(bytes.length > 1000, 'The backup is unexpectedly small.');
    assert(bytes.subarray(0, 8).toString('latin1') === 'SBBACK01', 'The backup does not carry the package magic.');
    const text = bytes.toString('latin1') + bytes.toString('utf8');
    for (const marker of ['Geheimnotiz', 'Einkaufsliste', 'Übung', 'SQLite format 3', 'CREATE TABLE', PASSWORD_A, PASSWORD_B]) {
      assert(!text.includes(marker), `The backup contains readable data: ${marker}`);
    }
    await waitText(main, 'Verschlüsseltes Backup erstellt');
    return { file: download.suggestedFilename(), bytes: bytes.length };
  });

  await record('Inaktivitätskonfiguration: Wert wird übernommen und geprüft', async () => {
    await input(main, 'IdleMinutes').fill('0');
    await button(main, 'Übernehmen').click();
    await waitText(main, 'von 1 bis 60');
    await input(main, 'IdleMinutes').fill('20');
    await button(main, 'Übernehmen').click();
    await waitText(main, 'auf 20 Minute');
    await input(main, 'IdleMinutes').fill('15');
    await button(main, 'Übernehmen').click();
    await button(main, 'Zurück zu den Notizen').click();
    await waitView(main, 'main');
  });

  await record('Browser-Neustart: erneute Passwortauthentifizierung', async () => {
    await main.close();
    await context.close();
    context = await launch();
    main = await openApp(prod.origin, url);
    await unlock(main, PASSWORD_B);
    assert((await listItems(main)).length === 4, 'Notes missing after the browser restart.');
    const kdf = (await main.evaluate(() => globalThis.__kdfCalls)).filter(call => call.algorithm === 'PBKDF2');
    assert(kdf.length === 1, `Expected one PBKDF2 derivation during password unlock, saw ${kdf.length}.`);
    assert(kdf.every(call => call.iterations === 600000 && call.hash === 'SHA-256'), 'A derivation did not use PBKDF2-HMAC-SHA-256 with 600000 iterations.');
    return { pbkdf2Calls: kdf.length, iterations: 600000, hash: 'SHA-256' };
  });

  await record('Backup-Import: Wiederherstellung in leeren Namespace', async () => {
    await lockNow(main);
    await button(main, 'Backup einspielen …').click();
    await waitView(main, 'import');
    await shot(main, '08-import');
    const chooser = async file => {
      const [fileChooser] = await Promise.all([main.waitForEvent('filechooser'), button(main, 'Backup-Datei auswählen …').click()]);
      await fileChooser.setFiles(file);
      await waitText(main, file.split(sep).pop());
    };
    await input(main, 'ImpDb').fill(dbRestored);
    await input(main, 'ImpPw').fill(PASSWORD_A);
    await chooser(join(downloads, 'backup-new-password.ssbackup'));
    await button(main, 'Prüfen und wiederherstellen').click();
    await waitText(main, 'ERR_ENVELOPE_AUTH');
    assert(await attr(main, 'data-notes-view') === 'import', 'A wrong backup password must not restore anything.');
    await input(main, 'ImpDb').fill(dbRestored);
    await input(main, 'ImpPw').fill(PASSWORD_B);
    await chooser(join(downloads, 'backup-new-password.ssbackup'));
    await button(main, 'Prüfen und wiederherstellen').click();
    await waitView(main, 'main');
    await waitSave(main, 'saved');
    const items = await listItems(main);
    assert(items.length === 4, `Four restored notes expected, saw ${items.length}.`);
    assert(items.some(item => item.includes(UNICODE_TITLE)), 'The restored unicode title is missing.');
    assert(await main.evaluate(() => document.querySelector('#dijit_form_TextBox_0').value) === dbRestored, 'The restored namespace is not active.');
    await shot(main, '09-wiederhergestellt');
    await lockNow(main);
  });

  await record('Älteres Backup: benötigt das frühere Passwort', async () => {
    await button(main, 'Backup einspielen …').click();
    await waitView(main, 'import');
    const [fileChooser] = await Promise.all([main.waitForEvent('filechooser'), button(main, 'Backup-Datei auswählen …').click()]);
    await fileChooser.setFiles(join(downloads, 'backup-old-password.ssbackup'));
    await waitText(main, 'backup-old-password.ssbackup');
    await input(main, 'ImpDb').fill(dbOld);
    await input(main, 'ImpPw').fill(PASSWORD_B);
    await button(main, 'Prüfen und wiederherstellen').click();
    await waitText(main, 'frühere Passwort');
    assert(await attr(main, 'data-notes-view') === 'import', 'A wrong backup password must not restore anything.');
    await input(main, 'ImpPw').fill(PASSWORD_A);
    await button(main, 'Prüfen und wiederherstellen').click();
    await waitView(main, 'main');
    assert((await listItems(main)).length === 4, 'The older backup must contain the notes of its time.');
    await lockNow(main);
  });

  await record('Import in belegten Namespace: keine Überschreibung', async () => {
    await button(main, 'Backup einspielen …').click();
    await waitView(main, 'import');
    const [fileChooser] = await Promise.all([main.waitForEvent('filechooser'), button(main, 'Backup-Datei auswählen …').click()]);
    await fileChooser.setFiles(join(downloads, 'backup-old-password.ssbackup'));
    await waitText(main, 'backup-old-password.ssbackup');
    await input(main, 'ImpDb').fill(dbRestored);
    await input(main, 'ImpPw').fill(PASSWORD_A);
    await button(main, 'Prüfen und wiederherstellen').click();
    await waitText(main, 'STORAGE_CONFLICT');
    await waitText(main, 'nichts überschrieben');
    assert(await attr(main, 'data-notes-view') === 'import', 'A conflicting import must stay in the import dialog.');
    await button(main, 'Zurück').click();
    await waitView(main, 'access');
    await input(main, 'DbName').fill(dbRestored);
    await button(main, 'Prüfen').click();
    await waitIdle(main);
    await waitText(main, 'Datenbank entsperren');
    await unlock(main, PASSWORD_B);
    assert((await listItems(main)).length === 4, 'The occupied namespace was modified by the rejected import.');
    await lockNow(main);
  });

  await record('Fehlerhafte Backup-Datei wird abgewiesen', async () => {
    await button(main, 'Backup einspielen …').click();
    await waitView(main, 'import');
    const damaged = join(downloads, 'damaged.ssbackup');
    const original = await readFile(join(downloads, 'backup-new-password.ssbackup'));
    await writeFile(damaged, original.subarray(0, Math.floor(original.length / 2)));
    const [fileChooser] = await Promise.all([main.waitForEvent('filechooser'), button(main, 'Backup-Datei auswählen …').click()]);
    await fileChooser.setFiles(damaged);
    await waitText(main, 'damaged.ssbackup');
    await input(main, 'ImpDb').fill(`${dbMain}-damaged`);
    await input(main, 'ImpPw').fill(PASSWORD_B);
    await button(main, 'Prüfen und wiederherstellen').click();
    await waitText(main, 'fehlerhaft');
    await button(main, 'Zurück').click();
    await waitView(main, 'access');
  });

  await record('Konkurrierende Neuanlage ersetzt keinen vorhandenen Datenbestand (STORAGE_CONFLICT)', async () => {
    const fresh = `notes-${randomUUID().slice(0, 8)}-race`;
    const tabA = await openApp(prod.origin, `?db=${fresh}`);
    await waitView(tabA, 'access');
    assert(await attr(tabA, 'data-notes-access-mode') === '2', 'Tab A must see an empty namespace.');
    assert((await inspectNamespace(tabA, fresh)).state === 'EMPTY', 'The initial namespace inspection must be empty.');
    const tabB = await openApp(prod.origin, `?db=${fresh}`);
    await createDatabase(tabB, PASSWORD_A);
    await addNote(tabB, 'Geheimnotiz-Alpha Race', 'bleibt erhalten');
    await lockNow(tabB);
    await input(tabA, 'Pw1').fill(PASSWORD_B);
    await input(tabA, 'Pw2').fill(PASSWORD_B);
    await button(tabA, 'Datenbank erstellen').click();
    await waitText(tabA, 'STORAGE_CONFLICT');
    await waitText(tabA, 'nicht ersetzt');
    assert(await attr(tabA, 'data-notes-access-mode') === '1', 'After the conflict only unlocking may be offered.');
    await unlock(tabB, PASSWORD_A);
    assert((await listItems(tabB)).some(item => item.includes('Geheimnotiz-Alpha Race')), 'The existing data was changed by the competing creation.');
    await tabA.close();
    await tabB.close();
  });

  await record('Beschädigter Datenbestand wird nie automatisch ersetzt', async () => {
    const damaged = `notes-${randomUUID().slice(0, 8)}-damaged`;
    const tab = await openApp(prod.origin, `?db=${damaged}`);
    await createDatabase(tab, PASSWORD_A);
    await addNote(tab, 'Geheimnotiz-Alpha beschädigt', 'bleibt unverändert');
    await lockNow(tab);
    const counts = name => tab.evaluate(database => new Promise((resolveCounts, reject) => {
      const request = indexedDB.open(database);
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const db = request.result;
        const stores = ['datasets', 'snapshots', 'commits', 'keyPackages'];
        const transaction = db.transaction(stores, 'readonly');
        const found = {};
        for (const store of stores) {
          const count = transaction.objectStore(store).count();
          count.onsuccess = () => { found[store] = count.result; };
        }
        transaction.oncomplete = () => { db.close(); resolveCounts(found); };
        transaction.onerror = () => reject(transaction.error);
      };
    }), name);
    const intact = await counts(damaged);
    assert(intact.datasets > 0 && intact.snapshots > 0 && intact.keyPackages > 0, 'The dataset must exist before it is damaged.');
    // Damage the dataset head record directly in IndexedDB (synthetic corruption).
    await tab.evaluate(database => new Promise((resolveClear, reject) => {
      const request = indexedDB.open(database);
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const db = request.result;
        const transaction = db.transaction(['datasets'], 'readwrite');
        transaction.objectStore('datasets').clear();
        transaction.oncomplete = () => { db.close(); resolveClear(); };
        transaction.onerror = () => reject(transaction.error);
      };
    }), damaged);
    await tab.reload();
    await waitView(tab, 'notice');
    await waitIdle(tab);
    assert(!(await bodyText(tab)).includes('Datenbank erstellen'), 'A damaged namespace must not offer creation.');
    const after = await counts(damaged);
    assert(after.snapshots === intact.snapshots && after.keyPackages === intact.keyPackages && after.commits === intact.commits,
      `The damaged dataset was modified: ${JSON.stringify(intact)} -> ${JSON.stringify(after)}`);
    assert(after.datasets === 0, 'The damaged dataset head was recreated.');
    assert(await attr(tab, 'data-notes-view') === 'notice', 'A damaged dataset must never be treated as empty or opened.');
    await tab.close();
  });

  await record('Inaktivitätssperre: sensible Inhalte verborgen, Session gesperrt', async () => {
    const idle = await openApp(prod.origin, `?db=${dbMain}&idleSeconds=5`);
    await unlock(idle, PASSWORD_B).catch(async () => {
      // The main tab may still hold the namespace; release it first.
      throw new Error('Unlock for the idle test failed.');
    });
    await idle.locator('.dgrid-row').filter({ hasText: 'Übung' }).first().click();
    await waitIdleTitle(idle, UNICODE_TITLE);
    assert(await domContains(idle, 'Anführungszeichen'), 'The sensitive content should be visible before the idle lock.');
    await sleep(7500);
    await waitView(idle, 'access', 30000);
    await waitSave(idle, 'locked');
    await assertNoSecrets(idle);
    assert(await attr(idle, 'data-notes-access-mode') === '1', 'Re-authentication must be required.');
    assert((await bodyText(idle)).includes('Datenbank gesperrt'), 'The locked state must be visible.');
    await shot(idle, '10-inaktivitaet');
    await unlock(idle, PASSWORD_B);
    await idle.close();
  });

  await record('Fehlende Browserunterstützung: sichere Fehlermeldung ohne Fallback', async () => {
    const unsupported = await openApp(prod.origin, `?db=${dbMain}-unsupported`, {
      initScript: () => { Object.defineProperty(Navigator.prototype, 'locks', { get() { return undefined; } }); }
    });
    await waitView(unsupported, 'notice');
    await waitText(unsupported, 'Fehlende Browser-Voraussetzungen: Web Locks API');
    assert(!(await bodyText(unsupported)).includes('Datenbank erstellen'), 'No database may be offered without Web Locks.');
    assert(await unsupported.evaluate(() => typeof globalThis.SecureSQLiteBridge === 'undefined'),
      'The bridge must not initialize when browser prerequisites are missing.');
    await unsupported.close();
  });

  // ---- Controlled fault checks (module test build, simulated storage faults) ----
  const dbFault = `notes-${randomUUID().slice(0, 8)}-fault`;
  const faultUrl = `?db=${dbFault}`;
  let fault;
  failureProbe = () => fault;

  await record('Speicherfehler (simuliert): kein falscher Speichererfolg, expliziter Retry', async () => {
    fault = await openApp(test.origin, faultUrl);
    await createDatabase(fault);
    await installFault(fault, 'quota');
    await button(fault, 'Neue Notiz').click();
    await input(fault, 'Title').fill('Fehlerfall');
    await editor(fault).fill('Geheimnotiz-Alpha Fehler');
    await button(fault, 'Speichern').click();
    await waitSave(fault, 'failed');
    assert((await bodyText(fault)).includes('NICHT dauerhaft gespeichert'), 'The failure must be reported explicitly.');
    assert(await button(fault, 'Jetzt speichern').isVisible(), 'An explicit save button must be offered.');
    assert(await button(fault, 'Speichern').isDisabled(), 'Further edits must be blocked while the state is unresolved.');
    await shot(fault, '11-speicherfehler');
    const calls = await faultCalls(fault);
    await installFault(fault, 'none');
    await sleep(300);
    assert(await faultCalls(fault) === calls, 'No automatic retry may occur.');
    await button(fault, 'Jetzt speichern').click();
    await waitSave(fault, 'saved');
    await fault.waitForFunction(() => [...document.querySelectorAll('.dgrid-row')].some(row => row.textContent.includes('Fehlerfall')), undefined, { timeout: 30000 });
    await lockNow(fault);
    await unlock(fault);
    assert((await listItems(fault)).some(item => item.includes('Fehlerfall')), 'The retried commit was not persisted.');
  });

  await record('Unbekannter Commit-Ausgang (bestätigt): einmalige ResolveCommit-Auflösung', async () => {
    await installFault(fault, 'unknown-written');
    const before = await faultCalls(fault);
    await button(fault, 'Neue Notiz').click();
    await input(fault, 'Title').fill('Unklar bestätigt');
    await editor(fault).fill('x');
    await button(fault, 'Speichern').click();
    await waitSave(fault, 'unclear');
    assert(await button(fault, 'Speicherzustand prüfen').isVisible(), 'Resolution must be offered.');
    assert(!(await button(fault, 'Jetzt speichern').isVisible().catch(() => false)), 'An unknown commit must not offer a retry.');
    await shot(fault, '12-unklar');
    await installFault(fault, 'none');
    await sleep(300);
    assert(await faultCalls(fault) === before + 1, 'An unknown commit must not be retried automatically.');
    await button(fault, 'Speicherzustand prüfen').click();
    await waitSave(fault, 'saved');
    assert(await faultCalls(fault) === before + 1, 'Resolution must not send another commit.');
    await lockNow(fault);
    await unlock(fault);
    assert((await listItems(fault)).some(item => item.includes('Unklar bestätigt')), 'The confirmed commit is missing.');
  });

  await record('Unbekannter Commit-Ausgang (nicht bestätigt): eindeutiger Fehlerzustand, kein Auto-Retry', async () => {
    await installFault(fault, 'unknown-lost');
    const before = await faultCalls(fault);
    await button(fault, 'Neue Notiz').click();
    await input(fault, 'Title').fill('Unklar verloren');
    await editor(fault).fill('y');
    await button(fault, 'Speichern').click();
    await waitSave(fault, 'unclear');
    await button(fault, 'Speicherzustand prüfen').click();
    await waitText(fault, 'Zustand bleibt unklar');
    assert(await attr(fault, 'data-notes-save-state') === 'unclear', 'The state must stay unclear.');
    assert(await faultCalls(fault) === before + 1, 'No commit may be retried after Commit_Unknown.');
    await button(fault, 'Datenbank sperren').click();
    await waitText(fault, 'NICHT kryptografisch gesperrt');
    assert((await diagnostics(fault)).sessions === 1, 'The session must remain open after the failed lock.');
    await assertNoSecrets(fault, ['Unklar verloren', 'Geheimnotiz-Alpha Fehler']);
    assert((await bodyText(fault)).includes('Datenbank gesperrt') === false || (await bodyText(fault)).includes('NICHT kryptografisch gesperrt'), 'A failed lock was presented as success.');
    await shot(fault, '13-sperrung-fehlgeschlagen');
    await button(fault, 'Seite neu laden (verwirft Ungespeichertes)').click();
    await button(fault, 'Wirklich neu laden? Ungespeichertes geht verloren').click();
    await unlock(fault);
    const items = await listItems(fault);
    assert(items.some(item => item.includes('Unklar bestätigt')) && !items.some(item => item.includes('Unklar verloren')),
      'The unconfirmed change must not appear as persisted.');
    assert(dialogs.includes('beforeunload'), 'The best-effort unload guard did not trigger.');
  });

  await record('Inaktivitätssperre bei Speicherfehler: Inhalte bleiben verborgen, Änderungen nicht verworfen', async () => {
    await fault.close();
    await sleep(500);
    const idle = await openApp(test.origin, `${faultUrl}&idleSeconds=6`);
    failureProbe = () => idle;
    await unlock(idle);
    await installFault(idle, 'quota');
    await button(idle, 'Neue Notiz').click();
    await input(idle, 'Title').fill('Idle Fehler');
    await editor(idle).fill('Geheimnotiz-Alpha Idle');
    await button(idle, 'Speichern').click();
    await waitSave(idle, 'failed');
    await waitText(idle, 'NICHT kryptografisch gesperrt');
    await assertNoSecrets(idle, ['Idle Fehler', 'Geheimnotiz-Alpha Idle', 'Fehlerfall']);
    assert((await diagnostics(idle)).sessions === 1, 'The failed idle lock must not claim a closed session.');
    await shot(idle, '14-idle-sperrfehler');
    await installFault(idle, 'none');
    await button(idle, 'Erneut sperren').click();
    await waitView(idle, 'access');
    await waitSave(idle, 'locked');
    assert(await attr(idle, 'data-notes-save-state') === 'locked', 'The locked state must be shown.');
    await waitNoJobs(idle);
    assert((await diagnostics(idle)).sessions === 0, 'The session must be closed after the successful lock.');
    await unlock(idle);
    assert((await listItems(idle)).some(item => item.includes('Idle Fehler')), 'The unconfirmed change was discarded instead of persisted.');
    await waitIdle(idle);
    await waitNoJobs(idle);
    await idle.close();
  });

  await record('Keine Passwörter oder Inhalte in Storage, Cookies oder Konsolenmeldungen', async () => {
    const leaks = await main.evaluate(({ passwords }) => {
      const dump = JSON.stringify([{ ...localStorage }, { ...sessionStorage }, document.cookie]);
      return passwords.filter(password => dump.includes(password));
    }, { passwords: [PASSWORD_A, PASSWORD_B, WRONG] });
    assert(leaks.length === 0, 'A password was found in web storage.');
    const logged = consoleLog.join('\n');
    for (const secret of [PASSWORD_A, PASSWORD_B, WRONG, 'Anführungszeichen', 'Geheimnotiz']) {
      assert(!logged.includes(secret), 'Sensitive data appeared in console output.');
    }
  });

  await record('Produktionsbridge enthält keine Test-Hooks', async () => {
    const page = await openApp(prod.origin, `?db=${dbMain}-hooks`);
    await waitView(page, 'access');
    const state = await page.evaluate(() => ({
      diagnostics: Object.prototype.hasOwnProperty.call(globalThis.SecureSQLiteBridge, 'diagnostics'),
      bridge: typeof globalThis.SecureSQLiteBridge.startInitialize === 'function'
    }));
    assert(state.bridge && !state.diagnostics, 'The shipped bridge exposes diagnostics.');
    await page.close();
  });

  result.status = result.tests.every(item => item.status === 'PASS') ? 'PASS' : 'FAIL';
} catch (error) {
  result.error = error.stack || String(error);
  result.status = 'FAIL';
  process.exitCode = 1;
} finally {
  result.diagnostics = result.diagnostics.slice(0, 40);
  result.missingResources = [...new Set(missingResources)];
  result.servedPaths = [...servedPaths].sort();
  if (result.missingResources.length > 0) {
    result.status = 'FAIL';
    process.exitCode = 1;
  }
  result.beforeUnloadDialogs = dialogs.filter(type => type === 'beforeunload').length;
  if (context) await context.close().catch(() => {});
  await new Promise(done => prod.server.close(done));
  await new Promise(done => test.server.close(done));
  await rm(profile, { recursive: true, force: true });
  await rm(downloads, { recursive: true, force: true });
  await writeFile(resultPath, JSON.stringify(result, null, 2));
  console.log(JSON.stringify({
    status: result.status,
    browserVersion: result.browserVersion,
    passed: result.tests.filter(item => item.status === 'PASS').length,
    failed: result.tests.filter(item => item.status === 'FAIL').map(item => `${item.name}: ${item.error}`),
    missingResources: result.missingResources,
    error: result.error
  }, null, 2));
  if (result.status !== 'PASS') process.exitCode = 1;
}
