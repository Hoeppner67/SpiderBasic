import assert from 'node:assert/strict';
import test from 'node:test';
import { KeyManager } from '../src/phase0442a5/key-manager.mjs';
import { SnapshotAuthenticator } from '../src/phase0442a4/snapshot-authenticator.mjs';
import { createKeyEnvelope, unlockKeyEnvelope } from '../src/phase0452e/key-envelope.mjs';
import { commitAuthenticationFields, encodeCommitAuthentication } from '../src/phase0452e/commit-auth.mjs';
import {
  BACKUP_PACKAGE_FORMAT,
  buildBackupPackage,
  parseBackupPackage
} from '../src/phase0452e/backup-package.mjs';

async function createFixture() {
  const manager = new KeyManager();
  const databaseIdentity = crypto.getRandomValues(new Uint8Array(16));
  const keyIdentity = crypto.getRandomValues(new Uint8Array(16));
  const password = 'synthetic-backup-package-password';
  const wrapped = await createKeyEnvelope({
    password, databaseIdentity, keyIdentity, keyManager: manager, owner: {}
  });
  const operationId = 'backup-test-1';
  const snapshot = (await new SnapshotAuthenticator(manager).create(
    wrapped.keyReference,
    {
      databaseIdentity,
      snapshotGeneration: 1,
      dataRevision: 1,
      snapshotProfile: 'phase5'
    },
    new Uint8Array(16).fill(0x43)
  )).bytes;
  const commitFields = {
    operationId,
    snapshotGeneration: 1,
    dataRevision: 1,
    managementRevision: 1,
    previousSnapshotGeneration: 0,
    previousDataRevision: 0,
    previousManagementRevision: 0
  };
  const encoded = await encodeCommitAuthentication(commitFields, snapshot);
  const authenticationTag = await manager.authenticateStorageCommit(wrapped.keyReference, encoded);
  encoded.fill(0);
  const state = {
    head: {
      key: 'dataset',
      databaseIdentity: 'dataset',
      persistenceVersion: 1,
      snapshotGeneration: 1,
      dataRevision: 1,
      managementRevision: 1,
      headGeneration: 1,
      previousSnapshotGeneration: null,
      operationId
    },
    snapshot: {
      key: 'dataset:1',
      databaseIdentity: 'dataset',
      snapshotGeneration: 1,
      dataRevision: 1,
      formatVersion: 1,
      snapshotProfile: 1,
      actualLength: snapshot.byteLength,
      operationId,
      bytes: snapshot
    },
    commit: {
      key: operationId,
      operationId,
      databaseIdentity: 'dataset',
      previousManagementRevision: 0,
      managementRevision: 1,
      snapshotGeneration: 1,
      dataRevision: 1,
      authenticationTag,
      state: 'Commit_Confirmed'
    },
    keyPackage: {
      key: 'dataset:1',
      databaseIdentity: 'dataset',
      packageRevision: 1,
      envelope: wrapped.envelope
    }
  };
  const packageData = buildBackupPackage(state);
  const packageTag = await manager.authenticateBackupPackage(
    wrapped.keyReference,
    packageData.authenticatedBytes
  );
  packageData.bytes.set(packageTag, packageData.bytes.byteLength - packageTag.byteLength);
  packageTag.fill(0);

  return {
    manager,
    wrapped,
    state,
    password,
    packageData,
    async dispose() {
      snapshot.fill(0);
      authenticationTag.fill(0);
      wrapped.envelope.fill(0);
      packageData.bytes.fill(0);
      await manager.release(wrapped.keyReference, async () => {});
    }
  };
}

test('backup package round trips canonically and verifies with its own HKDF domain', async () => {
  const fixture = await createFixture();
  let parsed;
  let reopened;
  try {
    parsed = parseBackupPackage(fixture.packageData.bytes);
    assert.equal(BACKUP_PACKAGE_FORMAT.magic, 'SBBACK01');
    assert.equal(BACKUP_PACKAGE_FORMAT.authenticationDomain,
      'SecurityLibrary/v1/backup-package-authentication/hmac-sha256');
    assert.equal(parsed.head.operationId, 'backup-test-1');
    assert.equal(parsed.head.snapshotGeneration, 1);
    assert.equal(parsed.snapshot.bytes.byteLength, fixture.state.snapshot.bytes.byteLength);
    assert.equal(await fixture.manager.verifyBackupPackage(
      fixture.wrapped.keyReference,
      parsed.authenticatedBytes,
      parsed.packageAuthenticationTag
    ), true);
    const snapshotResult = await fixture.manager.verifySnapshot(
      fixture.wrapped.keyReference,
      parsed.snapshot.bytes.subarray(0, -32),
      parsed.snapshot.bytes.subarray(-32)
    );
    assert.equal(snapshotResult.valid, true);
    const commitBytes = await encodeCommitAuthentication(
      commitAuthenticationFields(parsed.commit),
      parsed.snapshot.bytes
    );
    try {
      assert.equal(await fixture.manager.verifyStorageCommit(
        fixture.wrapped.keyReference,
        commitBytes,
        parsed.commit.authenticationTag
      ), true);
      const commitDomainTag = await fixture.manager.authenticateStorageCommit(
        fixture.wrapped.keyReference,
        parsed.authenticatedBytes
      );
      assert.notDeepEqual(commitDomainTag, parsed.packageAuthenticationTag);
      commitDomainTag.fill(0);
    } finally {
      commitBytes.fill(0);
    }
    reopened = await unlockKeyEnvelope({
      password: fixture.password,
      envelope: parsed.keyPackage.envelope,
      databaseIdentity: parsed.databaseIdentity,
      keyIdentity: parsed.keyIdentity,
      keyManager: fixture.manager,
      owner: {}
    });
    const challenge = new Uint8Array(64).fill(0x29);
    const originalTag = await fixture.manager.authenticateStorageCommit(fixture.wrapped.keyReference, challenge);
    const reopenedTag = await fixture.manager.authenticateStorageCommit(reopened, challenge);
    assert.deepEqual(reopenedTag, originalTag);
    originalTag.fill(0);
    reopenedTag.fill(0);
    challenge.fill(0);
  } finally {
    parsed?.destroy();
    if (reopened) await fixture.manager.release(reopened, async () => {});
    await fixture.dispose();
  }
});

