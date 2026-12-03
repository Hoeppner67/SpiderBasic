import assert from 'node:assert/strict';
import test from 'node:test';
import { KeyManager } from '../src/phase0442a5/key-manager.mjs';
import { createKeyEnvelope, rewrapKeyEnvelope, unlockKeyEnvelope } from '../src/phase0452e/key-envelope.mjs';
import { encodeCommitAuthentication } from '../src/phase0452e/commit-auth.mjs';

const databaseIdentity = new Uint8Array(16).fill(1);
const keyIdentity = new Uint8Array(16).fill(2);
const password = 'synthetic-password';
const metadata = { password, databaseIdentity, keyIdentity };

test('key envelope round trips into KeyManager and rejects incorrect password or tampering', async () => {
  const manager = new KeyManager();
  const created = await createKeyEnvelope({ ...metadata, keyManager: manager, owner: {} });
  const reopened = await unlockKeyEnvelope({ ...metadata, envelope: created.envelope, keyManager: manager, owner: {} });
  const bytes = new Uint8Array(72).fill(9);
  const first = await manager.authenticateSnapshot(created.keyReference, bytes);
  const second = await manager.authenticateSnapshot(reopened, bytes);
  assert.deepEqual(first.tag, second.tag);
  first.tag.fill(0);
  second.tag.fill(0);

  await assert.rejects(
    unlockKeyEnvelope({ ...metadata, password: 'wrong-password', envelope: created.envelope, keyManager: manager, owner: {} }),
    { code: 'ERR_ENVELOPE_AUTH' }
  );
  for (const index of [48, 64, 123]) {
    const changed = created.envelope.slice();
    changed[index] ^= 1;
    await assert.rejects(
      unlockKeyEnvelope({ ...metadata, envelope: changed, keyManager: manager, owner: {} }),
      { code: 'ERR_ENVELOPE_AUTH' }
    );
  }
  assert.equal(manager.activeKeyCount, 2);
  await manager.release(created.keyReference, async () => {});
  await manager.release(reopened, async () => {});
});

test('key envelope rejects untrusted parameters and identity substitutions before key registration', async () => {
  const manager = new KeyManager();
  const created = await createKeyEnvelope({ ...metadata, keyManager: manager, owner: {} });
  for (const index of [8, 12]) {
    const changed = created.envelope.slice();
    changed[index] ^= 1;
    await assert.rejects(
      unlockKeyEnvelope({ ...metadata, envelope: changed, keyManager: manager, owner: {} }),
      { code: 'ERR_ENVELOPE_FORMAT' }
    );
  }
  const changedIdentity = created.envelope.slice();
  changedIdentity[16] ^= 1;
  await assert.rejects(
    unlockKeyEnvelope({ ...metadata, envelope: changedIdentity, keyManager: manager, owner: {} }),
    { code: 'ERR_ENVELOPE_IDENTITY' }
  );
  const substitutedIdentity = databaseIdentity.slice();
  substitutedIdentity[0] ^= 1;
  await assert.rejects(
    unlockKeyEnvelope({
      ...metadata, databaseIdentity: substitutedIdentity, envelope: changedIdentity, keyManager: manager, owner: {}
    }),
    { code: 'ERR_ENVELOPE_AUTH' }
  );
  await assert.rejects(
    unlockKeyEnvelope({ ...metadata, keyIdentity: new Uint8Array(16).fill(3), envelope: created.envelope, keyManager: manager, owner: {} }),
    { code: 'ERR_ENVELOPE_IDENTITY' }
  );
  await assert.rejects(
    createKeyEnvelope({ ...metadata, password: 'short', keyManager: manager, owner: {} }),
    { code: 'ERR_ENVELOPE_PASSWORD' }
  );
  assert.equal(manager.activeKeyCount, 1);
  await manager.release(created.keyReference, async () => {});
});

