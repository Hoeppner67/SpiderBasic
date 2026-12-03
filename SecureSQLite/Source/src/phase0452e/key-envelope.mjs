import { generateDataEncryptionKey } from '../phase0442a3/secure-random.mjs';
import { copySnapshotBytes } from '../phase0442a4/snapshot-format.mjs';

const MAGIC = Uint8Array.of(83, 66, 75, 69, 89, 48, 48, 49);
const HEADER_LENGTH = 76;
const ENVELOPE_LENGTH = HEADER_LENGTH + 32 + 16;
const ITERATIONS = 600000;

function envelopeError(code, message, cause) {
  const error = new Error(message, cause === undefined ? undefined : { cause });
  error.code = code;
  return error;
}

function identityBytes(value, name) {
  try {
    return copySnapshotBytes(value, 16, 16);
  } catch (cause) {
    throw envelopeError('ERR_ENVELOPE_INPUT', `${name} must be a 16-byte Uint8Array.`, cause);
  }
}

function passwordBytes(password) {
  if (typeof password !== 'string' || password.length > 1024 || Array.from(password).length < 10) {
    throw envelopeError('ERR_ENVELOPE_PASSWORD', 'Password must contain at least 10 characters and at most 1024 UTF-16 code units.');
  }
  return new TextEncoder().encode(password);
}

function cryptoProvider() {
  const provider = globalThis.crypto;
  if (!provider?.subtle || typeof provider.getRandomValues !== 'function') {
    throw envelopeError('ERR_CRYPTO_UNAVAILABLE', 'Web Crypto is required for key envelopes.');
  }
  return provider;
}

// Derive a non-extractable wrapping key and clear the encoded password bytes on every exit.
async function deriveKek(password, salt) {
  const encoded = passwordBytes(password);
  try {
    const subtle = cryptoProvider().subtle;
    const material = await subtle.importKey('raw', encoded, 'PBKDF2', false, ['deriveKey']);
    return await subtle.deriveKey(
      { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ITERATIONS },
      material,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );
  } finally {
    encoded.fill(0);
  }
}

function checkKeyManager(keyManager) {
  if (!keyManager || typeof keyManager.adopt !== 'function') {
    throw envelopeError('ERR_ENVELOPE_INPUT', 'A compatible KeyManager is required.');
  }
}

function checkKeyWrappingManager(keyManager) {
  if (!keyManager || typeof keyManager.encryptKeyEnvelope !== 'function') {
    throw envelopeError('ERR_ENVELOPE_INPUT', 'A compatible KeyManager is required for key re-wrapping.');
  }
}

function matches(left, right) {
  return left.length === right.length && left.every((byte, index) => byte === right[index]);
}

// Validate the fixed envelope format on an owned copy so callers never mutate persisted input.
export function copyValidatedKeyEnvelope(input) {
  let envelope;
  try {
    envelope = copySnapshotBytes(input, ENVELOPE_LENGTH, ENVELOPE_LENGTH);
  } catch (cause) {
    throw envelopeError('ERR_ENVELOPE_FORMAT', 'Key envelope length or type is invalid.', cause);
  }
  if (!matches(envelope.subarray(0, 8), MAGIC) ||
      !matches(envelope.subarray(8, 12), Uint8Array.of(1, 1, 1, 1)) ||
      new DataView(envelope.buffer).getUint32(12) !== ITERATIONS) {
    envelope.fill(0);
    throw envelopeError('ERR_ENVELOPE_FORMAT', 'Key envelope version or KDF parameters are invalid.');
  }
  return envelope;
}