test('backup package parser rejects unsupported versions, malformed lengths and trailing bytes', async () => {
  const fixture = await createFixture();
  try {
    const unsupported = fixture.packageData.bytes.slice();
    new DataView(unsupported.buffer).setUint16(8, 2, false);
    assert.throws(() => parseBackupPackage(unsupported), { code: 'ERR_BACKUP_VERSION' });

    const badLength = fixture.packageData.bytes.slice();
    new DataView(badLength.buffer).setBigUint64(108, 0xffffffffffffffffn, false);
    assert.throws(() => parseBackupPackage(badLength), { code: 'ERR_BACKUP_FORMAT' });

    assert.throws(() => parseBackupPackage(fixture.packageData.bytes.subarray(0, -1)),
      { code: 'ERR_BACKUP_FORMAT' });
    const extended = new Uint8Array(fixture.packageData.bytes.length + 1);
    extended.set(fixture.packageData.bytes);
    assert.throws(() => parseBackupPackage(extended), { code: 'ERR_BACKUP_FORMAT' });
  } finally {
    await fixture.dispose();
  }
});

test('backup package authentication covers envelope, commit metadata and snapshot bytes', async () => {
  const fixture = await createFixture();
  try {
    const original = parseBackupPackage(fixture.packageData.bytes);
    original.destroy();
    const offsets = [
      120 + 'backup-test-1'.length + 76,
      120 + 'backup-test-1'.length + 124,
      120 + 'backup-test-1'.length + 124 + 32 + 60
    ];
    for (const offset of offsets) {
      const changed = fixture.packageData.bytes.slice();
      changed[offset] ^= 0x01;
      const parsed = parseBackupPackage(changed);
      try {
        assert.equal(await fixture.manager.verifyBackupPackage(
          fixture.wrapped.keyReference,
          parsed.authenticatedBytes,
          parsed.packageAuthenticationTag
        ), false);
      } finally {
        parsed.destroy();
      }
    }
    const changedRevision = fixture.packageData.bytes.slice();
    new DataView(changedRevision.buffer).setBigUint64(64, 2n, false);
    assert.throws(() => parseBackupPackage(changedRevision), { code: 'ERR_BACKUP_FORMAT' });

    const changedIdentity = fixture.packageData.bytes.slice();
    changedIdentity[40] ^= 0x80;
    assert.throws(() => parseBackupPackage(changedIdentity), { code: 'ERR_BACKUP_FORMAT' });

    const changedTag = fixture.packageData.bytes.slice();
    changedTag[changedTag.length - 1] ^= 1;
    const tagParsed = parseBackupPackage(changedTag);
    try {
      assert.equal(await fixture.manager.verifyBackupPackage(
        fixture.wrapped.keyReference,
        tagParsed.authenticatedBytes,
        tagParsed.packageAuthenticationTag
      ), false);
    } finally {
      tagParsed.destroy();
    }

    const changedFlags = fixture.packageData.bytes.slice();
    new DataView(changedFlags.buffer).setUint16(10, 1, false);
    assert.throws(() => parseBackupPackage(changedFlags), { code: 'ERR_BACKUP_FORMAT' });
  } finally {
    await fixture.dispose();
  }
});

test('backup package takes ownership of offset views before caller mutation', async () => {
  const fixture = await createFixture();
  let parsed;
  try {
    const source = new Uint8Array(fixture.packageData.bytes.length + 19);
    source.set(fixture.packageData.bytes, 9);
    const view = source.subarray(9, 9 + fixture.packageData.bytes.length);
    parsed = parseBackupPackage(view);
    view.fill(0);
    assert.equal(parsed.head.operationId, 'backup-test-1');
    assert.equal(await fixture.manager.verifyBackupPackage(
      fixture.wrapped.keyReference,
      parsed.authenticatedBytes,
      parsed.packageAuthenticationTag
    ), true);
  } finally {
    parsed?.destroy();
    await fixture.dispose();
  }
});
