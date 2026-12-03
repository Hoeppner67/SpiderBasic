/* SpiderBasic PWA Toolkit release 1.0.0 */
// sw.js
// Copyright (c) 2026 Thorsten Hoeppner
// SpiderBasic Module License (SBML) 1.0
// SPDX-License-Identifier: LicenseRef-SBML-1.0
// Commercial and non-commercial use permitted; standalone resale prohibited.
// See LICENSE for full terms. Contact: Thorsten.Hoeppner@mailbox.org

const VERSION = __VERSION__;
const APP_VERSION = __APP_VERSION__;
const FILES = __FILES__;
const EXCLUDED = __EXCLUDED__;
const RUNTIME_CACHE_ENABLED = __RUNTIME_CACHE_ENABLED__;
const RUNTIME_CACHE_MAX_ENTRIES = __RUNTIME_CACHE_MAX_ENTRIES__;
const RUNTIME_CACHE_MAX_BYTES = __RUNTIME_CACHE_MAX_BYTES__;
const RUNTIME_CACHE_ALLOWLIST = __RUNTIME_CACHE_ALLOWLIST__;
const NAVIGATION_FALLBACK = __NAVIGATION_FALLBACK__;
const scope = self.registration.scope;
const scopeUrl = new URL(scope);
const cachePrefix = 'spiderbasic-pwa:' + scope + ':';
const cacheName = cachePrefix + VERSION;
const runtimeCacheName = cacheName + ':runtime';
const entryUrl = new URL(FILES[0], scope).href;
const allowed = new Set(FILES.map(path => new URL(path, scope).href));
const excluded = EXCLUDED.map(path => new URL(path, scope).href);
const runtimeAllowlist = RUNTIME_CACHE_ALLOWLIST.map(path => new URL(path, scope).href);
let runtimeQueue = Promise.resolve();

function isWithinScope(url) {
  return url.origin === scopeUrl.origin && url.href.startsWith(scopeUrl.href);
}

function isExcluded(url) {
  const href = url.href;
  return excluded.some(path => href === path || (path.endsWith('/') && href.startsWith(path)));
}

function isRuntimeAllowed(url) {
  return runtimeAllowlist.some(path => url.href === path || (path.endsWith('/') && url.href.startsWith(path)));
}

function isPublicResponse(response) {
  if (!response.ok || response.status !== 200 || response.type !== 'basic') return false;
  const cacheControl = response.headers.get('Cache-Control') || '';
  if (!/\bpublic\b/i.test(cacheControl) || /\b(private|no-store|no-cache)\b/i.test(cacheControl)) return false;
  if (response.headers.has('Vary')) return false;
  const contentLength = response.headers.get('Content-Length');
  if (contentLength === null || !/^\d+$/.test(contentLength)) return false;
  const size = Number(contentLength);
  if (!Number.isSafeInteger(size) || size < 0 || size > RUNTIME_CACHE_MAX_BYTES) return false;
  return true;
}

function storeRuntimeResponse(cache, url, response) {
  const next = runtimeQueue.then(async () => {
    await cache.put(url, response);
    const keys = await cache.keys();
    const sizes = [];
    let totalBytes = 0;
    for (const key of keys) {
      const cachedResponse = await cache.match(key);
      const size = cachedResponse ? Number(cachedResponse.headers.get('Content-Length')) || 0 : 0;
      sizes.push(size);
      totalBytes += size;
    }
    while (keys.length > RUNTIME_CACHE_MAX_ENTRIES || totalBytes > RUNTIME_CACHE_MAX_BYTES) {
      const size = sizes.shift() || 0;
      await cache.delete(keys.shift());
      totalBytes -= size;
    }
  });
  runtimeQueue = next.catch(error => {
    console.error('PWA: runtime cache write failed:', error);
  });
  return runtimeQueue;
}

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    try {
      await cache.addAll(FILES.map(path => new Request(new URL(path, scope), {
        cache: 'reload',
        credentials: 'omit',
        redirect: 'error'
      })));
    } catch (error) {
      await caches.delete(cacheName);
      throw error;
    }
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names
      .filter(name => name.startsWith(cachePrefix) && name !== cacheName && name !== runtimeCacheName)
      .map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', event => {
  const port = event.ports && event.ports[0];
  if (!port || !event.data || typeof event.data.type !== 'string') return;
  if (event.data.type === 'SB_PWA_STATUS') {
    event.waitUntil((async () => {
      try {
        const names = await caches.keys();
        const exists = names.includes(cacheName);
        const cache = exists ? await caches.open(cacheName) : null;
        const ready = Boolean(cache) && (await Promise.all(
          FILES.map(path => cache.match(new URL(path, scope).href))
        )).every(Boolean);
        port.postMessage({
          type: 'SB_PWA_STATUS_RESULT',
          ready,
          cacheVersion: VERSION,
          appVersion: APP_VERSION
        });
      } catch (error) {
        console.error('PWA: offline status check failed:', error);
        port.postMessage({
          type: 'SB_PWA_STATUS_RESULT',
          ready: false,
          cacheVersion: VERSION,
          appVersion: APP_VERSION,
          error: 'CACHE_STORAGE'
        });
      }
    })());
    return;
  }
  if (event.data.type === 'SB_PWA_ACTIVATE') {
    event.waitUntil((async () => {
      try {
        const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
        const scopedWindows = windows.filter(client => client.url.startsWith(scope));
        if (scopedWindows.length !== 1 || !event.source || scopedWindows[0].id !== event.source.id) {
          port.postMessage({ accepted: false, code: 'MULTIPLE_CLIENTS' });
          return;
        }
        port.postMessage({ accepted: true, cacheVersion: VERSION });
        await self.skipWaiting();
      } catch (_) {
        port.postMessage({ accepted: false, code: 'SERVICE_WORKER' });
      }
    })());
  }
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || request.headers.has('Authorization')) return;
  const url = new URL(request.url);
  if (!isWithinScope(url)) return;

  const excludedUrl = new URL(url.href);
  excludedUrl.search = '';
  if (isExcluded(excludedUrl)) return;

  if (request.mode === 'navigate' && NAVIGATION_FALLBACK) {
    const navigationUrl = new URL(url.href);
    navigationUrl.search = '';
    const cacheKey = allowed.has(navigationUrl.href) ? navigationUrl.href : entryUrl;
    event.respondWith((async () => {
      const cache = await caches.open(cacheName);
      return (await cache.match(cacheKey)) || fetch(request);
    })());
    return;
  }

  if (allowed.has(url.href)) {
    event.respondWith((async () => {
      const cache = await caches.open(cacheName);
      return (await cache.match(url.href)) || fetch(request);
    })());
    return;
  }

  if (!RUNTIME_CACHE_ENABLED || url.search || request.credentials !== 'omit' || !isRuntimeAllowed(url)) return;
  event.respondWith((async () => {
    const cache = await caches.open(runtimeCacheName);
    const cached = await cache.match(url.href);
    if (cached) return cached;
    const response = await fetch(request);
    if (isPublicResponse(response)) {
      await storeRuntimeResponse(cache, url.href, response.clone());
    }
    return response;
  })());
});
