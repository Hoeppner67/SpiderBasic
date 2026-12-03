import { generateDataEncryptionKey } from '../phase0442a3/secure-random.mjs';
import { applyRawKeyToWasm } from './wasm-key-transfer.mjs';
import { copySnapshotBytes, SNAPSHOT_FORMAT } from '../phase0442a4/snapshot-format.mjs';

const KEY_LENGTH = 32;
const HKDF_SALT = new Uint8Array(32);
const HKDF_CONTEXT = new TextEncoder().encode('SecurityLibrary/Phase0442a3/derive-preparation/v1');
const typedArrayPrototype = Object.getPrototypeOf(Uint8Array.prototype);
const typedArrayByteLength = Object.getOwnPropertyDescriptor(typedArrayPrototype, 'byteLength').get;
const typedArraySet = typedArrayPrototype.set;
const SNAPSHOT_HKDF_SALT = new Uint8Array(32);
const SNAPSHOT_HKDF_INFO = new TextEncoder().encode(
  'SecurityLibrary/v1/snapshot-authentication/hmac-sha256'
);
const STORAGE_COMMIT_HKDF_INFO = new TextEncoder().encode(
  'SecurityLibrary/v1/storage-commit-authentication/hmac-sha256'
);
const BACKUP_PACKAGE_HKDF_INFO = new TextEncoder().encode(
  'SecurityLibrary/v1/backup-package-authentication/hmac-sha256'
);
const MAX_BACKUP_PACKAGE_BYTES = 75498124;
const SNAPSHOT_AUTHENTICATED_DATA_MINIMUM =
  SNAPSHOT_FORMAT.headerLength + SNAPSHOT_FORMAT.minimumDatabaseLength;
const SNAPSHOT_AUTHENTICATED_DATA_MAXIMUM =
  SNAPSHOT_FORMAT.headerLength + SNAPSHOT_FORMAT.maximumDatabaseLength;

function now() {
  return globalThis.performance?.now?.() ?? Date.now();
}

function webCryptoSubtle() {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle || typeof subtle.importKey !== 'function' ||
      typeof subtle.deriveKey !== 'function' ||
      typeof subtle.sign !== 'function' ||
      typeof subtle.verify !== 'function') {
    throw new KeyManagerError('ERR_CRYPTO_UNAVAILABLE', 'Web Crypto HKDF and HMAC support is unavailable.');
  }
  return subtle;
}

// Derive purpose-separated, non-extractable HMAC keys and reject stale key generations.
async function deriveSnapshotHmacKey(subtle, key, assertCurrent, info = SNAPSHOT_HKDF_INFO) {
  const started = now();
  try {
    const inputKey = await subtle.importKey('raw', key, 'HKDF', false, ['deriveKey']);
    assertCurrent();
    const hmacKey = await subtle.deriveKey(
      {
        name: 'HKDF',
        hash: 'SHA-256',
        salt: new Uint8Array(SNAPSHOT_HKDF_SALT),
        info: new Uint8Array(info)
      },
      inputKey,
      { name: 'HMAC', hash: 'SHA-256', length: 256 },
      false,
      ['sign', 'verify']
    );
    assertCurrent();
    return { hmacKey, keyDerivationMs: now() - started };
  } catch (cause) {
    if (cause instanceof KeyManagerError) throw cause;
    throw new KeyManagerError(
      'ERR_SNAPSHOT_KEY_DERIVATION',
      'The snapshot authentication key could not be derived.',
      cause
    );
  }
}

export class KeyManagerError extends Error {
  constructor(code, message, cause) {
    super(message, cause === undefined ? undefined : { cause });
    this.name = 'KeyManagerError';
    this.code = code;
  }
}

function assertIdentity(identity) {
  if ((typeof identity !== 'object' && typeof identity !== 'function') || identity === null) {
    throw new KeyManagerError('ERR_INVALID_IDENTITY', 'Database identity must be an internal object.');
  }
}

export class KeyManager {
  #records = new Map();
  #releasedReferences = new WeakSet();
  #nextGeneration = 1;
  #historicalScopes = new WeakMap();

  get activeKeyCount() {
    return this.#records.size;
  }

