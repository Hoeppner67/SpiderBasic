import {
  copySnapshotBytesInto,
  encodeSnapshotHeader,
  getSnapshotByteLength,
  parseSnapshot,
  SNAPSHOT_FORMAT
} from './snapshot-format.mjs';

function now() {
  return globalThis.performance?.now?.() ?? Date.now();
}

export class SnapshotAuthenticationError extends Error {
  constructor(code, message, cause) {
    super(message, cause === undefined ? undefined : { cause });
    this.name = 'SnapshotAuthenticationError';
    this.code = code;
  }
}

function translateKeyError(error) {
  if (error?.code === 'ERR_KEY_UNAVAILABLE' ||
      error?.code === 'ERR_INVALID_KEY_HANDLE' ||
      error?.code === 'ERR_KEY_STATE') {
    return new SnapshotAuthenticationError(
      'ERR_SNAPSHOT_KEY_STATE',
      'A usable snapshot authentication key is not available.',
      error
    );
  }
  if (error?.code === 'ERR_STALE_KEY_OPERATION') {
    return new SnapshotAuthenticationError(
      'ERR_SNAPSHOT_STALE',
      'Snapshot authentication completed after its key generation became stale.',
      error
    );
  }
  return error;
}

export class SnapshotAuthenticator {
  constructor(keyManager) {
    if (!keyManager ||
        typeof keyManager.authenticateSnapshot !== 'function' ||
        typeof keyManager.verifySnapshot !== 'function') {
      throw new TypeError('A purpose-scoped snapshot-capable KeyManager is required.');
    }
    this.keyManager = keyManager;
  }

  // Encode canonical snapshot metadata, authenticate the encrypted bytes, and wipe failed outputs.
  async create(keyReference, metadata, encryptedDatabaseBytes) {
    const totalStarted = now();
    const headerStarted = now();
    let header;
    let snapshot;
    try {
      const databaseLength = getSnapshotByteLength(encryptedDatabaseBytes);
      header = encodeSnapshotHeader(metadata, databaseLength);
      const prefixLength = header.byteLength + databaseLength;
      try {
        snapshot = new Uint8Array(prefixLength + SNAPSHOT_FORMAT.authenticationTagLength);
      } catch (cause) {
        throw new SnapshotAuthenticationError(
          'ERR_SNAPSHOT_ALLOC',
          'Authenticated snapshot buffer allocation failed.',
          cause
        );
      }
      snapshot.set(header, 0);
      if (copySnapshotBytesInto(encryptedDatabaseBytes, snapshot, header.byteLength) !== databaseLength) {
        throw new SnapshotAuthenticationError(
          'ERR_SNAPSHOT_FORMAT',
          'Encrypted database length changed while constructing the snapshot.'
        );
      }
      const headerEncodingMs = now() - headerStarted;
      header.fill(0);
      header = null;

      const signed = await this.keyManager.authenticateSnapshot(
        keyReference,
        snapshot.subarray(0, prefixLength)
      );
      try {
        if (!(signed.tag instanceof Uint8Array) ||
            signed.tag.byteLength !== SNAPSHOT_FORMAT.authenticationTagLength) {
          throw new SnapshotAuthenticationError(
            'ERR_SNAPSHOT_HMAC',
            'Snapshot authentication did not produce a valid tag.'
          );
        }
        snapshot.set(signed.tag, prefixLength);
        return {
          bytes: snapshot,
          timings: Object.freeze({
            headerEncodingMs,
            keyDerivationMs: signed.timings.keyDerivationMs,
            hmacMs: signed.timings.hmacMs,
            totalMs: now() - totalStarted
          })
        };
      } finally {
        signed.tag?.fill(0);
      }
    } catch (error) {
      header?.fill(0);
      snapshot?.fill(0);
      throw translateKeyError(error);
    }
  }

  // Validate format and HMAC before exposing database bytes; returned data has explicit destroy ownership.
  async verify(keyReference, snapshotBytes, options) {
    const totalStarted = now();
    const formatStarted = now();
    const parsed = parseSnapshot(snapshotBytes, options);
    const formatValidationMs = now() - formatStarted;
    try {
      const verified = await this.keyManager.verifySnapshot(
        keyReference,
        parsed.authenticatedBytes,
        parsed.authenticationTag
      );
      if (!verified.valid) {
        throw new SnapshotAuthenticationError(
          'ERR_SNAPSHOT_AUTH',
          'Snapshot authentication failed.'
        );
      }
      let destroyed = false;
      return Object.freeze({
        metadata: Object.freeze({
          databaseIdentity: parsed.metadata.databaseIdentity,
          snapshotGeneration: parsed.metadata.snapshotGeneration,
          dataRevision: parsed.metadata.dataRevision,
          ...(parsed.metadata.snapshotProfile
            ? { snapshotProfile: parsed.metadata.snapshotProfile }
            : {})
        }),
        encryptedDatabaseBytes: parsed.encryptedDatabaseBytes,
        timings: Object.freeze({
          formatValidationMs,
          keyDerivationMs: verified.timings.keyDerivationMs,
          hmacMs: verified.timings.hmacMs,
          totalMs: now() - totalStarted
        }),
        destroy() {
          if (destroyed) return false;
          parsed.snapshot.fill(0);
          parsed.metadata.databaseIdentity.fill(0);
          destroyed = true;
          return true;
        }
      });
    } catch (error) {
      parsed.snapshot.fill(0);
      parsed.metadata.databaseIdentity.fill(0);
      throw translateKeyError(error);
    }
  }
}
