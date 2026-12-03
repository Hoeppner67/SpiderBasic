(function () {
  'use strict';
  const base = document.currentScript.src;
  let adapter;
  let status = 0;
  let error = '';
  let errorCode = 0;
  globalThis.SQLCipherPhase042 = Object.freeze({
    startInitialize() {
      if (status !== 0) { error = 'Initialisierung wurde bereits gestartet.'; errorCode = 2; return 0; }
      error = '';
      errorCode = 0;
      status = 1;
      import(new URL('sqlcipher-adapter.mjs', base).href).then(module => {
        adapter = module.createAdapter();
        if (!adapter.startInitialize()) {
          error = adapter.error();
          errorCode = 2;
          status = 3;
        } else {
          status = 2;
        }
      }).catch(exception => {
        error = `Adapter konnte nicht geladen werden: ${exception.message}`;
        errorCode = 2;
        status = 3;
      });
      return 1;
    },
    initializeStatus() { return status === 2 ? adapter.initializeStatus() : status; },
    isReady() { return status === 2 && adapter.isReady() ? 1 : 0; },
    error() { return error || (status === 2 ? adapter.error() : ''); },
    errorCode() { return errorCode || (status === 2 ? adapter.errorCode() : 0); },
    call(method, ...args) {
      if (status !== 2 || !adapter.isReady()) {
        error = status === 2 && adapter.initializeStatus() === 3 ? adapter.error() : 'SQLCipher ist nicht initialisiert.';
        errorCode = status === 3 || (status === 2 && adapter.initializeStatus() === 3) ? 2 : 1;
        if (method === 'getString' || method === 'columnName') return '';
        return method === 'columnIndex' ? -1 : 0;
      }
      error = '';
      errorCode = 0;
      return adapter[method](...args);
    }
  });
}());
