import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, extname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const site = resolve(process.argv[2] || join(root, 'dist', 'phase051', 'test'));
const resultPath = resolve(process.argv[3] || join(root, 'dist', 'phase100', 'rc5', 'compatibility-result.json'));
const executablePath = process.env.PHASE100_BROWSER ||
  join(process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)', 'Microsoft', 'Edge', 'Application', 'msedge.exe');
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8'
};
const result = { status: 'FAIL', checks: [] };
const errors = [];
let server;
let browser;
let context;

const scenarios = [
  { name: 'supported browser', expected: [] },
  { name: 'insecure context', secureContext: false, expected: ['Secure Context'] },
  {
    name: 'missing Web Crypto API',
    crypto: false,
    expected: ['Web Crypto API', 'crypto.getRandomValues()', 'crypto.subtle']
  },
  { name: 'missing crypto.getRandomValues()', randomValues: false, expected: ['crypto.getRandomValues()'] },
  { name: 'missing crypto.subtle', subtle: false, expected: ['crypto.subtle'] },
  { name: 'missing Web Locks API', locks: false, expected: ['Web Locks API'] },
  { name: 'missing IndexedDB', indexedDB: false, expected: ['IndexedDB'] },
  { name: 'missing WebAssembly', webAssembly: false, expected: ['WebAssembly'] },
  { name: 'missing URL', url: false, expected: ['URL'] },
  { name: 'missing TextEncoder', textEncoder: false, expected: ['TextEncoder'] },
  { name: 'missing TextDecoder', textDecoder: false, expected: ['TextDecoder'] },
  {
    name: 'multiple missing features',
    secureContext: false,
    crypto: false,
    locks: false,
    indexedDB: false,
    webAssembly: false,
    url: false,
    textEncoder: false,
    textDecoder: false,
    expected: [
      'Secure Context', 'Web Crypto API', 'crypto.getRandomValues()', 'crypto.subtle',
      'Web Locks API', 'IndexedDB', 'WebAssembly', 'URL', 'TextEncoder', 'TextDecoder'
    ]
  }
];

