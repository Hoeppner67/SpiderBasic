function lockError(code, message) {
  const error = new Error(message);
  error.code = code;
  return error;
}

const lockStates = new WeakMap();

function lockName(namespace) {
  if (typeof namespace !== 'string' || namespace.length === 0 || namespace.length > 256) {
    throw lockError('ERR_STORAGE_LOCK_INPUT', 'A bounded storage namespace is required.');
  }
  return `SecurityLibrary:phase0452e:storage:${JSON.stringify(namespace)}`;
}

// Hold an exclusive same-origin Web Lock for the namespace until explicit release.
export async function acquireStorageLock(namespace) {
  const name = lockName(namespace);
  if (typeof globalThis.navigator?.locks?.request !== 'function') {
    throw lockError('ERR_STORAGE_LOCK_UNAVAILABLE', 'The Web Locks API is required.');
  }
  let releaseHold;
  let resolveAcquisition;
  let rejectAcquisition;
  const held = new Promise(resolve => { releaseHold = resolve; });
  const acquired = new Promise((resolve, reject) => {
    resolveAcquisition = resolve;
    rejectAcquisition = reject;
  });
  const request = navigator.locks.request(name, { mode: 'exclusive', ifAvailable: true }, async lock => {
    if (!lock) {
      rejectAcquisition(lockError('STORAGE_BUSY', 'The storage namespace is already in use.'));
      return;
    }
    resolveAcquisition();
    await held;
  });
  request.catch(rejectAcquisition);
  await acquired;
  const state = { name, releasing: false, released: false, active: 0, idle: [] };
  const handle = Object.freeze({
    async release() {
      if (state.releasing || state.released) return false;
      state.releasing = true;
      if (state.active > 0) await new Promise(resolve => state.idle.push(resolve));
      releaseHold();
      await request;
      state.released = true;
      return true;
    }
  });
  lockStates.set(handle, state);
  return handle;
}

// Serialize namespace mutations under Web Locks and validate any retained session lock handle.
export async function withStorageMutationLock(namespace, handle, operation) {
  const name = lockName(namespace);
  if (typeof globalThis.navigator?.locks?.request !== 'function') {
    throw lockError('ERR_STORAGE_LOCK_UNAVAILABLE', 'The Web Locks API is required.');
  }
  if (typeof operation !== 'function') {
    throw lockError('ERR_STORAGE_LOCK_INPUT', 'A storage operation is required.');
  }
  let state;
  if (handle !== null) {
    state = lockStates.get(handle);
    if (!state || state.name !== name || state.releasing || state.released) {
      throw lockError('ERR_STORAGE_LOCK_INPUT', 'An active lock for this storage namespace is required.');
    }
    state.active++;
  }
  try {
    return await navigator.locks.request(`${name}:mutations`, { mode: 'exclusive' }, async () => {
      const temporary = handle === null ? await acquireStorageLock(namespace) : null;
      try {
        return await operation();
      } finally {
        if (temporary) await temporary.release();
      }
    });
  } finally {
    if (state) {
      state.active--;
      if (state.active === 0) for (const resolve of state.idle.splice(0)) resolve();
    }
  }
}
