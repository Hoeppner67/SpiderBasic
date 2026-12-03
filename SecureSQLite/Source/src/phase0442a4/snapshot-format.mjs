const MAGIC = Uint8Array.of(0x53, 0x42, 0x53, 0x4e, 0x41, 0x55, 0x54, 0x48);
const FORMAT_VERSION = 1;
const ALGORITHM_HKDF_HMAC_SHA256 = 1;
const HEADER_LENGTH = 56;
const AUTHENTICATION_TAG_LENGTH = 32;
const MIN_DATABASE_LENGTH = 16;
const MAX_DATABASE_LENGTH = 72 * 1024 * 1024;
const MAX_SNAPSHOT_LENGTH = HEADER_LENGTH + MAX_DATABASE_LENGTH + AUTHENTICATION_TAG_LENGTH;
const MAX_SAFE_BIGINT = BigInt(Number.MAX_SAFE_INTEGER);

const typedArrayPrototype = Object.getPrototypeOf(Uint8Array.prototype);
const typedArrayByteLength = Object.getOwnPropertyDescriptor(typedArrayPrototype, 'byteLength').get;
const typedArrayBuffer = Object.getOwnPropertyDescriptor(typedArrayPrototype, 'buffer').get;
const typedArraySet = typedArrayPrototype.set;
const arrayBufferByteLength = Object.getOwnPropertyDescriptor(ArrayBuffer.prototype, 'byteLength').get;
const sharedArrayBufferByteLength = typeof SharedArrayBuffer === 'undefined'
  ? null
  : Object.getOwnPropertyDescriptor(SharedArrayBuffer.prototype, 'byteLength').get;

export const SNAPSHOT_FORMAT = Object.freeze({
  magic: 'SBSNAUTH',
  version: FORMAT_VERSION,
  algorithm: 'HKDF-SHA-256 + HMAC-SHA-256',
  algorithmId: ALGORITHM_HKDF_HMAC_SHA256,
  headerLength: HEADER_LENGTH,
  authenticationTagLength: AUTHENTICATION_TAG_LENGTH,
  minimumDatabaseLength: MIN_DATABASE_LENGTH,
  maximumDatabaseLength: MAX_DATABASE_LENGTH,
  maximumSnapshotLength: MAX_SNAPSHOT_LENGTH
});

export const SNAPSHOT_EXPORT_LIFECYCLE = Symbol.for(
  'securitylibrary.phase0443_2.snapshot-export-lifecycle'
);


export class SnapshotFormatError extends Error {
  constructor(code, message, cause) {
    super(message, cause === undefined ? undefined : { cause });
    this.name = 'SnapshotFormatError';
    this.code = code;
  }
}

function fail(code, message, cause) {
  throw new SnapshotFormatError(code, message, cause);
}

function sourceLength(source, maximum, minimum = 0) {
  let length;
  let buffer;
  let offset;
  try {
    if (!(source instanceof Uint8Array)) throw new TypeError('Expected Uint8Array.');
    length = Reflect.apply(typedArrayByteLength, source, []);
    buffer = Reflect.apply(typedArrayBuffer, source, []);
    offset = Reflect.apply(Object.getOwnPropertyDescriptor(typedArrayPrototype, 'byteOffset').get, source, []);
    if (sharedArrayBufferByteLength) {
      try {
        Reflect.apply(sharedArrayBufferByteLength, buffer, []);
        fail('ERR_SNAPSHOT_FORMAT', 'SharedArrayBuffer-backed snapshots are not accepted.');
      } catch (error) {
        if (error instanceof SnapshotFormatError) throw error;
      }
    }
    const backingLength = Reflect.apply(arrayBufferByteLength, buffer, []);
    if (offset + length > backingLength) throw new TypeError('Detached or invalid ArrayBuffer view.');
  } catch (cause) {
    if (cause instanceof SnapshotFormatError) throw cause;
    fail('ERR_SNAPSHOT_FORMAT', 'Snapshot bytes must be a readable Uint8Array backed by an ArrayBuffer.', cause);
  }

  if (!Number.isSafeInteger(length) || length < minimum) {
    fail('ERR_SNAPSHOT_FORMAT', 'Snapshot byte length is outside the accepted range.');
  }
  if (length > maximum) {
    fail('ERR_SNAPSHOT_TOO_LARGE', 'Snapshot exceeds the configured maximum size.');
  }
  return length;
}