function installFixture(configuration) {
  globalThis.__compatibilitySideEffects = {
    randomValues: 0,
    cryptoOperations: 0,
    lockRequests: 0,
    indexedDBOpen: 0,
    indexedDBDatabases: 0,
    webAssemblyInstantiate: 0
  };
  const counters = globalThis.__compatibilitySideEffects;
  const defineGlobal = (name, value) => Object.defineProperty(globalThis, name, {
    configurable: true, writable: true, value
  });
  const actualCrypto = globalThis.crypto;
  if (actualCrypto) {
    const actualSubtle = actualCrypto.subtle;
    const trackedSubtle = actualSubtle && new Proxy(actualSubtle, {
      get(target, property) {
        const value = Reflect.get(target, property, target);
        if (typeof value !== 'function') return value;
        return function (...args) {
          counters.cryptoOperations++;
          return value.apply(target, args);
        };
      }
    });
    defineGlobal('crypto', new Proxy(actualCrypto, {
      get(target, property) {
        if (property === 'subtle') return trackedSubtle;
        const value = Reflect.get(target, property, target);
        if (property === 'getRandomValues' && typeof value === 'function') {
          return function (...args) {
            counters.randomValues++;
            return value.apply(target, args);
          };
        }
        return typeof value === 'function' ? value.bind(target) : value;
      }
    }));
  }
  const actualLocks = navigator.locks;
  if (actualLocks) {
    Object.defineProperty(navigator, 'locks', {
      configurable: true,
      value: new Proxy(actualLocks, {
        get(target, property) {
          const value = Reflect.get(target, property, target);
          if (property === 'request' && typeof value === 'function') {
            return function (...args) {
              counters.lockRequests++;
              return value.apply(target, args);
            };
          }
          return typeof value === 'function' ? value.bind(target) : value;
        }
      })
    });
  }
  const actualIndexedDB = globalThis.indexedDB;
  if (actualIndexedDB) {
    defineGlobal('indexedDB', new Proxy(actualIndexedDB, {
      get(target, property) {
        const value = Reflect.get(target, property, target);
        if (property === 'open' && typeof value === 'function') {
          return function (...args) {
            counters.indexedDBOpen++;
            return value.apply(target, args);
          };
        }
        if (property === 'databases' && typeof value === 'function') {
          return function (...args) {
            counters.indexedDBDatabases++;
            return value.apply(target, args);
          };
        }
        return typeof value === 'function' ? value.bind(target) : value;
      }
    }));
  }
  const actualWebAssembly = globalThis.WebAssembly;
  if (actualWebAssembly) {
    defineGlobal('WebAssembly', new Proxy(actualWebAssembly, {
      get(target, property) {
        const value = Reflect.get(target, property, target);
        if (property === 'instantiate' && typeof value === 'function') {
          return function (...args) {
            counters.webAssemblyInstantiate++;
            return value.apply(target, args);
          };
        }
        return typeof value === 'function' ? value.bind(target) : value;
      }
    }));
  }

  if (configuration.secureContext === false) defineGlobal('isSecureContext', false);
  if (configuration.crypto === false) defineGlobal('crypto', undefined);
  if (configuration.randomValues === false && globalThis.crypto) {
    defineGlobal('crypto', new Proxy(globalThis.crypto, {
      get(target, property) {
        return property === 'getRandomValues' ? undefined : Reflect.get(target, property, target);
      }
    }));
  }
  if (configuration.subtle === false && globalThis.crypto) {
    defineGlobal('crypto', new Proxy(globalThis.crypto, {
      get(target, property) {
        return property === 'subtle' ? undefined : Reflect.get(target, property, target);
      }
    }));
  }
  if (configuration.locks === false) {
    Object.defineProperty(navigator, 'locks', { configurable: true, value: undefined });
  }
  if (configuration.indexedDB === false) defineGlobal('indexedDB', undefined);
  if (configuration.webAssembly === false) defineGlobal('WebAssembly', undefined);
  if (configuration.url === false) defineGlobal('URL', undefined);
  if (configuration.textEncoder === false) defineGlobal('TextEncoder', undefined);
  if (configuration.textDecoder === false) defineGlobal('TextDecoder', undefined);
}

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
      response.writeHead(200, {
        'Content-Type': mime[extname(filename)] || 'application/octet-stream',
        'Cache-Control': 'no-store'
      }).end(body);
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
  const origin = `http://127.0.0.1:${server.address().port}`;

  for (const scenario of scenarios) {
    const page = await context.newPage();
    const failedResponses = [];
    page.on('pageerror', error => errors.push(`${scenario.name}: ${error.message}`));
    page.on('response', response => {
      if (response.status() >= 400 && !/\/favicon\.ico(?:\?|$)/i.test(response.url())) {
        failedResponses.push(`${response.status()} ${response.url()}`);
      }
    });
    await page.addInitScript(installFixture, scenario);
    await page.goto(`${origin}/secure-sqlite-compatibility.html`);
    await page.waitForFunction(() => document.readyState === 'complete');

    const expectedSupported = scenario.expected.length === 0;
    const values = await page.evaluate(() => ({
      supported: globalThis.g_supported,
      missing: globalThis.g_missing,
      initializationBefore: globalThis.g_state,
      initializationAfter: globalThis.g_stateafter
    }));
    assert.equal(values.supported, expectedSupported ? 1 : 0,
      `${scenario.name}: IsSupported() returned an unexpected value; failed responses: ${failedResponses.join(' | ')}`);
    assert.equal(values.missing, scenario.expected.join(', '),
      `${scenario.name}: GetMissingFeatures() returned different features.`);
    assert.equal(values.initializationBefore, 0, `${scenario.name}: initialization was already started.`);
    assert.equal(values.initializationAfter, 0, `${scenario.name}: feature check initialized SecureSQLite.`);

    const sideEffects = await page.evaluate(() => globalThis.__compatibilitySideEffects);
    assert.deepEqual(sideEffects, {
      randomValues: 0,
      cryptoOperations: 0,
      lockRequests: 0,
      indexedDBOpen: 0,
      indexedDBDatabases: 0,
      webAssemblyInstantiate: 0
    }, `${scenario.name}: compatibility check invoked a browser API.`);
    await page.close();
    result.checks.push({ name: scenario.name, status: 'PASS', missing: scenario.expected });
  }
  assert.deepEqual(errors, [], `Browser errors occurred: ${errors.join('; ')}`);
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