test('unlock wipes its copied envelope on identity and password validation failures', async () => {
  const manager = new KeyManager();
  const created = await createKeyEnvelope({ ...metadata, keyManager: manager, owner: {} });
  const originalFill = Uint8Array.prototype.fill;
  const wipedEnvelopes = [];
  Uint8Array.prototype.fill = function (value, ...args) {
    const result = originalFill.call(this, value, ...args);
    if (value === 0 && this.byteLength === 124) wipedEnvelopes.push(this.slice());
    return result;
  };
  try {
    await assert.rejects(
      unlockKeyEnvelope({
        ...metadata, keyIdentity: new Uint8Array(16).fill(3), envelope: created.envelope,
        keyManager: manager, owner: {}
      }),
      { code: 'ERR_ENVELOPE_IDENTITY' }
    );
    await assert.rejects(
      unlockKeyEnvelope({
        ...metadata, password: 'short', envelope: created.envelope, keyManager: manager, owner: {}
      }),
      { code: 'ERR_ENVELOPE_PASSWORD' }
    );
  } finally {
    Uint8Array.prototype.fill = originalFill;
  }
  assert.equal(wipedEnvelopes.length, 2);
  assert.ok(wipedEnvelopes.every(bytes => bytes.every(byte => byte === 0)));
  await manager.release(created.keyReference, async () => {});
});

test('independent envelopes use distinct keys and copied input during asynchronous unlock', async () => {
  const manager = new KeyManager();
  const first = await createKeyEnvelope({ ...metadata, keyManager: manager, owner: {} });
  const second = await createKeyEnvelope({ ...metadata, keyManager: manager, owner: {} });
  assert.notDeepEqual(first.envelope.slice(48, 76), second.envelope.slice(48, 76));
  const bytes = new Uint8Array(72).fill(5);
  const a = await manager.authenticateSnapshot(first.keyReference, bytes);
  const b = await manager.authenticateSnapshot(second.keyReference, bytes);
  assert.notDeepEqual(a.tag, b.tag);
  a.tag.fill(0);
  b.tag.fill(0);
  const mutable = first.envelope.slice();
  const unlocking = unlockKeyEnvelope({ ...metadata, envelope: mutable, keyManager: manager, owner: {} });
  mutable.fill(0);
  const reopened = await unlocking;
  const result = await manager.authenticateSnapshot(reopened, bytes);
  const expected = await manager.authenticateSnapshot(first.keyReference, bytes);
  assert.deepEqual(result.tag, expected.tag);
  result.tag.fill(0);
  expected.tag.fill(0);
  for (const reference of [first.keyReference, second.keyReference, reopened]) {
    await manager.release(reference, async () => {});
  }
});

test('key re-wrapping preserves the DEK while rotating envelope salt and nonce', async () => {
  const manager = new KeyManager();
  const created = await createKeyEnvelope({ ...metadata, keyManager: manager, owner: {} });
  const oldEnvelope = created.envelope.slice();
  const changedEnvelope = await rewrapKeyEnvelope({
    password: 'changed-synthetic-password',
    databaseIdentity,
    keyIdentity,
    keyManager: manager,
    keyReference: created.keyReference
  });
  assert.notDeepEqual(changedEnvelope.subarray(48, 76), oldEnvelope.subarray(48, 76));
  const reopened = await unlockKeyEnvelope({
    ...metadata, password: 'changed-synthetic-password', envelope: changedEnvelope,
    keyManager: manager, owner: {}
  });
  const oldPasswordReference = await unlockKeyEnvelope({
    ...metadata, envelope: oldEnvelope, keyManager: manager, owner: {}
  });
  const bytes = new Uint8Array(72).fill(0x49);
  const originalTag = await manager.authenticateSnapshot(created.keyReference, bytes);
  const changedTag = await manager.authenticateSnapshot(reopened, bytes);
  const oldTag = await manager.authenticateSnapshot(oldPasswordReference, bytes);
  assert.deepEqual(changedTag.tag, originalTag.tag);
  assert.deepEqual(oldTag.tag, originalTag.tag);
  await assert.rejects(
    unlockKeyEnvelope({
      ...metadata, password, envelope: changedEnvelope, keyManager: manager, owner: {}
    }),
    { code: 'ERR_ENVELOPE_AUTH' }
  );
  for (const result of [originalTag, changedTag, oldTag]) result.tag.fill(0);
  for (const reference of [created.keyReference, reopened, oldPasswordReference]) {
    await manager.release(reference, async () => {});
  }
});