export function copySnapshotBytes(source, maximum = MAX_SNAPSHOT_LENGTH, minimum = 0) {
  const length = sourceLength(source, maximum, minimum);
  let copy;
  try {
    copy = new Uint8Array(length);
  } catch (cause) {
    fail('ERR_SNAPSHOT_ALLOC', 'Snapshot buffer allocation failed.', cause);
  }
  try {
    Reflect.apply(typedArraySet, copy, [source]);
  } catch (cause) {
    if (copy) copy.fill(0);
    fail('ERR_SNAPSHOT_FORMAT', 'Snapshot bytes could not be copied safely.', cause);
  }
  return copy;
}

export function getSnapshotByteLength(source, maximum = MAX_DATABASE_LENGTH, minimum = MIN_DATABASE_LENGTH) {
  return sourceLength(source, maximum, minimum);
}

export function copySnapshotBytesInto(source, destination, offset, maximum = MAX_DATABASE_LENGTH) {
  const length = sourceLength(source, maximum, MIN_DATABASE_LENGTH);
  try {
    Reflect.apply(typedArraySet, destination, [source, offset]);
  } catch (cause) {
    fail('ERR_SNAPSHOT_FORMAT', 'Encrypted database bytes could not be copied safely.', cause);
  }
  return length;
}

function counterValue(value, label) {
  let counter;
  if (typeof value === 'bigint') {
    counter = value;
  } else if (Number.isSafeInteger(value)) {
    counter = BigInt(value);
  } else {
    fail('ERR_SNAPSHOT_METADATA', `${label} must be an exact non-negative integer.`);
  }
  if (counter < 1n || counter > MAX_SAFE_BIGINT) {
    fail('ERR_SNAPSHOT_METADATA', `${label} is outside the supported evaluation range.`);
  }
  return counter;
}

export function encodeSnapshotHeader(metadata, encryptedDatabaseLength) {
  if (!Number.isSafeInteger(encryptedDatabaseLength) ||
      encryptedDatabaseLength < MIN_DATABASE_LENGTH ||
      encryptedDatabaseLength > MAX_DATABASE_LENGTH) {
    fail('ERR_SNAPSHOT_TOO_LARGE', 'Encrypted database length is outside the supported range.');
  }
  const identity = copySnapshotBytes(metadata?.databaseIdentity, 16, 16);
  const generation = counterValue(metadata?.snapshotGeneration, 'Snapshot generation');
  const revision = counterValue(metadata?.dataRevision, 'Data revision');
  const flags = metadata?.snapshotProfile === undefined || metadata.snapshotProfile === 'phase4'
    ? 0
    : metadata.snapshotProfile === 'phase5'
      ? 1
      : fail('ERR_SNAPSHOT_METADATA', 'Snapshot profile is not supported.');
  let header;
  try {
    header = new Uint8Array(HEADER_LENGTH);
  } catch (cause) {
    identity.fill(0);
    fail('ERR_SNAPSHOT_ALLOC', 'Snapshot header allocation failed.', cause);
  }
  header.set(MAGIC, 0);
  const view = new DataView(header.buffer);
  view.setUint16(8, FORMAT_VERSION, false);
  view.setUint16(10, ALGORITHM_HKDF_HMAC_SHA256, false);
  view.setUint32(12, flags, false);
  header.set(identity, 16);
  view.setBigUint64(32, generation, false);
  view.setBigUint64(40, revision, false);
  view.setBigUint64(48, BigInt(encryptedDatabaseLength), false);
  identity.fill(0);
  return header;
}

