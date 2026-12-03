import { copyValidatedKeyEnvelope } from './key-envelope.mjs';
import { copySnapshotBytes, parseSnapshot, SNAPSHOT_FORMAT } from '../phase0442a4/snapshot-format.mjs';

const MAGIC = Uint8Array.of(0x53, 0x42, 0x42, 0x41, 0x43, 0x4b, 0x30, 0x31);
const VERSION = 1;
const FIXED_HEADER_LENGTH = 120;
const KEY_ENVELOPE_LENGTH = 124;
const COMMIT_TAG_LENGTH = 32;
const PACKAGE_TAG_LENGTH = 32;
const MAX_OPERATION_ID_LENGTH = 256;
const MAX_PACKAGE_LENGTH =
  FIXED_HEADER_LENGTH + MAX_OPERATION_ID_LENGTH + KEY_ENVELOPE_LENGTH +
  COMMIT_TAG_LENGTH + SNAPSHOT_FORMAT.maximumSnapshotLength + PACKAGE_TAG_LENGTH;
const MAX_SAFE_BIGINT = BigInt(Number.MAX_SAFE_INTEGER);
const DATASET_KEY = 'dataset';

function packageError(code, message, cause) {
  const error = new Error(message, cause === undefined ? undefined : { cause });
  error.code = code;
  return error;
}

function equalBytes(left, right) {
  return left instanceof Uint8Array && right instanceof Uint8Array &&
    left.length === right.length && left.every((byte, index) => byte === right[index]);
}

function fail(message) {
  throw packageError('ERR_BACKUP_FORMAT', message);
}

function operationIdValid(value) {
  return typeof value === 'string' && /^[A-Za-z0-9._:-]{1,256}$/.test(value);
}

function checkedRevision(value, label) {
  if (!Number.isSafeInteger(value) || value < 1) fail(`${label} is outside the supported range.`);
  return value;
}

function validatedFields({ head, snapshot, commit, keyPackage }) {
  if (!head || head.key !== DATASET_KEY || head.databaseIdentity !== DATASET_KEY ||
      head.persistenceVersion !== 1 || head.headGeneration !== head.snapshotGeneration) {
    fail('Persistent head metadata is invalid.');
  }
  const snapshotGeneration = checkedRevision(head.snapshotGeneration, 'Snapshot generation');
  const dataRevision = checkedRevision(head.dataRevision, 'Data revision');
  const managementRevision = checkedRevision(head.managementRevision, 'Management revision');
  if (!operationIdValid(head.operationId) ||
      !snapshot || snapshot.key !== `${DATASET_KEY}:${snapshotGeneration}` ||
      snapshot.databaseIdentity !== DATASET_KEY ||
      snapshot.snapshotGeneration !== snapshotGeneration ||
      snapshot.dataRevision !== dataRevision || snapshot.operationId !== head.operationId ||
      snapshot.formatVersion !== 1 || snapshot.snapshotProfile !== 1 ||
      snapshot.actualLength !== snapshot.bytes?.byteLength ||
      !commit || commit.key !== head.operationId || commit.operationId !== head.operationId ||
      commit.databaseIdentity !== DATASET_KEY || commit.state !== 'Commit_Confirmed' ||
      commit.snapshotGeneration !== snapshotGeneration || commit.dataRevision !== dataRevision ||
      commit.managementRevision !== managementRevision ||
      !(commit.authenticationTag instanceof Uint8Array) || commit.authenticationTag.byteLength !== 32 ||
      !keyPackage || keyPackage.key !== `${DATASET_KEY}:1` ||
      keyPackage.databaseIdentity !== DATASET_KEY || keyPackage.packageRevision !== 1) {
    fail('Head, snapshot, commit, or key-package metadata is inconsistent.');
  }

  const previousSnapshotGeneration = managementRevision === 1
    ? 0
    : checkedRevision(commit.previousSnapshotGeneration, 'Previous snapshot generation');
  const previousDataRevision = managementRevision === 1
    ? 0
    : checkedRevision(commit.previousDataRevision, 'Previous data revision');
  const previousManagementRevision = commit.previousManagementRevision;
  if (!Number.isSafeInteger(previousManagementRevision) ||
      previousManagementRevision !== managementRevision - 1 ||
      (managementRevision === 1
        ? head.previousSnapshotGeneration !== null || previousSnapshotGeneration !== 0 ||
          previousDataRevision !== 0
        : head.previousSnapshotGeneration !== previousSnapshotGeneration ||
          previousSnapshotGeneration !== snapshotGeneration - 1 ||
          previousDataRevision > dataRevision)) {
    fail('Commit history fields are inconsistent with the current head.');
  }

  let envelope;
  let snapshotCopy;
  let parsedSnapshot;
  try {
    envelope = copyValidatedKeyEnvelope(keyPackage.envelope);
    snapshotCopy = copySnapshotBytes(snapshot.bytes, SNAPSHOT_FORMAT.maximumSnapshotLength,
      SNAPSHOT_FORMAT.headerLength + SNAPSHOT_FORMAT.minimumDatabaseLength +
      SNAPSHOT_FORMAT.authenticationTagLength);
    parsedSnapshot = parseSnapshot(snapshotCopy, { allowPhase5: true });
    if (parsedSnapshot.metadata.snapshotProfile !== 'phase5' ||
        parsedSnapshot.metadata.snapshotGeneration !== snapshotGeneration ||
        parsedSnapshot.metadata.dataRevision !== dataRevision ||
        !equalBytes(parsedSnapshot.metadata.databaseIdentity, envelope.subarray(16, 32)) ||
        !equalBytes(parsedSnapshot.metadata.databaseIdentity, envelope.subarray(16, 32)) ||
        !equalBytes(parsedSnapshot.metadata.databaseIdentity, snapshotCopy.subarray(16, 32))) {
      fail('Snapshot and key envelope identities or revisions do not match.');
    }
    return {
      databaseIdentity: parsedSnapshot.metadata.databaseIdentity.slice(),
      keyIdentity: envelope.slice(32, 48),
      snapshotGeneration,
      dataRevision,
      managementRevision,
      previousSnapshotGeneration,
      previousDataRevision,
      previousManagementRevision,
      operationId: head.operationId,
      envelope,
      snapshot: snapshotCopy,
      commitTag: Uint8Array.from(commit.authenticationTag)
    };
  } catch (error) {
    envelope?.fill(0);
    snapshotCopy?.fill(0);
    if (error?.code === 'ERR_BACKUP_FORMAT') throw error;
    throw packageError('ERR_BACKUP_FORMAT', 'Backup snapshot or key envelope is invalid.', error);
  } finally {
    parsedSnapshot?.snapshot.fill(0);
    parsedSnapshot?.metadata.databaseIdentity.fill(0);
  }
}

