const engines = new WeakMap();
const bootstrapHooks = new Map();
const backupImportHooks = new Map();

export function registerPersistentSessionTestEngine(session, engine) {
  engines.set(session, engine);
}

export function getPersistentSessionTestEngine(session) {
  const engine = engines.get(session);
  if (!engine) throw new TypeError('Persistent session is not registered.');
  return engine;
}

export function installBootstrapTestHook(namespace, hook) {
  if (typeof hook !== 'function') throw new TypeError('A bootstrap test hook must be a function.');
  bootstrapHooks.set(namespace, hook);
  return () => bootstrapHooks.delete(namespace);
}

export function getBootstrapTestHook(namespace) {
  return bootstrapHooks.get(namespace);
}

export function installBackupImportTestHook(namespace, hook) {
  if (typeof hook !== 'function') throw new TypeError('A backup import test hook must be a function.');
  backupImportHooks.set(namespace, hook);
  return () => {
    if (backupImportHooks.get(namespace) === hook) backupImportHooks.delete(namespace);
  };
}

export function applyBackupImportTestHook(namespace, engine) {
  backupImportHooks.get(namespace)?.(engine);
}
