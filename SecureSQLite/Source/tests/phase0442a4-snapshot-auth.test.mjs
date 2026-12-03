import assert from 'node:assert/strict';
import test from 'node:test';
import { webcrypto } from 'node:crypto';
import { KeyManager } from '../src/phase0442a3/key-manager.mjs';
import { SnapshotAuthenticator } from '../src/phase0442a4/snapshot-authenticator.mjs';
import {
  encodeSnapshotHeader,
  parseSnapshot,
  SNAPSHOT_FORMAT
} from '../src/phase0442a4/snapshot-format.mjs';

const VECTOR_SNAPSHOT_HEX =
  '5342534e415554480001000100000000000102030405060708090a0b0c0d0e0f' +
  '000000000000000100000000000000070000000000000010' +
  '000102030405060708090a0b0c0d0e0f' +
  '597cde466303b67f65d61fcfd697089fe9db9d3fb23c2e44658a4489ad33d4c2';

async function withCrypto(provider, action) {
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

function makeReference(key = new Uint8Array(32).fill(0x0b)) {
  const manager = new KeyManager();
  const reference = manager.adopt(Object.freeze({}), key);
  return { manager, reference, authenticator: new SnapshotAuthenticator(manager) };
}

function makeVectorMetadata() {
  return {
    databaseIdentity: Uint8Array.from({ length: 16 }, (_, index) => index),
    snapshotGeneration: 1,
    dataRevision: 7
  };
}

function makeVectorDatabase() {
  return Uint8Array.from({ length: 16 }, (_, index) => index);
}

async function makeVectorSnapshot() {
  const { manager, reference, authenticator } = makeReference();
  try {
    return (await authenticator.create(
      reference,
      makeVectorMetadata(),
      makeVectorDatabase()
    )).bytes;
  } finally {
    await manager.release(reference, async () => {});
  }
}

function expectSnapshotError(error, code) {
  return error?.code === code;
}

test('RFC 5869 HKDF-SHA-256 test case 1 matches Web Crypto', async () => {
  const ikm = new Uint8Array(22).fill(0x0b);
  const salt = Uint8Array.from({ length: 13 }, (_, index) => index);
  const info = Uint8Array.from({ length: 10 }, (_, index) => 0xf0 + index);
  const imported = await webcrypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  const result = new Uint8Array(await webcrypto.subtle.deriveBits(
    { name: 'HKDF', hash: 'SHA-256', salt, info },
    imported,
    336
  ));
  assert.equal(
    Buffer.from(result).toString('hex'),
    '3cb25f25faacd57a90434f64d0362f2a' +
      '2d2d0a90cf1a5a4c5db02d56ecc4c5bf' +
      '34007208d5b887185865'
  );
});

test('RFC 4231 HMAC-SHA-256 test case 1 matches Web Crypto', async () => {
  const key = await webcrypto.subtle.importKey(
    'raw',
    new Uint8Array(20).fill(0x0b),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const tag = new Uint8Array(await webcrypto.subtle.sign(
    'HMAC',
    key,
    new TextEncoder().encode('Hi There')
  ));
  assert.equal(
    Buffer.from(tag).toString('hex'),
    'b0344c61d8db38535ca8afceaf0bf12b' +
      '881dc200c9833da726e9376c2e32cff7'
  );
});

test('fixed snapshot vector binds the canonical header and complete database bytes', async () => {
  await withCrypto(webcrypto, async () => {
    const { manager, reference, authenticator } = makeReference();
    try {
      const { bytes, timings } = await authenticator.create(
        reference,
        makeVectorMetadata(),
        makeVectorDatabase()
      );
      assert.equal(Buffer.from(bytes).toString('hex'), VECTOR_SNAPSHOT_HEX);
      assert.equal(bytes.byteLength, SNAPSHOT_FORMAT.headerLength + 16 + 32);
      assert.ok(timings.keyDerivationMs >= 0);
      assert.ok(timings.hmacMs >= 0);
      assert.ok(timings.headerEncodingMs >= 0);
      const verified = await authenticator.verify(reference, bytes);
      try {
        assert.deepEqual(verified.metadata, {
          databaseIdentity: makeVectorMetadata().databaseIdentity,
          snapshotGeneration: 1,
          dataRevision: 7
        });
        assert.deepEqual(verified.encryptedDatabaseBytes, makeVectorDatabase());
      } finally {
        verified.destroy();
      }
    } finally {
      await manager.release(reference, async () => {});
    }
  });
});

test('snapshot output exposes no derived CryptoKey or DEK operation', async () => {
  await withCrypto(webcrypto, async () => {
    const { manager, reference } = makeReference();
    try {
      const result = await manager.authenticateSnapshot(reference, new Uint8Array(72));
      assert.deepEqual(Object.keys(result).sort(), ['tag', 'timings']);
      assert.equal(manager.getKey, undefined);
      assert.equal(manager.withKey, undefined);
      assert.equal(manager.deriveSnapshotAuthenticationKey, undefined);
      result.tag.fill(0);
    } finally {
      await manager.release(reference, async () => {});
    }
  });
});

test('format rejects truncated, oversized, appended, unknown, and inexact fields', async () => {
  const vector = await makeVectorSnapshot();
  const cases = [
    [vector.subarray(0, SNAPSHOT_FORMAT.headerLength - 1), 'ERR_SNAPSHOT_FORMAT'],
    [vector.subarray(0, vector.byteLength - 1), 'ERR_SNAPSHOT_FORMAT'],
    [new Uint8Array([...vector, 0]), 'ERR_SNAPSHOT_FORMAT'],
    [new Uint8Array(SNAPSHOT_FORMAT.maximumSnapshotLength + 1), 'ERR_SNAPSHOT_TOO_LARGE']
  ];
  for (const [input, code] of cases) {
    assert.throws(() => parseSnapshot(input), error => expectSnapshotError(error, code));
  }

  const unsupportedVersion = vector.slice();
  unsupportedVersion[9] = 2;
  assert.throws(() => parseSnapshot(unsupportedVersion),
    error => expectSnapshotError(error, 'ERR_SNAPSHOT_VERSION'));

  const unsupportedAlgorithm = vector.slice();
  unsupportedAlgorithm[11] = 2;
  assert.throws(() => parseSnapshot(unsupportedAlgorithm),
    error => expectSnapshotError(error, 'ERR_SNAPSHOT_ALGORITHM'));

  const reservedFlags = vector.slice();
  reservedFlags[15] = 1;
  assert.throws(() => parseSnapshot(reservedFlags),
    error => expectSnapshotError(error, 'ERR_SNAPSHOT_METADATA'));

  const inexactCounter = vector.slice();
  inexactCounter.fill(0xff, 32, 40);
  assert.throws(() => parseSnapshot(inexactCounter),
    error => expectSnapshotError(error, 'ERR_SNAPSHOT_METADATA'));
});

test('wrong key and mutations to metadata, data, and tag are rejected', async () => {
  await withCrypto(webcrypto, async () => {
    const snapshot = await makeVectorSnapshot();
    const { manager, reference, authenticator } = makeReference(new Uint8Array(32).fill(0x44));
    try {
      await assert.rejects(authenticator.verify(reference, snapshot),
        error => expectSnapshotError(error, 'ERR_SNAPSHOT_AUTH'));
    } finally {
      await manager.release(reference, async () => {});
    }

    const mutations = [
      [0, 0x53, 'ERR_SNAPSHOT_FORMAT'],
      [16, 0xff, 'ERR_SNAPSHOT_AUTH'],
      [39, 3, 'ERR_SNAPSHOT_AUTH'],
      [47, 8, 'ERR_SNAPSHOT_AUTH'],
      [56, 0xff, 'ERR_SNAPSHOT_AUTH'],
      [63, 0xff, 'ERR_SNAPSHOT_AUTH'],
      [71, 0xff, 'ERR_SNAPSHOT_AUTH'],
      [snapshot.byteLength - 1, 0xff, 'ERR_SNAPSHOT_AUTH']
    ];
    const { manager: validManager, reference: validReference, authenticator: validAuthenticator } = makeReference();
    try {
      for (const [offset, value, code] of mutations) {
        const mutated = snapshot.slice();
        mutated[offset] ^= value;
        await assert.rejects(validAuthenticator.verify(validReference, mutated),
          error => expectSnapshotError(error, code));
      }
    } finally {
      await validManager.release(validReference, async () => {});
    }
  });
});

test('snapshot header, database, and tag components cannot be mixed', async () => {
  await withCrypto(webcrypto, async () => {
    const { manager, reference, authenticator } = makeReference();
    try {
      const first = (await authenticator.create(reference, makeVectorMetadata(), makeVectorDatabase())).bytes;
      const secondMetadata = {
        databaseIdentity: new Uint8Array(16).fill(0x72),
        snapshotGeneration: 2,
        dataRevision: 3
      };
      const secondDatabase = new Uint8Array(16).fill(0x83);
      const second = (await authenticator.create(reference, secondMetadata, secondDatabase)).bytes;
      const mixes = [];

      const swappedHeader = first.slice();
      swappedHeader.set(second.subarray(0, SNAPSHOT_FORMAT.headerLength), 0);
      mixes.push(swappedHeader);
      const swappedDatabase = first.slice();
      swappedDatabase.set(
        second.subarray(SNAPSHOT_FORMAT.headerLength, second.byteLength - SNAPSHOT_FORMAT.authenticationTagLength),
        SNAPSHOT_FORMAT.headerLength
      );
      mixes.push(swappedDatabase);
      const swappedTag = first.slice();
      swappedTag.set(
        second.subarray(-SNAPSHOT_FORMAT.authenticationTagLength),
        swappedTag.byteLength - SNAPSHOT_FORMAT.authenticationTagLength
      );
      mixes.push(swappedTag);

      for (const mixed of mixes) {
        await assert.rejects(authenticator.verify(reference, mixed),
          error => expectSnapshotError(error, 'ERR_SNAPSHOT_AUTH'));
      }
    } finally {
      await manager.release(reference, async () => {});
    }
  });
});

test('NoAntiRollback: an older complete valid snapshot remains authentic', async () => {
  await withCrypto(webcrypto, async () => {
    const { manager, reference, authenticator } = makeReference();
    try {
      const identity = new Uint8Array(16).fill(0x19);
      const older = (await authenticator.create(reference, {
        databaseIdentity: identity,
        snapshotGeneration: 1,
        dataRevision: 1
      }, new Uint8Array(16).fill(0x11))).bytes;
      await authenticator.create(reference, {
        databaseIdentity: identity,
        snapshotGeneration: 2,
        dataRevision: 2
      }, new Uint8Array(16).fill(0x22));
      const verified = await authenticator.verify(reference, older);
      try {
        assert.equal(verified.metadata.snapshotGeneration, 1);
        assert.equal(verified.metadata.dataRevision, 1);
      } finally {
        verified.destroy();
      }
    } finally {
      await manager.release(reference, async () => {});
    }
  });
});

test('SharedArrayBuffer and forged-length snapshot inputs are rejected', async () => {
  await withCrypto(webcrypto, async () => {
    const snapshot = await makeVectorSnapshot();
    const { manager, reference, authenticator } = makeReference();
    try {
      if (typeof SharedArrayBuffer !== 'undefined') {
        const shared = new Uint8Array(new SharedArrayBuffer(snapshot.byteLength));
        shared.set(snapshot);
        await assert.rejects(authenticator.verify(reference, shared),
          error => expectSnapshotError(error, 'ERR_SNAPSHOT_FORMAT'));
      }
      class ForgedLength extends Uint8Array {
        get byteLength() {
          return snapshot.byteLength;
        }
      }
      await assert.rejects(authenticator.verify(reference, new ForgedLength(0)),
        error => expectSnapshotError(error, 'ERR_SNAPSHOT_FORMAT'));
    } finally {
      await manager.release(reference, async () => {});
    }
  });
});

test('verification uses its synchronous input copy if the caller mutates during HKDF', async () => {
  const snapshot = await makeVectorSnapshot();
  const { manager, reference, authenticator } = makeReference();
  let releaseDerivation;
  let derivationStarted;
  const started = new Promise(resolve => { derivationStarted = resolve; });
  const gate = new Promise(resolve => { releaseDerivation = resolve; });
  const originalSubtle = webcrypto.subtle;
  const pausedSubtle = {
    importKey: (...args) => originalSubtle.importKey(...args),
    deriveKey: async (...args) => {
      derivationStarted();
      await gate;
      return originalSubtle.deriveKey(...args);
    },
    sign: (...args) => originalSubtle.sign(...args),
    verify: (...args) => originalSubtle.verify(...args)
  };
  try {
    const pending = withCrypto({ subtle: pausedSubtle }, () => authenticator.verify(reference, snapshot));
    await started;
    snapshot.fill(0);
    releaseDerivation();
    const verified = await pending;
    try {
      assert.deepEqual(verified.encryptedDatabaseBytes, makeVectorDatabase());
    } finally {
      verified.destroy();
    }
  } finally {
    await manager.release(reference, async () => {});
  }
});

test('release invalidates a delayed snapshot HKDF result before HMAC starts', async () => {
  const { manager, reference } = makeReference();
  const authenticatedBytes = new Uint8Array(72);
  authenticatedBytes.set(new TextEncoder().encode('SBSNAUTH'));
  let releaseDerivation;
  let derivationStarted;
  let signCalls = 0;
  const started = new Promise(resolve => { derivationStarted = resolve; });
  const gate = new Promise(resolve => { releaseDerivation = resolve; });
  const originalSubtle = webcrypto.subtle;
  const pausedSubtle = {
    importKey: (...args) => originalSubtle.importKey(...args),
    deriveKey: async (...args) => {
      derivationStarted();
      await gate;
      return originalSubtle.deriveKey(...args);
    },
    sign: (...args) => {
      signCalls++;
      return originalSubtle.sign(...args);
    },
    verify: (...args) => originalSubtle.verify(...args)
  };
  await withCrypto({ subtle: pausedSubtle }, async () => {
    const pending = manager.authenticateSnapshot(reference, authenticatedBytes);
    await started;
    let closed = false;
    const releasing = manager.release(reference, async () => { closed = true; });
    releaseDerivation();
    await assert.rejects(pending, error => error.code === 'ERR_STALE_KEY_OPERATION');
    assert.equal(await releasing, true);
    assert.equal(closed, true);
    assert.equal(signCalls, 0);
    assert.equal(manager.status(reference).state, 'released');
  });
});

test('release invalidates a delayed snapshot HMAC result', async () => {
  const { manager, reference } = makeReference();
  const authenticatedBytes = new Uint8Array(72);
  authenticatedBytes.set(new TextEncoder().encode('SBSNAUTH'));
  let releaseHmac;
  let hmacStarted;
  const started = new Promise(resolve => { hmacStarted = resolve; });
  const gate = new Promise(resolve => { releaseHmac = resolve; });
  const originalSubtle = webcrypto.subtle;
  const pausedSubtle = {
    importKey: (...args) => originalSubtle.importKey(...args),
    deriveKey: (...args) => originalSubtle.deriveKey(...args),
    sign: async (...args) => {
      hmacStarted();
      await gate;
      return originalSubtle.sign(...args);
    },
    verify: (...args) => originalSubtle.verify(...args)
  };
  await withCrypto({ subtle: pausedSubtle }, async () => {
    const pending = manager.authenticateSnapshot(reference, authenticatedBytes);
    await started;
    const releasing = manager.release(reference, async () => {});
    releaseHmac();
    await assert.rejects(pending, error => error.code === 'ERR_STALE_KEY_OPERATION');
    assert.equal(await releasing, true);
    assert.equal(manager.status(reference).state, 'released');
  });
});

test('release invalidates a delayed snapshot verification result', async () => {
  const { manager, reference, authenticator } = makeReference();
  const originalSnapshot = await authenticator.create(
    reference,
    makeVectorMetadata(),
    makeVectorDatabase()
  );
  let releaseVerification;
  let verificationStarted;
  const started = new Promise(resolve => { verificationStarted = resolve; });
  const gate = new Promise(resolve => { releaseVerification = resolve; });
  const originalSubtle = webcrypto.subtle;
  const pausedSubtle = {
    importKey: (...args) => originalSubtle.importKey(...args),
    deriveKey: (...args) => originalSubtle.deriveKey(...args),
    sign: (...args) => originalSubtle.sign(...args),
    verify: async (...args) => {
      verificationStarted();
      await gate;
      return originalSubtle.verify(...args);
    }
  };
  await withCrypto({ subtle: pausedSubtle }, async () => {
    const pending = manager.verifySnapshot(
      reference,
      originalSnapshot.bytes.subarray(0, originalSnapshot.bytes.byteLength - 32),
      originalSnapshot.bytes.subarray(-32)
    );
    await started;
    const releasing = manager.release(reference, async () => {});
    releaseVerification();
    await assert.rejects(pending, error => error.code === 'ERR_STALE_KEY_OPERATION');
    assert.equal(await releasing, true);
    assert.equal(manager.status(reference).state, 'released');
  });
});
