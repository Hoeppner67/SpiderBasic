(function () {
  'use strict';
  if (Object.prototype.hasOwnProperty.call(globalThis, 'SecureSQLiteBridge')) return;
  const base = document.currentScript.src;
  const stringResults = new Set([
    'error', 'errorName', 'jobError', 'jobErrorName', 'jobInfo', 'columnName', 'getString'
  ]);
  const methods = [
    'startCreate', 'startOpen', 'startInspect', 'jobStatus', 'jobError', 'jobErrorName', 'jobSession', 'jobInfo', 'finishJob',
    'bind', 'startUpdate', 'startQuery', 'rowCount', 'columnCount', 'columnName', 'cellKind', 'getString',
    'getNumber', 'getBlob', 'startCommit', 'startResolveCommit', 'startLock', 'startRelease',
    'startChangePassword', 'startExportBackup', 'takeBuffer', 'startValidateBackup', 'startImportBackup',
    'startGetState'
  ];
  let core = null;
  let loadStatus = 0;
  let loadError = '';
  let loadErrorName = '';

  // Preserve the public SpiderBasic return type while reporting an unavailable runtime.
  function unavailable(name) {
    return stringResults.has(name) ? '' : 0;
  }

  const bridge = {
    // Load the runtime once and expose its initialization result separately from job state.
    startInitialize() {
      if (loadStatus !== 0) {
        loadError = 'Initialization was already started.';
        loadErrorName = 'ERR_INITIALIZATION';
        return 0;
      }
      loadError = '';
      loadErrorName = '';
      loadStatus = 1;
      import(new URL('secure-sqlite-runtime.js', base).href).then(runtime => {
        core = runtime.createRuntime();
        core.startInitialize();
        loadStatus = 2;
      }).catch(exception => {
        loadError = `SecureSQLite could not be loaded: ${exception.message}`;
        loadErrorName = 'ERR_INITIALIZATION';
        loadStatus = 3;
      });
      return 1;
    },
    // Report runtime readiness without exposing internal runtime objects.
    initializeStatus() { return loadStatus === 2 ? core.initializeStatus() : loadStatus; },
    // Return the public boolean readiness value.
    isReady() { return loadStatus === 2 ? core.isReady() : 0; },
    // Preserve the most recent immediate initialization/runtime error.
    error() { return core ? core.error() || loadError : loadError; },
    // Preserve the machine-readable name of the most recent immediate error.
    errorName() { return core ? core.errorName() || loadErrorName : loadErrorName; },
    // Return the stable initialization error category.
    errorCode() { return core ? core.errorCode() : (loadStatus === 3 ? 2 : 1); }
  };
  // Forward declared API methods only after initialization; otherwise return a failure-shaped value.
  for (const name of methods) {
    bridge[name] = (...args) => {
      if (!core) {
        loadError = 'SecureSQLite is not initialized.';
        loadErrorName = 'ERR_NOT_INITIALIZED';
        return unavailable(name);
      }
      return core[name](...args);
    };
  }
  // Test builds may expose additional inspection methods.
  Object.defineProperty(globalThis, 'SecureSQLiteBridge', { value: Object.freeze(bridge) });
}());