  // Generate and register one owned DEK, wiping it if registration fails.
  create(identity) {
    assertIdentity(identity);
    if (this.#records.has(identity)) {
      throw new KeyManagerError('ERR_KEY_EXISTS', 'A key is already associated with this database identity.');
    }

    const key = generateDataEncryptionKey();
    try {
      return this.#register(identity, key);
    } catch (error) {
      key.fill(0);
      throw error;
    }
  }

  // Copy caller key bytes into manager ownership; never retain the caller's mutable buffer.
  adopt(identity, sourceKey) {
    assertIdentity(identity);
    if (this.#records.has(identity)) {
      throw new KeyManagerError('ERR_KEY_EXISTS', 'A key is already associated with this database identity.');
    }
    let sourceLength;
    try {
      if (!(sourceKey instanceof Uint8Array)) throw new TypeError('Key input is not a Uint8Array.');
      sourceLength = Reflect.apply(typedArrayByteLength, sourceKey, []);
    } catch (cause) {
      throw new KeyManagerError('ERR_INVALID_KEY', 'A data-encryption key must contain exactly 32 bytes.', cause);
    }
    if (sourceLength !== KEY_LENGTH) {
      throw new KeyManagerError('ERR_INVALID_KEY', 'A data-encryption key must contain exactly 32 bytes.');
    }

    const key = new Uint8Array(KEY_LENGTH);
    try {
      Reflect.apply(typedArraySet, key, [sourceKey]);
      return this.#register(identity, key);
    } catch (error) {
      key.fill(0);
      if (error instanceof KeyManagerError) throw error;
      throw new KeyManagerError('ERR_INVALID_KEY', 'The data-encryption key could not be copied safely.', error);
    }
  }

