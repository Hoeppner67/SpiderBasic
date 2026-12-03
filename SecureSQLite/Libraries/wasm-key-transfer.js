const KEY_LENGTH = 32;
const WASM32_ADDRESS_MAX = 0xffffffff;
const WASM32_ADDRESS_LIMIT = WASM32_ADDRESS_MAX + 1;
const typedArrayPrototype = Object.getPrototypeOf(Uint8Array.prototype);
const typedArrayByteLength = Object.getOwnPropertyDescriptor(typedArrayPrototype, 'byteLength').get;
const typedArraySet = typedArrayPrototype.set;
const typedArrayFill = typedArrayPrototype.fill;

function failure(code, message, cause) {
  const error = new Error(message, cause === undefined ? undefined : { cause });
  error.code = code;
  return error;
}

export function applyRawKeyToWasm(module, handle, key, onModuleFailure = () => {}) {
  let keyLength;
  try {
    if (!(key instanceof Uint8Array)) throw new TypeError('Key input is not a Uint8Array.');
    keyLength = Reflect.apply(typedArrayByteLength, key, []);
  } catch (cause) {
    throw failure('ERR_INVALID_KEY', 'The internal raw key must contain exactly 32 bytes.', cause);
  }
  if (keyLength !== KEY_LENGTH) {
    throw failure('ERR_INVALID_KEY', 'The internal raw key must contain exactly 32 bytes.');
  }
  if (!Number.isInteger(handle) || handle <= 0 ||
      typeof module?._malloc !== 'function' ||
      typeof module?._free !== 'function' ||
      typeof module?._phase0442a5_apply_raw_key !== 'function' ||
      typeof onModuleFailure !== 'function') {
    throw failure('ERR_INVALID_WASM_ARGUMENT', 'The managed database handle or WASM exports are invalid.');
  }

  let pointer = 0;
  let modulePoisoned = false;
  const poisonedError = (cause, message) => {
    modulePoisoned = true;
    try {
      onModuleFailure(cause);
    } catch (callbackError) {
      const error = new AggregateError([cause, callbackError], message);
      error.code = 'ERR_WASM_POISONED';
      return error;
    }
    return failure('ERR_WASM_POISONED', message, cause);
  };
  const validRange = (heap, address) =>
    Number.isSafeInteger(address) &&
    address > 0 &&
    address <= WASM32_ADDRESS_MAX &&
    address + KEY_LENGTH <= WASM32_ADDRESS_LIMIT &&
    address + KEY_LENGTH <= heap.byteLength;

  try {
    try {
      pointer = module._malloc(KEY_LENGTH);
    } catch (cause) {
      throw poisonedError(cause, 'WASM allocation threw; the module state is no longer trusted.');
    }
    if (!pointer) throw failure('ERR_WASM_ALLOC', 'Unable to reserve the temporary raw-key buffer.');

    let heap;
    try {
      heap = module.HEAPU8;
    } catch (cause) {
      throw poisonedError(cause, 'WASM heap access threw after allocation.');
    }
    if (!(heap instanceof Uint8Array) || !validRange(heap, pointer)) {
      throw poisonedError(
        failure('ERR_WASM_BOUNDS', 'The temporary raw-key buffer is outside WASM bounds.'),
        'WASM returned an invalid raw-key memory range.'
      );
    }
    try {
      Reflect.apply(typedArraySet, heap, [key, pointer]);
    } catch (cause) {
      throw poisonedError(cause, 'Copying the raw key into WASM memory failed.');
    }

    try {
      heap = module.HEAPU8;
    } catch (cause) {
      throw poisonedError(cause, 'WASM heap access threw after the raw-key copy.');
    }
    if (!(heap instanceof Uint8Array) || !validRange(heap, pointer)) {
      throw poisonedError(
        failure('ERR_WASM_BOUNDS', 'The full 32-byte key was not copied into WASM memory.'),
        'WASM key-buffer bounds became invalid before the C call.'
      );
    }

    let result;
    try {
      result = module._phase0442a5_apply_raw_key(handle, pointer, KEY_LENGTH);
    } catch (cause) {
      throw poisonedError(cause, 'The raw-key WASM call threw; further WASM cleanup is unsafe.');
    }
    if (result !== 0) {
      throw failure('ERR_RAW_KEY', `SQLCipher raw-key setup failed with result ${result}.`);
    }
  } finally {
    if (pointer && !modulePoisoned) {
      try {
        const latestHeap = module.HEAPU8;
        if (!(latestHeap instanceof Uint8Array) || !validRange(latestHeap, pointer)) {
          throw poisonedError(
            failure('ERR_WASM_BOUNDS', 'WASM key-buffer bounds became invalid before cleanup.'),
            'WASM key-buffer bounds became invalid before cleanup.'
          );
        }
        Reflect.apply(typedArrayFill, latestHeap, [0, pointer, pointer + KEY_LENGTH]);
        try {
          module._free(pointer);
        } catch (cause) {
          throw poisonedError(cause, 'WASM free threw after raw-key cleanup.');
        }
      } catch (cause) {
        if (!modulePoisoned) {
          const error = poisonedError(cause, 'WASM key-buffer cleanup failed.');
          throw error;
        }
        throw cause.code === 'ERR_WASM_POISONED'
          ? cause
          : failure('ERR_WASM_POISONED', 'WASM key-buffer cleanup failed.', cause);
      }
    }
  }
}