function writeUint64(view, offset, value) {
  if (!Number.isSafeInteger(value) || value < 0) fail('Backup integer is outside the supported range.');
  view.setBigUint64(offset, BigInt(value), false);
}

export function buildBackupPackage(state) {
  const fields = validatedFields(state);
  let output;
  try {
    const operation = new TextEncoder().encode(fields.operationId);
    const headerLength = FIXED_HEADER_LENGTH + operation.byteLength;
    const tagOffset = headerLength + KEY_ENVELOPE_LENGTH + COMMIT_TAG_LENGTH + fields.snapshot.byteLength;
    const totalLength = tagOffset + PACKAGE_TAG_LENGTH;
    if (operation.byteLength < 1 || operation.byteLength > MAX_OPERATION_ID_LENGTH ||
        totalLength > MAX_PACKAGE_LENGTH || !Number.isSafeInteger(totalLength)) {
      fail('Backup package length is outside the supported range.');
    }
    output = new Uint8Array(totalLength);
    output.set(MAGIC, 0);
    const view = new DataView(output.buffer);
    view.setUint16(8, VERSION, false);
    view.setUint16(10, 0, false);
    view.setUint32(12, headerLength, false);
    writeUint64(view, 16, totalLength);
    output.set(fields.databaseIdentity, 24);
    output.set(fields.keyIdentity, 40);
    writeUint64(view, 56, fields.snapshotGeneration);
    writeUint64(view, 64, fields.dataRevision);
    writeUint64(view, 72, fields.managementRevision);
    writeUint64(view, 80, fields.previousSnapshotGeneration);
    writeUint64(view, 88, fields.previousDataRevision);
    writeUint64(view, 96, fields.previousManagementRevision);
    view.setUint16(104, operation.byteLength, false);
    view.setUint16(106, KEY_ENVELOPE_LENGTH, false);
    writeUint64(view, 108, fields.snapshot.byteLength);
    view.setUint32(116, 0, false);
    output.set(operation, FIXED_HEADER_LENGTH);
    output.set(fields.envelope, headerLength);
    output.set(fields.commitTag, headerLength + KEY_ENVELOPE_LENGTH);
    output.set(fields.snapshot, headerLength + KEY_ENVELOPE_LENGTH + COMMIT_TAG_LENGTH);
    return { bytes: output, authenticatedBytes: output.subarray(0, tagOffset), authenticationTag: output.subarray(tagOffset) };
  } catch (error) {
    output?.fill(0);
    throw error;
  } finally {
    fields.databaseIdentity.fill(0);
    fields.keyIdentity.fill(0);
    fields.envelope.fill(0);
    fields.snapshot.fill(0);
    fields.commitTag.fill(0);
  }
}