export function parseSnapshot(snapshotBytes, { allowPhase5 = false } = {}) {
  const snapshot = copySnapshotBytes(
    snapshotBytes,
    MAX_SNAPSHOT_LENGTH,
    HEADER_LENGTH + MIN_DATABASE_LENGTH + AUTHENTICATION_TAG_LENGTH
  );
  const view = new DataView(snapshot.buffer, snapshot.byteOffset, snapshot.byteLength);
  for (let index = 0; index < MAGIC.byteLength; index++) {
    if (snapshot[index] !== MAGIC[index]) {
      snapshot.fill(0);
      fail('ERR_SNAPSHOT_FORMAT', 'Snapshot magic is invalid.');
    }
  }
  const version = view.getUint16(8, false);
  if (version !== FORMAT_VERSION) {
    snapshot.fill(0);
    fail('ERR_SNAPSHOT_VERSION', 'Snapshot format version is not supported.');
  }
  const algorithm = view.getUint16(10, false);
  if (algorithm !== ALGORITHM_HKDF_HMAC_SHA256) {
    snapshot.fill(0);
    fail('ERR_SNAPSHOT_ALGORITHM', 'Snapshot authentication algorithm is not supported.');
  }
  const flags = view.getUint32(12, false);
  if (flags !== 0 && !(allowPhase5 && flags === 1)) {
    snapshot.fill(0);
    fail('ERR_SNAPSHOT_METADATA', 'Snapshot flags or reserved bits are invalid.');
  }

  const generation = view.getBigUint64(32, false);
  const revision = view.getBigUint64(40, false);
  const databaseLength = view.getBigUint64(48, false);
  if (generation < 1n || revision < 1n ||
      generation > MAX_SAFE_BIGINT || revision > MAX_SAFE_BIGINT) {
    snapshot.fill(0);
    fail('ERR_SNAPSHOT_METADATA', 'Snapshot generation or revision is invalid.');
  }
  if (databaseLength < BigInt(MIN_DATABASE_LENGTH) ||
      databaseLength > BigInt(MAX_DATABASE_LENGTH)) {
    snapshot.fill(0);
    fail('ERR_SNAPSHOT_TOO_LARGE', 'Declared encrypted database length is outside the supported range.');
  }
  const expectedLength = BigInt(HEADER_LENGTH + AUTHENTICATION_TAG_LENGTH) + databaseLength;
  if (expectedLength !== BigInt(snapshot.byteLength)) {
    snapshot.fill(0);
    fail('ERR_SNAPSHOT_FORMAT', 'Declared and actual snapshot lengths do not match.');
  }

  const databaseEnd = HEADER_LENGTH + Number(databaseLength);
  const authenticatedLength = snapshot.byteLength - AUTHENTICATION_TAG_LENGTH;
  const metadata = {
    databaseIdentity: snapshot.slice(16, 32),
    snapshotGeneration: Number(generation),
    dataRevision: Number(revision)
  };
  if (flags === 1) metadata.snapshotProfile = 'phase5';
  return {
    snapshot,
    metadata,
    encryptedDatabaseBytes: snapshot.subarray(HEADER_LENGTH, databaseEnd),
    authenticatedBytes: snapshot.subarray(0, authenticatedLength),
    authenticationTag: snapshot.subarray(authenticatedLength)
  };
}

export function createSnapshotDatabaseIdentity() {
  const crypto = globalThis.crypto;
  if (!crypto || typeof crypto.getRandomValues !== 'function') {
    fail('ERR_SNAPSHOT_METADATA', 'Web Crypto is required to create snapshot metadata.');
  }
  const identity = new Uint8Array(16);
  try {
    crypto.getRandomValues(identity);
  } catch (cause) {
    identity.fill(0);
    fail('ERR_SNAPSHOT_METADATA', 'Snapshot database identity generation failed.', cause);
  }
  return identity;
}
