export class SecureRandomError extends Error {
  constructor(message, cause) {
    super(message, { cause });
    this.name = 'SecureRandomError';
    this.code = 'ERR_ENTROPY';
  }
}

export function generateDataEncryptionKey() {
  const cryptoProvider = globalThis.crypto;
  if (!cryptoProvider || typeof cryptoProvider.getRandomValues !== 'function') {
    throw new SecureRandomError('Web Crypto getRandomValues is unavailable.');
  }

  const key = new Uint8Array(32);
  try {
    cryptoProvider.getRandomValues(key);
    if (key.byteLength !== 32) throw new Error('Random source changed the requested key size.');
    return key;
  } catch (cause) {
    key.fill(0);
    throw new SecureRandomError('A cryptographic data-encryption key could not be generated.', cause);
  }
}