function readRevision(view, offset, label, allowZero = false) {
  const value = view.getBigUint64(offset, false);
  if (value > MAX_SAFE_BIGINT || (!allowZero && value < 1n)) fail(`${label} is outside the supported range.`);
  return Number(value);
}

function stateFromFields(fields) {
  const {
    databaseIdentity, keyIdentity, snapshotGeneration, dataRevision, managementRevision,
    previousSnapshotGeneration, previousDataRevision, previousManagementRevision,
    operationId, envelope, commitTag, snapshotBytes
  } = fields;
  const head = {
    key: DATASET_KEY,
    databaseIdentity: DATASET_KEY,
    persistenceVersion: 1,
    snapshotGeneration,
    dataRevision,
    managementRevision,
    headGeneration: snapshotGeneration,
    previousSnapshotGeneration: managementRevision === 1 ? null : previousSnapshotGeneration,
    operationId
  };
  const snapshot = {
    key: `${DATASET_KEY}:${snapshotGeneration}`,
    databaseIdentity: DATASET_KEY,
    snapshotGeneration,
    dataRevision,
    formatVersion: 1,
    snapshotProfile: 1,
    actualLength: snapshotBytes.byteLength,
    operationId,
    bytes: snapshotBytes
  };
  const commit = {
    key: operationId,
    operationId,
    databaseIdentity: DATASET_KEY,
    previousManagementRevision,
    managementRevision,
    snapshotGeneration,
    dataRevision,
    authenticationTag: commitTag,
    state: 'Commit_Confirmed',
    ...(managementRevision === 1 ? {} : {
      previousSnapshotGeneration,
      previousDataRevision
    })
  };
  const keyPackage = {
    key: `${DATASET_KEY}:1`,
    databaseIdentity: DATASET_KEY,
    packageRevision: 1,
    envelope
  };
  return { head, snapshot, commit, keyPackage, databaseIdentity, keyIdentity };
}