test('snapshot authentication is separated from the DEK and preparation key', async () => {
  const manager = new KeyManager();
  const dek = new Uint8Array(32).fill(0x61);
  const reference = manager.adopt({}, dek);
  const bytes = new Uint8Array(72).fill(0x35);
  const snapshot = await manager.authenticateSnapshot(reference, bytes);
  const preparationKey = await manager.derivePreparationKey(reference);
  const directKey = await crypto.subtle.importKey(
    'raw', dek, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']
  );
  const preparationTag = new Uint8Array(await crypto.subtle.sign('HMAC', preparationKey, bytes));
  const directTag = new Uint8Array(await crypto.subtle.sign('HMAC', directKey, bytes));
  const commitTag = await manager.authenticateStorageCommit(reference, bytes);
  assert.notDeepEqual(snapshot.tag, preparationTag);
  assert.notDeepEqual(snapshot.tag, directTag);
  assert.notDeepEqual(preparationTag, directTag);
  assert.notDeepEqual(commitTag, snapshot.tag);
  assert.notDeepEqual(commitTag, preparationTag);
  assert.notDeepEqual(commitTag, directTag);
  assert.equal(await manager.verifyStorageCommit(reference, bytes, commitTag), true);
  const altered = bytes.slice();
  altered[0] ^= 1;
  assert.equal(await manager.verifyStorageCommit(reference, altered, commitTag), false);
  snapshot.tag.fill(0);
  preparationTag.fill(0);
  directTag.fill(0);
  commitTag.fill(0);
  dek.fill(0);
  await manager.release(reference, async () => {});
});

test('commit authentication binds operation, history and snapshot bytes', async () => {
  const manager = new KeyManager();
  const reference = manager.adopt({}, new Uint8Array(32).fill(0x71));
  const snapshot = new Uint8Array(104).fill(3);
  const commit = {
    operationId: 'commit-2',
    snapshotGeneration: 2,
    dataRevision: 3,
    managementRevision: 2,
    previousSnapshotGeneration: 1,
    previousDataRevision: 1,
    previousManagementRevision: 1
  };
  const encoded = await encodeCommitAuthentication(commit, snapshot);
  const tag = await manager.authenticateStorageCommit(reference, encoded);
  for (const [field, value] of [
    ['operationId', 'commit-other'], ['snapshotGeneration', 3], ['dataRevision', 4],
    ['managementRevision', 3], ['previousSnapshotGeneration', 2],
    ['previousDataRevision', 2], ['previousManagementRevision', 0]
  ]) {
    const changed = await encodeCommitAuthentication({ ...commit, [field]: value }, snapshot);
    assert.equal(await manager.verifyStorageCommit(reference, changed, tag), false, field);
  }
  const changedSnapshot = snapshot.slice();
  changedSnapshot[60] ^= 1;
  assert.equal(await manager.verifyStorageCommit(
    reference, await encodeCommitAuthentication(commit, changedSnapshot), tag
  ), false);
  tag.fill(0);
  await manager.release(reference, async () => {});
});

test('failed-session cleanup wipes the manager-owned key without claiming a successful close', async () => {
  const manager = new KeyManager();
  const reference = manager.adopt({}, new Uint8Array(32).fill(0x5a));
  await assert.rejects(manager.release(reference, async () => { throw new Error('synthetic close failure'); }),
    { code: 'ERR_DATABASE_CLOSE' });
  const originalFill = Uint8Array.prototype.fill;
  const wiped = [];
  Uint8Array.prototype.fill = function (value, ...args) {
    const result = originalFill.call(this, value, ...args);
    if (value === 0 && this.length === 32) wiped.push(this.slice());
    return result;
  };
  try {
    await manager.wipeFailedKeys();
  } finally {
    Uint8Array.prototype.fill = originalFill;
  }
  assert.equal(wiped.length, 1);
  assert.deepEqual(wiped[0], new Uint8Array(32));
  assert.equal(manager.status(reference).state, 'error');
  await manager.release(reference, async () => {});
});
