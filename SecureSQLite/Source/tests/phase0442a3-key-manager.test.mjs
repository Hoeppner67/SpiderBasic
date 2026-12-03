import assert from 'node:assert/strict';
import test from 'node:test';
import { KeyManager, KeyManagerError } from '../src/phase0442a3/key-manager.mjs';
import { SecureRandomError, generateDataEncryptionKey } from '../src/phase0442a3/secure-random.mjs';
import { applyRawKeyToWasm } from '../src/phase0442a3/wasm-key-transfer.mjs';

async function withMockedCrypto(provider, action) {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'crypto');
  Object.defineProperty(globalThis, 'crypto', {
    configurable: true,
    enumerable: descriptor?.enumerable ?? true,
    writable: true,
    value: provider
  });
  try {
    return await action();
  } finally {
    if (descriptor) Object.defineProperty(globalThis, 'crypto', descriptor);
    else delete globalThis.crypto;
  }
}

function wasmProbe({
  pointer = 8,
  allocationError,
  callError,
  callResult = 0,
  freeError,
  growMemory = false
} = {}) {
  const memory = new WebAssembly.Memory({ initial: 1, maximum: 2 });
  let heap = new Uint8Array(memory.buffer);
  let receivedKey;
  const module = {
    get HEAPU8() {
      return heap;
    },
    _malloc() {
      if (allocationError) throw allocationError;
      return pointer;
    },
    _free() {
      if (freeError) throw freeError;
    },
    _phase0442a3_apply_raw_key(handle, keyPointer, length) {
      assert.equal(handle, 7);
      assert.equal(length, 32);
      receivedKey = heap.slice(keyPointer, keyPointer + length);
      if (growMemory) {
        memory.grow(1);
        heap = new Uint8Array(memory.buffer);
      }
      if (callError) throw callError;
      return callResult;
    }
  };
  return {
    module,
    memory,
    receivedKey: () => receivedKey
  };
}

test('DEK generation uses exactly 32 Web Crypto bytes and has no callback key API', async () => {
  let observedLength = 0;
  const manager = new KeyManager();
  const probe = wasmProbe();
  const reference = await withMockedCrypto({
    getRandomValues(bytes) {
      observedLength = bytes.byteLength;
      bytes.fill(0x5a);
      return bytes;
    }
  }, async () => {
    const handle = manager.create(Object.freeze({}));
    await manager.applyRawKey(handle, probe.module, 7);
    return handle;
  });

  assert.equal(observedLength, 32);
  assert.deepEqual([...probe.receivedKey()], Array(32).fill(0x5a));
  assert.equal(manager.withKey, undefined);
  await manager.release(reference, async () => {});
});

test('partial entropy failure clears the temporary buffer and registers no key', async () => {
  const identity = Object.freeze({});
  const manager = new KeyManager();
  let failedBuffer;
  await withMockedCrypto({
    getRandomValues(bytes) {
      failedBuffer = bytes;
      bytes.fill(0x91, 0, 7);
      throw new Error('injected source failure');
    }
  }, async () => {
    assert.throws(() => manager.create(identity), error =>
      error instanceof SecureRandomError && error.code === 'ERR_ENTROPY');
  });

  assert.deepEqual([...failedBuffer], Array(32).fill(0));
  assert.equal(manager.activeKeyCount, 0);
  const adopted = manager.adopt(identity, new Uint8Array(32).fill(3));
  await manager.release(adopted, async () => {});
});

test('missing or malformed Web Crypto fails without a fallback', async () => {
  await withMockedCrypto(undefined, async () => {
    assert.throws(() => generateDataEncryptionKey(),
      error => error instanceof SecureRandomError && error.code === 'ERR_ENTROPY');
    assert.throws(() => new KeyManager().create(Object.freeze({})),
      error => error instanceof SecureRandomError && error.code === 'ERR_ENTROPY');
  });
  await withMockedCrypto({}, async () => {
    assert.throws(() => generateDataEncryptionKey(),
      error => error instanceof SecureRandomError && error.code === 'ERR_ENTROPY');
  });
});