export function parseBackupPackage(input) {
  let bytes;
  let completed = false;
  try {
    bytes = copySnapshotBytes(input, MAX_PACKAGE_LENGTH,
      FIXED_HEADER_LENGTH + 1 + KEY_ENVELOPE_LENGTH + COMMIT_TAG_LENGTH +
      SNAPSHOT_FORMAT.headerLength + SNAPSHOT_FORMAT.minimumDatabaseLength +
      SNAPSHOT_FORMAT.authenticationTagLength + PACKAGE_TAG_LENGTH);
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    if (!equalBytes(bytes.subarray(0, 8), MAGIC)) fail('Backup package magic is invalid.');
    if (view.getUint16(8, false) !== VERSION) {
      throw packageError('ERR_BACKUP_VERSION', 'Backup package version is not supported.');
    }
    const operationLength = view.getUint16(104, false);
    const envelopeLength = view.getUint16(106, false);
    const headerLength = view.getUint32(12, false);
    const totalBig = view.getBigUint64(16, false);
    const snapshotBig = view.getBigUint64(108, false);
    if (view.getUint16(10, false) !== 0 || view.getUint32(116, false) !== 0 ||
        operationLength < 1 || operationLength > MAX_OPERATION_ID_LENGTH ||
        envelopeLength !== KEY_ENVELOPE_LENGTH ||
        headerLength !== FIXED_HEADER_LENGTH + operationLength ||
        totalBig !== BigInt(bytes.byteLength) ||
        snapshotBig > BigInt(SNAPSHOT_FORMAT.maximumSnapshotLength) ||
        snapshotBig < BigInt(SNAPSHOT_FORMAT.headerLength + SNAPSHOT_FORMAT.minimumDatabaseLength +
          SNAPSHOT_FORMAT.authenticationTagLength)) {
      fail('Backup package header or declared lengths are invalid.');
    }
    const snapshotLength = Number(snapshotBig);
    const commitTagOffset = headerLength + envelopeLength;
    const snapshotOffset = commitTagOffset + COMMIT_TAG_LENGTH;
    const packageTagOffset = snapshotOffset + snapshotLength;
    if (packageTagOffset + PACKAGE_TAG_LENGTH !== bytes.byteLength) {
      fail('Backup package has missing or trailing bytes.');
    }
    const opBytes = bytes.subarray(FIXED_HEADER_LENGTH, headerLength);
    for (const byte of opBytes) {
      if (!((byte >= 0x41 && byte <= 0x5a) || (byte >= 0x61 && byte <= 0x7a) ||
            (byte >= 0x30 && byte <= 0x39) || byte === 0x2e || byte === 0x5f ||
            byte === 0x3a || byte === 0x2d)) {
        fail('Backup commit operation identity is not canonical ASCII.');
      }
    }
    const operationId = new TextDecoder('ascii').decode(opBytes);
    if (!operationIdValid(operationId)) fail('Backup commit operation identity is invalid.');
    const snapshotGeneration = readRevision(view, 56, 'Snapshot generation');
    const dataRevision = readRevision(view, 64, 'Data revision');
    const managementRevision = readRevision(view, 72, 'Management revision');
    const previousSnapshotGeneration = readRevision(view, 80, 'Previous snapshot generation', true);
    const previousDataRevision = readRevision(view, 88, 'Previous data revision', true);
    const previousManagementRevision = readRevision(view, 96, 'Previous management revision', true);
    if (previousManagementRevision !== managementRevision - 1 ||
        (managementRevision === 1
          ? previousSnapshotGeneration !== 0 || previousDataRevision !== 0
          : previousSnapshotGeneration !== snapshotGeneration - 1 ||
            previousDataRevision < 1 || previousDataRevision > dataRevision)) {
      fail('Backup commit history metadata is inconsistent.');
    }
    const databaseIdentity = bytes.slice(24, 40);
    const keyIdentity = bytes.slice(40, 56);
    const envelope = bytes.subarray(headerLength, commitTagOffset);
    const commitTag = bytes.subarray(commitTagOffset, snapshotOffset);
    const snapshotBytes = bytes.subarray(snapshotOffset, packageTagOffset);
    let validatedEnvelope;
    let parsedSnapshot;
    try {
      validatedEnvelope = copyValidatedKeyEnvelope(envelope);
      parsedSnapshot = parseSnapshot(snapshotBytes, { allowPhase5: true });
      if (!equalBytes(validatedEnvelope.subarray(16, 32), databaseIdentity) ||
          !equalBytes(validatedEnvelope.subarray(32, 48), keyIdentity) ||
          !equalBytes(parsedSnapshot.metadata.databaseIdentity, databaseIdentity) ||
          parsedSnapshot.metadata.snapshotProfile !== 'phase5' ||
          parsedSnapshot.metadata.snapshotGeneration !== snapshotGeneration ||
          parsedSnapshot.metadata.dataRevision !== dataRevision ||
          commitTag.byteLength !== COMMIT_TAG_LENGTH) {
        fail('Backup package identities or revisions are inconsistent.');
      }
    } finally {
      validatedEnvelope?.fill(0);
      parsedSnapshot?.snapshot.fill(0);
      parsedSnapshot?.metadata.databaseIdentity.fill(0);
    }
    const parsed = stateFromFields({
      databaseIdentity,
      keyIdentity,
      snapshotGeneration,
      dataRevision,
      managementRevision,
      previousSnapshotGeneration,
      previousDataRevision,
      previousManagementRevision,
      operationId,
      envelope,
      commitTag,
      snapshotBytes
    });
    completed = true;
    let destroyed = false;
    return Object.freeze({
      ...parsed,
      authenticatedBytes: bytes.subarray(0, packageTagOffset),
      packageAuthenticationTag: bytes.subarray(packageTagOffset),
      destroy() {
        if (destroyed) return false;
        bytes.fill(0);
        databaseIdentity.fill(0);
        keyIdentity.fill(0);
        destroyed = true;
        return true;
      }
    });
  } catch (error) {
    if (bytes && !completed) bytes.fill(0);
    if (error?.code?.startsWith('ERR_BACKUP_')) throw error;
    throw packageError('ERR_BACKUP_FORMAT', 'Backup package structure is invalid.', error);
  }
}

export const BACKUP_PACKAGE_FORMAT = Object.freeze({
  magic: 'SBBACK01',
  version: VERSION,
  fixedHeaderLength: FIXED_HEADER_LENGTH,
  keyEnvelopeLength: KEY_ENVELOPE_LENGTH,
  packageAuthenticationTagLength: PACKAGE_TAG_LENGTH,
  maximumOperationIdLength: MAX_OPERATION_ID_LENGTH,
  maximumPackageLength: MAX_PACKAGE_LENGTH,
  authenticationDomain: 'SecurityLibrary/v1/backup-package-authentication/hmac-sha256'
});
