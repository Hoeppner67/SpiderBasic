/* SpiderBasic PWA Toolkit release 1.0.0 */
// pwa-register.js
// Copyright (c) 2026 Thorsten Hoeppner
// SpiderBasic Module License (SBML) 1.0
// SPDX-License-Identifier: LicenseRef-SBML-1.0
// Commercial and non-commercial use permitted; standalone resale prohibited.
// See LICENSE for full terms. Contact: Thorsten.Hoeppner@mailbox.org

(() => {
  'use strict';

  const APP_VERSION = __APP_VERSION__;
  const BUILDER_VERSION = '1.0.0';
  const QUEUE_LIMIT = 128;
  const READY_TIMEOUT_MS = 10000;
  const STATUS_TIMEOUT_MS = 3000;
  const attachedRegistrations = new WeakSet();
  const state = {
    dispatcher: null,
    eventIds: {},
    errorIds: {},
    queue: [],
    registration: null,
    registrationPromise: null,
    initializePromise: null,
    initialized: false,
    online: navigator.onLine,
    offlineReady: false,
    offlineStatusKnown: false,
    cacheVersion: '',
    installPrompt: null,
    updateCheck: null,
    applyRequested: false,
    applyVersion: '',
    waitingNotified: '',
    dirtyGuard: false,
    lastError: { code: 'NONE', message: '' }
  };

  function dispatch(name, detail = {}) {
    if (!state.dispatcher) {
      if (state.queue.length < QUEUE_LIMIT) state.queue.push([name, detail]);
      return;
    }
    const eventId = state.eventIds[name];
    if (!eventId) return;
    let data = Number(detail.data) || 0;
    if (name === 'error') data = state.errorIds[detail.code] || state.errorIds.UNKNOWN || 0;
    state.dispatcher(eventId, data, String(detail.message || ''));
  }

  function setError(code, message) {
    state.lastError = { code, message };
    dispatch('error', { code, message });
  }

  function clearError() {
    state.lastError = { code: 'NONE', message: '' };
  }

  function failureCode(error) {
    return error && error.name === 'NotAllowedError' ? 'USER_ACTIVATION_REQUIRED' : 'SERVICE_WORKER';
  }

  function hasPwaSupport() {
    if (!window.isSecureContext) return 'INSECURE_CONTEXT';
    if (!('serviceWorker' in navigator) || !('caches' in window) || typeof MessageChannel !== 'function') {
      return 'NOT_SUPPORTED';
    }
    return '';
  }

  function withTimeout(promise, milliseconds) {
    let timer = 0;
    return new Promise((resolve, reject) => {
      timer = window.setTimeout(() => {
          const error = new Error('timeout');
          error.name = 'TimeoutError';
          reject(error);
      }, milliseconds);
      promise.then(resolve, reject).finally(() => window.clearTimeout(timer));
    });
  }

  function reported(error) {
    if (error && typeof error === 'object') error.reported = true;
    return error;
  }

  // All versions share one script URL, so duplicates are detected per worker object.
  function notifyUpdateAvailable(force) {
    const waiting = state.registration && state.registration.waiting;
    if (!waiting || (!force && state.waitingNotified === waiting)) return;
    state.waitingNotified = waiting;
    dispatch('updateAvailable', {});
  }

  function ensureRegistration() {
    if (state.registrationPromise) return state.registrationPromise;
    const unsupported = hasPwaSupport();
    if (unsupported) {
      setError(unsupported, unsupported === 'INSECURE_CONTEXT'
        ? 'PWA-Funktionen benötigen einen sicheren Browser-Kontext.'
        : 'Service Worker oder Cache Storage werden nicht unterstützt.');
      return Promise.reject(reported(new Error(unsupported)));
    }

    const workerUrl = new URL('./sw.js', location.href);
    const scopeUrl = new URL('./', location.href);
    state.registrationPromise = navigator.serviceWorker.getRegistration(scopeUrl.href)
      .then(existing => {
        if (existing) {
          const scripts = [existing.active, existing.waiting, existing.installing].filter(Boolean);
          if (scripts.length && scripts.every(worker => new URL(worker.scriptURL).href !== workerUrl.href)) {
            throw new Error('registration-conflict');
          }
          return existing;
        }
        return navigator.serviceWorker.register(workerUrl.href, { scope: scopeUrl.pathname });
      })
      .then(registration => {
        state.registration = registration;
        attachRegistration(registration);
        return registration;
      })
      .catch(error => {
        state.registrationPromise = null;
        const code = error.name === 'TimeoutError' ? 'TIMEOUT' : 'SERVICE_WORKER';
        setError(code, error.message === 'registration-conflict'
          ? 'Ein anderer Service Worker verwendet bereits diesen App-Scope.'
          : 'Der PWA-Service-Worker konnte nicht registriert werden.');
        throw reported(error);
      });
    return state.registrationPromise;
  }

  function attachRegistration(registration) {
    if (attachedRegistrations.has(registration)) return;
    attachedRegistrations.add(registration);
    registration.addEventListener('updatefound', () => {
      const installing = registration.installing;
      if (!installing) return;
      installing.addEventListener('statechange', () => {
        if (installing.state === 'installed' && registration.waiting) {
          notifyUpdateAvailable();
        } else if (installing.state === 'redundant' && state.updateCheck) {
          setError('SERVICE_WORKER', 'Die Service-Worker-Aktualisierung ist fehlgeschlagen.');
          state.updateCheck = null;
        }
      });
    });
    if (registration.waiting) notifyUpdateAvailable();
  }

  function sendWorkerMessage(worker, message, timeout) {
    return new Promise((resolve, reject) => {
      const channel = new MessageChannel();
      const timer = window.setTimeout(() => {
        channel.port1.close();
        reject(Object.assign(new Error('timeout'), { name: 'TimeoutError' }));
      }, timeout);
      channel.port1.onmessage = event => {
        window.clearTimeout(timer);
        channel.port1.close();
        resolve(event.data || {});
      };
      try {
        worker.postMessage(message, [channel.port2]);
      } catch (error) {
        window.clearTimeout(timer);
        channel.port1.close();
        reject(error);
      }
    });
  }

  async function refreshOfflineStatus() {
    const registration = state.registration;
    const worker = registration && registration.active;
    if (!worker) {
      const changed = !state.offlineStatusKnown || state.offlineReady;
      state.offlineReady = false;
      state.offlineStatusKnown = true;
      if (changed) dispatch('offlineUnavailable', {});
      return false;
    }
    try {
      const status = await sendWorkerMessage(worker, { type: 'SB_PWA_STATUS' }, STATUS_TIMEOUT_MS);
      if (status.type !== 'SB_PWA_STATUS_RESULT') throw new Error('invalid-status');
      if (status.error === 'CACHE_STORAGE') {
        throw Object.assign(new Error('cache-storage'), { name: 'CacheStorageError' });
      }
      const changed = !state.offlineStatusKnown || state.offlineReady !== (status.ready === true);
      state.offlineReady = status.ready === true;
      state.offlineStatusKnown = true;
      state.cacheVersion = typeof status.cacheVersion === 'string' ? status.cacheVersion : '';
      clearError();
      if (changed) {
        if (state.offlineReady) dispatch('offlineReady', { message: state.cacheVersion });
        else dispatch('offlineUnavailable', {});
      }
      return state.offlineReady;
    } catch (error) {
      const changed = !state.offlineStatusKnown || state.offlineReady;
      state.offlineReady = false;
      state.offlineStatusKnown = true;
      const code = error.name === 'TimeoutError' ? 'TIMEOUT' : 'SERVICE_WORKER';
      setError(code, error.name === 'TimeoutError'
        ? 'Zeitüberschreitung bei der Prüfung der Offline-Ressourcen.'
        : error.name === 'CacheStorageError'
          ? 'Der Browserzugriff auf Cache Storage ist fehlgeschlagen; Offline-Bereitschaft ist nicht bestätigt.'
        : 'Der Service Worker konnte den Offline-Status nicht bestätigen.');
      if (changed) dispatch('offlineUnavailable', {});
      return false;
    }
  }

  async function initialize() {
    if (state.initialized) {
      refreshOfflineStatus();
      return true;
    }
    if (state.initializePromise) return true;
    state.initializePromise = (async () => {
      const registration = await withTimeout(ensureRegistration(), READY_TIMEOUT_MS);
      state.registration = await withTimeout(navigator.serviceWorker.ready, READY_TIMEOUT_MS);
      attachRegistration(state.registration || registration);
      await refreshOfflineStatus();
      state.initialized = true;
      dispatch('initialized', { data: 1 });
      if (state.lastError.code !== 'NONE') {
        dispatch('error', state.lastError);
      }
      if (state.registration.waiting) notifyUpdateAvailable();
      const updateKey = 'spiderbasic-pwa-updated:' + location.pathname.replace(/[^a-z0-9]/gi, '_');
      const appliedVersion = sessionStorage.getItem(updateKey);
      if (appliedVersion) {
        sessionStorage.removeItem(updateKey);
        dispatch('updateApplied', { message: appliedVersion });
      }
    })().catch(error => {
      state.initializePromise = null;
      if (!error || !error.reported) {
        const code = error.name === 'TimeoutError' ? 'TIMEOUT' : failureCode(error);
        setError(code, code === 'TIMEOUT'
          ? 'Zeitüberschreitung bei der PWA-Initialisierung.'
          : 'Die PWA konnte nicht initialisiert werden.');
      }
    });
    return true;
  }

  function updateDisplayMode() {
    if (navigator.standalone === true) return 'standalone';
    for (const mode of ['standalone', 'fullscreen', 'minimal-ui', 'window-controls-overlay']) {
      if (window.matchMedia && window.matchMedia('(display-mode: ' + mode + ')').matches) return mode;
    }
    if (window.matchMedia && window.matchMedia('(display-mode: browser)').matches) return 'browser';
    return 'unknown';
  }

  function isInstalled() {
    return navigator.standalone === true ||
      Boolean(window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
  }

  function checkForUpdate() {
    if (!state.initialized || !state.registration) {
      setError('NOT_INITIALIZED', 'PWA::Initialize() muss zuerst erfolgreich abgeschlossen werden.');
      return false;
    }
    if (state.updateCheck) {
      setError('OPERATION_IN_PROGRESS', 'Eine Aktualisierungsprüfung läuft bereits.');
      return false;
    }
    state.updateCheck = true;
    state.registration.update().then(() => {
      const registration = state.registration;
      if (registration.waiting) {
        notifyUpdateAvailable(true);
        state.updateCheck = null;
      } else if (!registration.installing) {
        dispatch('noUpdate', {});
        state.updateCheck = null;
      } else {
        const installing = registration.installing;
        const timer = window.setTimeout(() => {
          if (state.updateCheck) {
            setError('TIMEOUT', 'Zeitüberschreitung bei der Aktualisierungsprüfung.');
            state.updateCheck = null;
          }
        }, READY_TIMEOUT_MS);
        installing.addEventListener('statechange', () => {
          if (!state.updateCheck) return;
          if (installing.state === 'installed' && registration.waiting) {
            window.clearTimeout(timer);
            notifyUpdateAvailable();
            state.updateCheck = null;
          } else if (installing.state === 'redundant') {
            window.clearTimeout(timer);
            setError('SERVICE_WORKER', 'Die Service-Worker-Aktualisierung ist fehlgeschlagen.');
            state.updateCheck = null;
          }
        });
      }
    }).catch(() => {
      state.updateCheck = null;
      setError('SERVICE_WORKER', 'Die Aktualisierungsprüfung ist fehlgeschlagen.');
    });
    return true;
  }

  function applyUpdate() {
    if (!state.initialized || !state.registration) {
      setError('NOT_INITIALIZED', 'PWA::Initialize() muss zuerst erfolgreich abgeschlossen werden.');
      return false;
    }
    const waiting = state.registration.waiting;
    if (!waiting) {
      setError('UPDATE_UNAVAILABLE', 'Es wartet keine PWA-Aktualisierung.');
      return false;
    }
    if (state.applyRequested) {
      setError('OPERATION_IN_PROGRESS', 'Die Aktualisierung wird bereits übernommen.');
      return false;
    }
    state.applyRequested = true;
    sendWorkerMessage(waiting, { type: 'SB_PWA_ACTIVATE' }, STATUS_TIMEOUT_MS).then(result => {
      if (!result.accepted) {
        state.applyRequested = false;
        const code = result.code === 'MULTIPLE_CLIENTS' ? 'MULTIPLE_CLIENTS' : 'SERVICE_WORKER';
        setError(code, code === 'MULTIPLE_CLIENTS'
          ? 'Schließe die weiteren App-Tabs, bevor du die Aktualisierung übernimmst.'
          : 'Der wartende Service Worker hat die Aktualisierung abgelehnt.');
        return;
      }
      state.applyVersion = result.cacheVersion || '';
      window.setTimeout(() => {
        if (!state.applyRequested) return;
        state.applyRequested = false;
        setError('TIMEOUT', 'Der neue Service Worker hat die Seite nicht übernommen; lade die Seite neu.');
      }, READY_TIMEOUT_MS);
    }).catch(error => {
      state.applyRequested = false;
      const code = error.name === 'TimeoutError' ? 'TIMEOUT' : 'SERVICE_WORKER';
      setError(code, 'Die Aktualisierung konnte nicht an den Service Worker übermittelt werden.');
    });
    return true;
  }

  function handleDirtyUnload(event) {
    if (!state.dirtyGuard) return;
    event.preventDefault();
    event.returnValue = '';
  }

  function setDirtyGuard(enabled) {
    const next = Boolean(enabled);
    if (next === state.dirtyGuard) return true;
    if (next) window.addEventListener('beforeunload', handleDirtyUnload);
    else window.removeEventListener('beforeunload', handleDirtyUnload);
    state.dirtyGuard = next;
    return true;
  }

  function getDirtyGuard() {
    return state.dirtyGuard;
  }

  function reloadPage() {
    if (window.location && typeof window.location.reload === 'function') {
      window.location.reload();
    }
  }

  const bridge = {
    appVersion: APP_VERSION,
    builderVersion: BUILDER_VERSION,
    get lastError() { return state.lastError; },
    get offlineReady() { return state.offlineReady; },
    setDispatcher(eventIds, errorIds, dispatcher) {
      state.eventIds = eventIds || {};
      state.errorIds = errorIds || {};
      state.dispatcher = dispatcher;
      while (state.queue.length) {
        const [name, detail] = state.queue.shift();
        dispatch(name, detail);
      }
    },
    supported() {
      const unsupported = hasPwaSupport();
      if (unsupported === 'INSECURE_CONTEXT') {
        setError(unsupported, 'PWA-Funktionen benötigen einen sicheren Browser-Kontext.');
        return false;
      }
      if (unsupported) {
        setError(unsupported, 'Service Worker oder Cache Storage werden nicht unterstützt.');
        return false;
      }
      return true;
    },
    initialize,
    online() { return state.online; },
    installed: isInstalled,
    canInstall() { return Boolean(state.installPrompt); },
    install() {
      if (!state.installPrompt) {
        setError('INSTALL_UNAVAILABLE', 'Dieser Browser stellt keinen programmatischen Installationsdialog bereit; nutze die Browser-Installation.');
        return false;
      }
      const prompt = state.installPrompt;
      state.installPrompt = null;
      try {
        const choice = prompt.prompt();
        Promise.resolve(choice).then(() => prompt.userChoice).then(result => {
          if (result && result.outcome === 'accepted') dispatch('installAccepted', {});
          else dispatch('installDismissed', {});
        }).catch(() => {
          setError('UNKNOWN', 'Der Installationsdialog konnte nicht abgeschlossen werden.');
        });
        return true;
      } catch (error) {
        const code = failureCode(error);
        setError(code, code === 'USER_ACTIVATION_REQUIRED'
          ? 'Der Installationsdialog muss direkt aus einer Benutzeraktion gestartet werden.'
          : 'Der Installationsdialog konnte nicht geöffnet werden.');
        return false;
      }
    },
    offlineStatus() { return state.offlineReady; },
    displayMode: updateDisplayMode,
    checkForUpdate,
    hasUpdate() { return Boolean(state.registration && state.registration.waiting); },
    applyUpdate,
    setDirtyGuard,
    getDirtyGuard,
    reloadPage,
    version() { return APP_VERSION; },
    builderVersion() { return BUILDER_VERSION; },
    cacheVersion() { return state.cacheVersion; },
    errorCode() { return state.lastError.code; },
    errorText() { return state.lastError.message; }
  };

  Object.defineProperty(window, 'SpiderBasicPWABridge', {
    configurable: false,
    enumerable: false,
    writable: false,
    value: bridge
  });

  window.addEventListener('online', () => {
    state.online = true;
    dispatch('online', { data: 1 });
  });
  window.addEventListener('offline', () => {
    state.online = false;
    dispatch('offline', { data: 0 });
  });
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    if (state.installPrompt) return;
    state.installPrompt = event;
    dispatch('installAvailable', {});
  });
  window.addEventListener('appinstalled', () => {
    state.installPrompt = null;
    dispatch('installed', {});
  });
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!state.applyRequested) return;
      state.applyRequested = false;
      const version = state.applyVersion || APP_VERSION || 'updated';
      const key = 'spiderbasic-pwa-updated:' + location.pathname.replace(/[^a-z0-9]/gi, '_');
      try {
        sessionStorage.setItem(key, version);
      } catch (_) {
        // Reload still applies; the success event may not survive storage restrictions.
      }
      window.setTimeout(() => location.reload(), 0);
    });
  }

  window.addEventListener('load', () => {
    ensureRegistration().catch(() => console.error('PWA: service worker registration failed.'));
  }, { once: true });
  if (document.readyState === 'complete') ensureRegistration().catch(() => console.error('PWA: service worker registration failed.'));
})();