test('adopt makes an independent manager-owned copy of typed-array views', async () => {
  class HostileUint8Array extends Uint8Array {
    slice() {
      return this.subarray(0);
    }
  }

  const backing = new ArrayBuffer(64);
  const source = new HostileUint8Array(backing, 8, 32);
  source.set(Array.from({ length: 32 }, (_, index) => index));
  const manager = new KeyManager();
  const handle = manager.adopt(Object.freeze({}), source);
  source.fill(0xff);

  const probe = wasmProbe();
  await manager.applyRawKey(handle, probe.module, 7);
  assert.deepEqual([...probe.receivedKey()], Array.from({ length: 32 }, (_, index) => index));
  assert.notEqual(handle.identity, source);
  await manager.release(handle, async () => {});
});

test('adopt copies shared buffers and rejects detached or wrong-length views', async () => {
  class ForgedLengthUint8Array extends Uint8Array {
    get byteLength() {
      return 32;
    }
  }

  const manager = new KeyManager();
  if (typeof SharedArrayBuffer !== 'undefined') {
    const shared = new Uint8Array(new SharedArrayBuffer(32)).fill(0x37);
    const handle = manager.adopt(Object.freeze({}), shared);
    shared.fill(0xff);
    const probe = wasmProbe();
    await manager.applyRawKey(handle, probe.module, 7);
    assert.deepEqual([...probe.receivedKey()], Array(32).fill(0x37));
    await manager.release(handle, async () => {});
  }

  const detached = new Uint8Array(new ArrayBuffer(32));
  structuredClone(detached.buffer, { transfer: [detached.buffer] });
  assert.throws(() => manager.adopt(Object.freeze({}), detached),
    error => error.code === 'ERR_INVALID_KEY');
  assert.throws(() => manager.adopt(Object.freeze({}), new Uint8Array(31)),
    error => error.code === 'ERR_INVALID_KEY');
  assert.throws(() => manager.adopt(Object.freeze({}), new ForgedLengthUint8Array(0)),
    error => error.code === 'ERR_INVALID_KEY');
  assert.throws(() => applyRawKeyToWasm(wasmProbe().module, 7, new ForgedLengthUint8Array(0)),
    error => error.code === 'ERR_INVALID_KEY');
});

test('key transfer invalidates the source reference and preserves the key', async () => {
  const manager = new KeyManager();
  const source = manager.adopt(Object.freeze({}), new Uint8Array(32).fill(0x61));
  const target = manager.transfer(source, Object.freeze({}));
  const probe = wasmProbe();

  assert.equal(manager.activeKeyCount, 1);
  await assert.rejects(manager.applyRawKey(source, probe.module, 7),
    error => error.code === 'ERR_INVALID_KEY_HANDLE');
  await manager.applyRawKey(target, probe.module, 7);
  assert.deepEqual([...probe.receivedKey()], Array(32).fill(0x61));
  await manager.release(target, async () => {});
  assert.equal(manager.activeKeyCount, 0);
});

test('release waits for HKDF work and rejects its stale result', async () => {
  const originalCrypto = globalThis.crypto;
  let finishDerivation;
  let derivationStarted;
  const started = new Promise(resolve => { derivationStarted = resolve; });
  const manager = new KeyManager();
  const handle = manager.adopt(Object.freeze({}), new Uint8Array(32).fill(0x44));
  await withMockedCrypto({
    getRandomValues: originalCrypto.getRandomValues.bind(originalCrypto),
    subtle: {
      async importKey() {
        return {};
      },
      deriveKey() {
        derivationStarted();
        return new Promise(resolve => { finishDerivation = resolve; });
      }
    }
  }, async () => {
    const derivation = manager.derivePreparationKey(handle);
    await started;
    let closed = false;
    const releasing = manager.release(handle, async () => { closed = true; });
    assert.equal(manager.status(handle).state, 'releasing');
    finishDerivation({ preparation: true });
    await assert.rejects(derivation,
      error => error.code === 'ERR_STALE_KEY_OPERATION');
    assert.equal(await releasing, true);
    assert.equal(closed, true);
  });
  assert.equal(manager.status(handle).state, 'released');
});

