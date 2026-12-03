const hooks = new WeakMap();

export function installIndexedDBStorageTestHook(engine, hook) {
  if (typeof hook !== 'function') {
    throw new TypeError('An IndexedDB storage test hook must be a function.');
  }
  hooks.set(engine, hook);
  return () => hooks.delete(engine);
}

export function getIndexedDBStorageTestFault(engine, stage, context) {
  return hooks.get(engine)?.(stage, context) ?? null;
}
