import {
  copySnapshotBytes,
  createSnapshotDatabaseIdentity
} from './snapshot-format.mjs';

function nextCounter(value, name) {
  const next = value + 1;
  if (!Number.isSafeInteger(next) || next < 1) {
    const error = new Error(`${name} is exhausted for this evaluation session.`);
    error.code = 'ERR_SNAPSHOT_METADATA';
    throw error;
  }
  return next;
}

export function nextEvaluationSnapshotMetadata(record) {
  return Object.freeze({
    databaseIdentity: record.snapshotIdentity
      ? copySnapshotBytes(record.snapshotIdentity, 16, 16)
      : createSnapshotDatabaseIdentity(),
    snapshotGeneration: nextCounter(record.snapshotGeneration, 'Snapshot generation'),
    dataRevision: nextCounter(record.dataRevision, 'Evaluation data revision')
  });
}

export function commitEvaluationSnapshotMetadata(record, metadata) {
  const identity = copySnapshotBytes(metadata.databaseIdentity, 16, 16);
  record.snapshotIdentity?.fill(0);
  record.snapshotIdentity = identity;
  record.snapshotGeneration = metadata.snapshotGeneration;
  record.dataRevision = metadata.dataRevision;
}

export function restoreEvaluationSnapshotMetadata(record, metadata) {
  commitEvaluationSnapshotMetadata(record, metadata);
}
