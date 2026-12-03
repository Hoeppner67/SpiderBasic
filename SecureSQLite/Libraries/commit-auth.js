const PREFIX = new TextEncoder().encode('SB-COMMIT-V1');

// Encode the immutable commit identity, revision chain, and snapshot digest for HMAC authentication.
export async function encodeCommitAuthentication(commit, snapshotBytes) {
  const {
    operationId, snapshotGeneration, dataRevision, managementRevision,
    previousSnapshotGeneration, previousDataRevision, previousManagementRevision
  } = commit;
  if (typeof operationId !== 'string' || !/^[A-Za-z0-9._:-]{1,256}$/.test(operationId)) {
    throw new TypeError('Commit operation identity must be bounded ASCII.');
  }
  for (const value of [
    snapshotGeneration, dataRevision, managementRevision,
    previousSnapshotGeneration, previousDataRevision, previousManagementRevision
  ]) {
    if (!Number.isSafeInteger(value) || value < 0) throw new TypeError('Invalid commit revision.');
  }
  if (!(snapshotBytes instanceof Uint8Array) || snapshotBytes.byteLength < 56) {
    throw new TypeError('Authenticated snapshot bytes are required.');
  }
  const operation = new TextEncoder().encode(operationId);
  const identity = snapshotBytes.slice(16, 32);
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', snapshotBytes));
  const encoded = new Uint8Array(PREFIX.length + 16 + 6 * 8 + 4 + operation.length + digest.length);
  encoded.set(PREFIX);
  encoded.set(identity, PREFIX.length);
  const view = new DataView(encoded.buffer);
  let offset = PREFIX.length + 16;
  for (const value of [
    snapshotGeneration, dataRevision, managementRevision,
    previousSnapshotGeneration, previousDataRevision, previousManagementRevision
  ]) {
    view.setBigUint64(offset, BigInt(value), false);
    offset += 8;
  }
  view.setUint32(offset, operation.length, false);
  offset += 4;
  encoded.set(operation, offset);
  encoded.set(digest, offset + operation.length);
  digest.fill(0);
  return encoded;
}

// Select only fields that are covered by the commit authentication format.
export function commitAuthenticationFields(commit) {
  return {
    operationId: commit.operationId,
    snapshotGeneration: commit.snapshotGeneration,
    dataRevision: commit.dataRevision,
    managementRevision: commit.managementRevision,
    previousSnapshotGeneration: commit.previousSnapshotGeneration ?? 0,
    previousDataRevision: commit.previousDataRevision ?? 0,
    previousManagementRevision: commit.previousManagementRevision
  };
}