// Create the initial password envelope while adopting the DEK under the supplied owner.
export async function createKeyEnvelope({ password, databaseIdentity, keyIdentity, keyManager, owner }) {
  checkKeyManager(keyManager);
  const dataset = identityBytes(databaseIdentity, 'Database identity');
  const keyId = identityBytes(keyIdentity, 'Key identity');
  const provider = cryptoProvider();
  const envelope = new Uint8Array(ENVELOPE_LENGTH);
  envelope.set(MAGIC, 0);
  envelope.set([1, 1, 1, 1], 8);
  new DataView(envelope.buffer).setUint32(12, ITERATIONS);
  envelope.set(dataset, 16);
  envelope.set(keyId, 32);
  provider.getRandomValues(envelope.subarray(48, 64));
  provider.getRandomValues(envelope.subarray(64, 76));
  const dek = generateDataEncryptionKey();
  try {
    const kek = await deriveKek(password, envelope.subarray(48, 64));
    const encrypted = await provider.subtle.encrypt(
      { name: 'AES-GCM', iv: envelope.subarray(64, 76), additionalData: envelope.subarray(0, HEADER_LENGTH), tagLength: 128 },
      kek,
      dek
    );
    envelope.set(new Uint8Array(encrypted), HEADER_LENGTH);
    const keyReference = keyManager.adopt(owner, dek);
    return { envelope, keyReference };
  } finally {
    dek.fill(0);
    dataset.fill(0);
    keyId.fill(0);
  }
}

// Re-encrypt the same manager-held DEK with fresh salt/nonce and authenticated header data.
export async function rewrapKeyEnvelope({
  password,
  databaseIdentity,
  keyIdentity,
  keyManager,
  keyReference
}) {
  checkKeyWrappingManager(keyManager);
  const dataset = identityBytes(databaseIdentity, 'Database identity');
  const keyId = identityBytes(keyIdentity, 'Key identity');
  const provider = cryptoProvider();
  const envelope = new Uint8Array(ENVELOPE_LENGTH);
  let ciphertext;
  let completed = false;
  envelope.set(MAGIC, 0);
  envelope.set([1, 1, 1, 1], 8);
  new DataView(envelope.buffer).setUint32(12, ITERATIONS);
  envelope.set(dataset, 16);
  envelope.set(keyId, 32);
  try {
    provider.getRandomValues(envelope.subarray(48, 64));
    provider.getRandomValues(envelope.subarray(64, 76));
    const kek = await deriveKek(password, envelope.subarray(48, 64));
    ciphertext = await keyManager.encryptKeyEnvelope(
      keyReference,
      kek,
      envelope.subarray(64, 76),
      envelope.subarray(0, HEADER_LENGTH)
    );
    if (!(ciphertext instanceof Uint8Array) || ciphertext.byteLength !== 48) {
      throw envelopeError('ERR_ENVELOPE_WRAP', 'The active data-encryption key could not be wrapped.');
    }
    envelope.set(ciphertext, HEADER_LENGTH);
    completed = true;
    return envelope;
  } finally {
    ciphertext?.fill(0);
    dataset.fill(0);
    keyId.fill(0);
    if (!completed) envelope.fill(0);
  }
}

// Authenticate identities and password before adopting plaintext key bytes; always wipe temporary copies.
export async function unlockKeyEnvelope({ password, envelope: input, databaseIdentity, keyIdentity, keyManager, owner }) {
  checkKeyManager(keyManager);
  const dataset = identityBytes(databaseIdentity, 'Database identity');
  const keyId = identityBytes(keyIdentity, 'Key identity');
  let envelope;
  let plaintext;
  try {
    envelope = copyValidatedKeyEnvelope(input);
    if (!matches(envelope.subarray(16, 32), dataset) || !matches(envelope.subarray(32, 48), keyId)) {
      throw envelopeError('ERR_ENVELOPE_IDENTITY', 'Key envelope identity does not match the expected identity.');
    }
    const kek = await deriveKek(password, envelope.subarray(48, 64));
    try {
      plaintext = new Uint8Array(await cryptoProvider().subtle.decrypt(
        { name: 'AES-GCM', iv: envelope.subarray(64, 76), additionalData: envelope.subarray(0, HEADER_LENGTH), tagLength: 128 },
        kek,
        envelope.subarray(HEADER_LENGTH)
      ));
    } catch (cause) {
      if (cause?.name !== 'OperationError') throw cause;
      throw envelopeError('ERR_ENVELOPE_AUTH', 'Password or key envelope authentication is invalid.', cause);
    }
    return keyManager.adopt(owner, plaintext);
  } finally {
    plaintext?.fill(0);
    envelope?.fill(0);
    dataset.fill(0);
    keyId.fill(0);
  }
}