test('failClosed during asynchronous close prevents key erasure and release success', async () => {
  const manager = new KeyManager();
  const handle = manager.adopt(Object.freeze({}), new Uint8Array(32).fill(0x28));
  let finishClose;
  let closeStarted;
  const started = new Promise(resolve => { closeStarted = resolve; });
  const releasing = manager.release(handle, () => {
    closeStarted();
    return new Promise(resolve => { finishClose = resolve; });
  });

  await started;
  manager.failClosed(handle, new Error('module failed during close'));
  finishClose();
  await assert.rejects(releasing, error => error.code === 'ERR_KEY_STATE');
  assert.equal(manager.status(handle).state, 'error');
  assert.equal(manager.activeKeyCount, 1);
});

test('failed close retains a key and a later successful release removes its registry entry', async () => {
  const manager = new KeyManager();
  const handle = manager.adopt(Object.freeze({}), new Uint8Array(32).fill(0x28));
  await assert.rejects(manager.release(handle, async () => { throw new Error('close failed'); }),
    error => error.code === 'ERR_DATABASE_CLOSE');
  assert.equal(manager.status(handle).state, 'error');
  await assert.rejects(manager.applyRawKey(handle, wasmProbe().module, 7),
    error => error.code === 'ERR_KEY_UNAVAILABLE');
  assert.equal(await manager.release(handle, async () => {}), true);
  assert.equal(manager.status(handle).state, 'released');
  assert.equal(manager.activeKeyCount, 0);
  assert.equal(await manager.release(handle, async () => {}), false);
});

test('multiple release calls share one close operation', async () => {
  const manager = new KeyManager();
  const handle = manager.adopt(Object.freeze({}), new Uint8Array(32).fill(0x14));
  let finishClose;
  let closeCalls = 0;
  let closeStarted;
  const started = new Promise(resolve => { closeStarted = resolve; });
  const first = manager.release(handle, () => {
    closeCalls++;
    closeStarted();
    return new Promise(resolve => { finishClose = resolve; });
  });
  await started;
  const second = manager.release(handle, async () => { closeCalls++; });
  finishClose();
  assert.deepEqual(await Promise.all([first, second]), [true, true]);
  assert.equal(closeCalls, 1);
  assert.equal(manager.activeKeyCount, 0);
});

test('raw-key transfer wipes the current WASM view after simulated memory growth', () => {
  const probe = wasmProbe({ growMemory: true });
  const originalHeap = probe.module.HEAPU8;
  applyRawKeyToWasm(probe.module, 7, new Uint8Array(32).fill(0x5a));
  assert.deepEqual([...probe.receivedKey()], Array(32).fill(0x5a));
  assert.equal(originalHeap.byteLength, 0);
  assert.deepEqual([...probe.module.HEAPU8.subarray(8, 40)], Array(32).fill(0));
});

test('invalid WASM pointers are rejected and mark the module unusable', () => {
  for (const pointer of [-1, 1.5, 0x100000000]) {
    let failed = false;
    const probe = wasmProbe({ pointer });
    assert.throws(() => applyRawKeyToWasm(
      probe.module, 7, new Uint8Array(32).fill(1), () => { failed = true; }
    ));
    assert.equal(failed, true);
  }
});

test('allocation, C-call and free exceptions are distinguished and reported', () => {
  let allocationFailure;
  const allocation = wasmProbe({ allocationError: new Error('malloc wrapper failed') });
  assert.throws(() => applyRawKeyToWasm(
    allocation.module, 7, new Uint8Array(32).fill(1), error => { allocationFailure = error; }
  ));
  assert.ok(allocationFailure instanceof Error);

  let callFailure;
  const call = wasmProbe({ callError: new Error('C wrapper failed') });
  assert.throws(() => applyRawKeyToWasm(
    call.module, 7, new Uint8Array(32).fill(1), error => { callFailure = error; }
  ), error => error.code === 'ERR_WASM_POISONED');
  assert.ok(callFailure instanceof Error);

  let freeFailure;
  const free = wasmProbe({ freeError: new Error('free wrapper failed') });
  assert.throws(() => applyRawKeyToWasm(
    free.module, 7, new Uint8Array(32).fill(1), error => { freeFailure = error; }
  ), error => error.code === 'ERR_WASM_POISONED');
  assert.ok(freeFailure instanceof Error);
  assert.deepEqual([...free.module.HEAPU8.subarray(8, 40)], Array(32).fill(0));
});