  transfer(reference, nextIdentity) {
    assertIdentity(nextIdentity);
    const record = this.#record(reference);
    if (record.identity === nextIdentity || this.#records.has(nextIdentity) ||
        record.state !== 'available' || record.activeOperations !== 0 ||
        record.releasePromise || record.poisoned || record.historicalScoped ||
        record.regularOwnership !== true) {
      throw new KeyManagerError('ERR_KEY_TRANSFER', 'The key cannot be transferred from its current state.');
    }
    if (!Number.isSafeInteger(this.#nextGeneration)) {
      throw new KeyManagerError('ERR_GENERATION_EXHAUSTED', 'Key generations are exhausted.');
    }

    this.#records.delete(record.identity);
    record.identity = nextIdentity;
    record.generation = this.#nextGeneration++;
    record.operationGeneration++;
    this.#records.set(nextIdentity, record);
    return Object.freeze({ identity: nextIdentity, generation: record.generation });
  }

  duplicateForHistoricalRestore(reference, nextIdentity, jobIdentity, sourceOperationGeneration) {
    assertIdentity(nextIdentity);
    if ((typeof jobIdentity !== 'object' && typeof jobIdentity !== 'function') ||
        jobIdentity === null) {
      throw new KeyManagerError('ERR_HISTORICAL_SCOPE', 'HistoricalRestore requires an internal job identity.');
    }
    if (this.#historicalScopes.has(jobIdentity)) {
      throw new KeyManagerError('ERR_HISTORICAL_SCOPE', 'HistoricalRestore job already owns a temporary key scope.');
    }
    const record = this.#record(reference);
    if (record.identity === nextIdentity || this.#records.has(nextIdentity) ||
        record.state !== 'available' || record.activeOperations !== 0 ||
        record.releasePromise || record.poisoned ||
        record.operationGeneration !== sourceOperationGeneration ||
        record.historicalScoped) {
      throw new KeyManagerError('ERR_KEY_DUPLICATION', 'The key cannot be duplicated from its current state.');
    }
    const keyCopy = new Uint8Array(KEY_LENGTH);
    try {
      Reflect.apply(typedArraySet, keyCopy, [record.key]);
      const result = this.#register(nextIdentity, keyCopy);
      const temporaryRecord = this.#records.get(nextIdentity);
      temporaryRecord.historicalScoped = true;
      temporaryRecord.historicalJob = jobIdentity;
      temporaryRecord.regularOwnership = false;
      this.#historicalScopes.set(jobIdentity, {
        sourceReference: reference,
        temporaryReference: result,
        sourceGeneration: record.generation,
        sourceOperationGeneration,
        released: false
      });
      return result;
    } catch (error) {
      keyCopy.fill(0);
      if (error instanceof KeyManagerError) throw error;
      throw new KeyManagerError('ERR_KEY_DUPLICATION', 'The key could not be copied safely.', error);
    }
  }

  async applyRawKey(reference, module, handle, onModuleFailure) {
    return this.#withKey(reference, key =>
      applyRawKeyToWasm(module, handle, key, onModuleFailure));
  }

  // Serialize key use against release/poisoning and revalidate the generation after awaits.
  async #withKey(reference, operation) {
    if (typeof operation !== 'function') {
      throw new KeyManagerError('ERR_INVALID_OPERATION', 'A key operation is required.');
    }
    const record = this.#record(reference);
    if (record.state !== 'available' && record.state !== 'in-use') {
      throw new KeyManagerError('ERR_KEY_UNAVAILABLE', 'The key is not available for use.');
    }

    const operationGeneration = record.operationGeneration;
    record.activeOperations++;
    record.state = 'in-use';
    let result;
    try {
      const assertCurrent = () => {
        if (record.operationGeneration !== operationGeneration ||
            record.state !== 'in-use' || record.poisoned) {
          throw new KeyManagerError('ERR_STALE_KEY_OPERATION', 'The key operation became stale before completion.');
        }
      };
      result = await operation(record.key, assertCurrent);
    } finally {
      record.activeOperations--;
      if (record.activeOperations === 0) {
        if (record.state === 'in-use') record.state = 'available';
        for (const resolve of record.idleWaiters.splice(0)) resolve();
      }
    }

    if (record.operationGeneration !== operationGeneration ||
        (record.state !== 'available' && record.state !== 'in-use')) {
      throw new KeyManagerError('ERR_STALE_KEY_OPERATION', 'The key operation completed after its generation became stale.');
    }
    return result;
  }

  #register(identity, key) {
    if (!(key instanceof Uint8Array) || key.byteLength !== KEY_LENGTH) {
      throw new KeyManagerError('ERR_INVALID_KEY', 'A data-encryption key must contain exactly 32 bytes.');
    }
    if (!Number.isSafeInteger(this.#nextGeneration)) {
      throw new KeyManagerError('ERR_GENERATION_EXHAUSTED', 'Key generations are exhausted.');
    }

    const record = {
      identity,
      key,
      generation: this.#nextGeneration++,
      operationGeneration: 1,
      state: 'available',
      activeOperations: 0,
      historicalScoped: false,
      historicalJob: null,
      regularOwnership: true,
      idleWaiters: [],
      releasePromise: null,
      poisoned: false
    };
    this.#records.set(identity, record);
    return Object.freeze({ identity, generation: record.generation });
  }

  #record(reference) {
    if (reference && this.#releasedReferences.has(reference)) {
      throw new KeyManagerError('ERR_KEY_UNAVAILABLE', 'The key has already been released.');
    }
    const record = reference && this.#records.get(reference.identity);
    if (!record || record.generation !== reference.generation) {
      throw new KeyManagerError('ERR_INVALID_KEY_HANDLE', 'The key handle is invalid or stale.');
    }
    return record;
  }

  async derivePreparationKey(reference) {
    return this.#withKey(reference, async key => {
      const subtle = globalThis.crypto?.subtle;
      if (!subtle || typeof subtle.importKey !== 'function' || typeof subtle.deriveKey !== 'function') {
        throw new KeyManagerError('ERR_CRYPTO_UNAVAILABLE', 'Web Crypto HKDF support is unavailable.');
      }
      const inputKey = await subtle.importKey('raw', key, 'HKDF', false, ['deriveKey']);
      return subtle.deriveKey(
        { name: 'HKDF', hash: 'SHA-256', salt: HKDF_SALT, info: HKDF_CONTEXT },
        inputKey,
        { name: 'HMAC', hash: 'SHA-256', length: 256 },
        false,
        ['sign', 'verify']
      );
    });
  }

  // Authenticate canonical snapshot bytes and wipe the private input copy on every exit.
  async authenticateSnapshot(reference, authenticatedBytes) {
    let data;
    try {
      data = copySnapshotBytes(
        authenticatedBytes,
        SNAPSHOT_AUTHENTICATED_DATA_MAXIMUM,
        SNAPSHOT_AUTHENTICATED_DATA_MINIMUM
      );
    } catch (cause) {
      throw new KeyManagerError(
        cause?.code || 'ERR_SNAPSHOT_FORMAT',
        'Canonical snapshot authentication bytes are invalid.',
        cause
      );
    }

    let generatedTag;
    try {
      return await this.#withKey(reference, async (key, assertCurrent) => {
        const subtle = webCryptoSubtle();
        const derived = await deriveSnapshotHmacKey(subtle, key, assertCurrent);
        const hmacStarted = now();
        try {
          generatedTag = new Uint8Array(await subtle.sign('HMAC', derived.hmacKey, data));
        } catch (cause) {
          throw new KeyManagerError(
            'ERR_SNAPSHOT_HMAC',
            'Snapshot authentication could not be generated.',
            cause
          );
        }
        assertCurrent();
        if (generatedTag.byteLength !== SNAPSHOT_FORMAT.authenticationTagLength) {
          throw new KeyManagerError('ERR_SNAPSHOT_HMAC', 'Web Crypto returned an invalid authentication-tag length.');
        }
        return {
          tag: generatedTag,
          timings: Object.freeze({
            keyDerivationMs: derived.keyDerivationMs,
            hmacMs: now() - hmacStarted
          })
        };
      });
    } catch (error) {
      generatedTag?.fill(0);
      throw error;
    } finally {
      data.fill(0);
    }
  }

  // Verify a snapshot tag using owned copies that are cleared even when Web Crypto fails.
  async verifySnapshot(reference, authenticatedBytes, authenticationTag) {
    let data;
    let tag;
    try {
      data = copySnapshotBytes(
        authenticatedBytes,
        SNAPSHOT_AUTHENTICATED_DATA_MAXIMUM,
        SNAPSHOT_AUTHENTICATED_DATA_MINIMUM
      );
      tag = copySnapshotBytes(
        authenticationTag,
        SNAPSHOT_FORMAT.authenticationTagLength,
        SNAPSHOT_FORMAT.authenticationTagLength
      );
    } catch (cause) {
      data?.fill(0);
      tag?.fill(0);
      throw new KeyManagerError(
        cause?.code || 'ERR_SNAPSHOT_FORMAT',
        'Snapshot authentication inputs are invalid.',
        cause
      );
    }

    try {
      return await this.#withKey(reference, async (key, assertCurrent) => {
        const subtle = webCryptoSubtle();
        const derived = await deriveSnapshotHmacKey(subtle, key, assertCurrent);
        const hmacStarted = now();
        let valid;
        try {
          valid = await subtle.verify('HMAC', derived.hmacKey, tag, data);
        } catch (cause) {
          throw new KeyManagerError(
            'ERR_SNAPSHOT_HMAC',
            'Snapshot authentication could not be verified.',
            cause
          );
        }
        assertCurrent();
        return {
          valid,
          timings: Object.freeze({
            keyDerivationMs: derived.keyDerivationMs,
            hmacMs: now() - hmacStarted
          })
        };
      });
    } finally {
      data.fill(0);
      tag.fill(0);
    }
  }

  // Sign commit metadata with a key derived specifically for storage-commit authentication.
  async authenticateStorageCommit(reference, authenticatedBytes) {
    const data = copySnapshotBytes(authenticatedBytes, 1024, 1);
    let tag;
    try {
      return await this.#withKey(reference, async (key, assertCurrent) => {
        const subtle = webCryptoSubtle();
        const derived = await deriveSnapshotHmacKey(subtle, key, assertCurrent, STORAGE_COMMIT_HKDF_INFO);
        tag = new Uint8Array(await subtle.sign('HMAC', derived.hmacKey, data));
        assertCurrent();
        return tag;
      });
    } catch (error) {
      tag?.fill(0);
      throw error;
    } finally {
      data.fill(0);
    }
  }

  // Sign the complete backup package with its distinct derived authentication key.
  async authenticateBackupPackage(reference, authenticatedBytes) {
    const data = copySnapshotBytes(authenticatedBytes, MAX_BACKUP_PACKAGE_BYTES, 1);
    let tag;
    try {
      return await this.#withKey(reference, async (key, assertCurrent) => {
        const subtle = webCryptoSubtle();
        const derived = await deriveSnapshotHmacKey(subtle, key, assertCurrent, BACKUP_PACKAGE_HKDF_INFO);
        tag = new Uint8Array(await subtle.sign('HMAC', derived.hmacKey, data));
        assertCurrent();
        if (tag.byteLength !== 32) {
          throw new KeyManagerError('ERR_BACKUP_AUTH', 'Web Crypto returned an invalid backup authentication tag.');
        }
        return tag;
      });
    } catch (error) {
      tag?.fill(0);
      throw error;
    } finally {
      data.fill(0);
    }
  }

  // Verify backup authentication without exposing or retaining mutable input bytes.
  async verifyBackupPackage(reference, authenticatedBytes, authenticationTag) {
    const data = copySnapshotBytes(authenticatedBytes, MAX_BACKUP_PACKAGE_BYTES, 1);
    let tag;
    try {
      tag = copySnapshotBytes(authenticationTag, 32, 32);
      return await this.#withKey(reference, async (key, assertCurrent) => {
        const subtle = webCryptoSubtle();
        const derived = await deriveSnapshotHmacKey(subtle, key, assertCurrent, BACKUP_PACKAGE_HKDF_INFO);
        const valid = await subtle.verify('HMAC', derived.hmacKey, tag, data);
        assertCurrent();
        return valid;
      });
    } finally {
      data.fill(0);
      tag?.fill(0);
    }
  }

  // Encrypt the active DEK under a non-extractable AES-GCM key and clear copied nonce/AAD.
  async encryptKeyEnvelope(reference, wrappingKey, iv, additionalData) {
    let nonce;
    let aad;
    try {
      nonce = copySnapshotBytes(iv, 12, 12);
      aad = copySnapshotBytes(additionalData, 76, 76);
    } catch (cause) {
      nonce?.fill(0);
      aad?.fill(0);
      throw new KeyManagerError('ERR_KEY_ENVELOPE_WRAP', 'Key-envelope encryption parameters are invalid.', cause);
    }
    if (!wrappingKey || wrappingKey.type !== 'secret' ||
        wrappingKey.algorithm?.name !== 'AES-GCM' || wrappingKey.algorithm.length !== 256 ||
        wrappingKey.extractable !== false || !wrappingKey.usages?.includes('encrypt')) {
      nonce.fill(0);
      aad.fill(0);
      throw new KeyManagerError('ERR_KEY_ENVELOPE_WRAP', 'A non-extractable AES-256-GCM wrapping key is required.');
    }
    let ciphertext;
    try {
      return await this.#withKey(reference, async (key, assertCurrent) => {
        const subtle = globalThis.crypto?.subtle;
        if (!subtle || typeof subtle.encrypt !== 'function') {
          throw new KeyManagerError('ERR_CRYPTO_UNAVAILABLE', 'Web Crypto AES-GCM encryption is unavailable.');
        }
        try {
          ciphertext = new Uint8Array(await subtle.encrypt(
            { name: 'AES-GCM', iv: nonce, additionalData: aad, tagLength: 128 },
            wrappingKey,
            key
          ));
          assertCurrent();
          if (ciphertext.byteLength !== KEY_LENGTH + 16) {
            throw new KeyManagerError('ERR_KEY_ENVELOPE_WRAP', 'Web Crypto returned an invalid envelope length.');
          }
          const result = ciphertext;
          ciphertext = null;
          return result;
        } catch (cause) {
          if (cause instanceof KeyManagerError) throw cause;
          throw new KeyManagerError('ERR_KEY_ENVELOPE_WRAP', 'The active data-encryption key could not be wrapped.', cause);
        }
      });
    } catch (error) {
      ciphertext?.fill(0);
      throw error;
    } finally {
      nonce.fill(0);
      aad.fill(0);
    }
  }

  // Verify the exact authenticated commit record before storage state can be trusted.
  async verifyStorageCommit(reference, authenticatedBytes, authenticationTag) {
    const data = copySnapshotBytes(authenticatedBytes, 1024, 1);
    let tag;
    try {
      tag = copySnapshotBytes(authenticationTag, 32, 32);
      return await this.#withKey(reference, async (key, assertCurrent) => {
        const subtle = webCryptoSubtle();
        const derived = await deriveSnapshotHmacKey(subtle, key, assertCurrent, STORAGE_COMMIT_HKDF_INFO);
        const valid = await subtle.verify('HMAC', derived.hmacKey, tag, data);
        assertCurrent();
        return valid;
      });
    } finally {
      data.fill(0);
      tag?.fill(0);
    }
  }

  status(reference) {
    if (reference && this.#releasedReferences.has(reference)) {
      return Object.freeze({
        generation: reference.generation,
        state: 'released',
        activeOperations: 0,
        poisoned: false
      });
    }
    const record = this.#record(reference);
    return Object.freeze({
      generation: record.generation,
      state: record.state,
      activeOperations: record.activeOperations,
      poisoned: record.poisoned,
      operationGeneration: record.operationGeneration,
      historicalScoped: record.historicalScoped === true,
      regularOwnership: record.regularOwnership === true
    });
  }

  // Invalidate all outstanding operations before a failed key can be used again.
  failClosed(reference, cause) {
    if (reference && this.#releasedReferences.has(reference)) return false;
    const record = this.#record(reference);
    record.operationGeneration++;
    record.state = 'error';
    record.poisoned = true;
    record.failure = cause;
    if (record.activeOperations === 0) {
      for (const resolve of record.idleWaiters.splice(0)) resolve();
    }
    return true;
  }

  // Wait for in-flight key use to settle, then zero every poisoned DEK.
  async wipeFailedKeys() {
    for (const record of this.#records.values()) {
      if (record.state !== 'error') continue;
      if (record.activeOperations > 0) {
        await new Promise(resolve => record.idleWaiters.push(resolve));
      }
      if (record.state === 'error' && record.key) {
        record.key.fill(0);
        record.key = null;
      }
    }
  }

  // Close the database before zeroing and removing the owned key; failed closure retains a poisoned key.
  async release(reference, closeDatabase) {
    if (reference && this.#releasedReferences.has(reference)) return false;
    const record = this.#record(reference);
    if (record.releasePromise) return record.releasePromise;
    if (typeof closeDatabase !== 'function') {
      throw new KeyManagerError('ERR_INVALID_OPERATION', 'Database close operation is required before key release.');
    }

    record.state = 'releasing';
    record.operationGeneration++;
    const releaseGeneration = record.operationGeneration;
    record.releasePromise = (async () => {
      try {
        if (record.activeOperations > 0) {
          await new Promise(resolve => record.idleWaiters.push(resolve));
        }
        if (record.state !== 'releasing' || record.operationGeneration !== releaseGeneration || record.poisoned) {
          throw new KeyManagerError('ERR_KEY_STATE', 'Key release was blocked by a failed module or stale state.');
        }
        await closeDatabase();
        if (record.state !== 'releasing' || record.operationGeneration !== releaseGeneration || record.poisoned) {
          throw new KeyManagerError('ERR_KEY_STATE', 'Key release became stale while closing the database.');
        }
        record.key?.fill(0);
        record.key = null;
        record.state = 'released';
        this.#records.delete(record.identity);
        if (record.historicalJob) {
          const scope = this.#historicalScopes.get(record.historicalJob);
          if (scope) scope.released = true;
        }
        this.#releasedReferences.add(reference);
        return true;
      } catch (cause) {
        if (record.state === 'releasing') record.state = 'error';
        throw cause instanceof KeyManagerError
          ? cause
          : new KeyManagerError('ERR_DATABASE_CLOSE', 'The database could not be closed; the key remains unavailable and retained.', cause);
      } finally {
        record.releasePromise = null;
      }
    })();

    return record.releasePromise;
  }
}
