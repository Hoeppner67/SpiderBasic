import { SNAPSHOT_FORMAT } from '../phase0442a4/snapshot-format.mjs';
import {
  FileJobManager,
  IMPORT_JOB_STATES
} from '../phase0443_2/file-job-manager.mjs';

export const HISTORICAL_JOB_STATES = Object.freeze({
  STARTED: 'Started',
  READING_FILE: 'ReadingFile',
  AUTHENTICATING: 'Authenticating',
  AWAITING_CONFIRMATION: 'AwaitingConfirmation',
  CREATING_TARGET: 'CreatingTarget',
  COPYING_DATABASE: 'CopyingDatabase',
  INITIALIZING_METADATA: 'InitializingMetadata',
  VERIFYING_TARGET: 'VerifyingTarget',
  REGISTERING_TARGET: 'RegisteringTarget',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
  FAILED: 'Failed',
  STALE: 'Stale',
  RELEASED: 'Released'
});

function historicalError(code, message, cause) {
  const error = new Error(message, cause === undefined ? undefined : { cause });
  error.code = code;
  return error;
}

export class HistoricalRestore {
  constructor({ adapter, jobManager = new FileJobManager() } = {}) {
    if (!adapter || typeof adapter.restoreHistoricalSnapshot !== 'function') {
      throw new TypeError('A Phase .5 adapter with HistoricalRestore is required.');
    }
    this.adapter = adapter;
    this.jobManager = jobManager;
  }

  async prepare(sourceSession, file) {
    const job = this.jobManager.create('historical');
    job.state = HISTORICAL_JOB_STATES.STARTED;
    try {
      if (!file || typeof file.size !== 'number' ||
          typeof file.arrayBuffer !== 'function') {
        throw historicalError('ERR_HISTORICAL_INPUT', 'A readable snapshot File is required.');
      }
      if (file.size < SNAPSHOT_FORMAT.headerLength +
          SNAPSHOT_FORMAT.minimumDatabaseLength +
          SNAPSHOT_FORMAT.authenticationTagLength) {
        throw historicalError('ERR_HISTORICAL_TOO_SMALL', 'Historical snapshot file is too small.');
      }
      if (file.size > SNAPSHOT_FORMAT.maximumSnapshotLength) {
        throw historicalError('ERR_HISTORICAL_TOO_LARGE', 'Historical snapshot file exceeds the limit.');
      }
      job.state = HISTORICAL_JOB_STATES.READING_FILE;
      const bytes = new Uint8Array(await file.arrayBuffer());
      if (bytes.byteLength !== file.size) {
        bytes.fill(0);
        throw historicalError('ERR_HISTORICAL_FORMAT', 'File size changed while reading.');
      }
      if (bytes.byteLength < SNAPSHOT_FORMAT.headerLength) {
        bytes.fill(0);
        throw historicalError('ERR_HISTORICAL_FORMAT', 'Historical snapshot header is incomplete.');
      }
      const magic = String.fromCharCode(...bytes.subarray(0, 8));
      if (magic !== SNAPSHOT_FORMAT.magic) {
        bytes.fill(0);
        throw historicalError('ERR_SNAPSHOT_FORMAT', 'Historical snapshot magic is invalid.');
      }
      const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
      if (view.getUint16(8, false) !== SNAPSHOT_FORMAT.version ||
          view.getUint16(10, false) !== SNAPSHOT_FORMAT.algorithmId ||
          view.getUint32(12, false) !== 1) {
        bytes.fill(0);
        throw historicalError('ERR_SNAPSHOT_PROFILE', 'Historical snapshot format/profile is unsupported.');
      }
      const generation = view.getBigUint64(32, false);
      const revision = view.getBigUint64(40, false);
      const databaseLength = view.getBigUint64(48, false);
      if (databaseLength < 16n ||
          databaseLength > BigInt(SNAPSHOT_FORMAT.maximumDatabaseLength) ||
          BigInt(bytes.byteLength) !== 56n + databaseLength + 32n ||
          generation < 1n ||
          revision < 1n) {
        bytes.fill(0);
        throw historicalError('ERR_SNAPSHOT_FORMAT', 'Historical snapshot length metadata is invalid.');
      }
      job.state = HISTORICAL_JOB_STATES.AWAITING_CONFIRMATION;
      job.sourceSession = sourceSession;
      job.snapshotBytes = bytes;
      job.operationGeneration = ++job.operationGeneration;
      job.metadata = Object.freeze({
        snapshotGeneration: Number(generation),
        dataRevision: Number(revision),
        snapshotProfile: 'phase5',
        databaseLength: Number(databaseLength),
        size: bytes.byteLength
      });
      return {
        jobId: job.id,
        state: job.state,
        metadata: job.metadata
      };
    } catch (error) {
      if (job.state !== HISTORICAL_JOB_STATES.CANCELLED &&
          job.state !== HISTORICAL_JOB_STATES.STALE) {
        this.jobManager.fail(job.id, error);
      }
      throw error;
    }
  }

  async confirm(jobId) {
    const job = this.jobManager.get(jobId);
    if (job.state !== HISTORICAL_JOB_STATES.AWAITING_CONFIRMATION) {
      throw historicalError(
        'ERR_HISTORICAL_CONFIRMATION',
        'HistoricalRestore is not awaiting confirmation.'
      );
    }
    job.state = HISTORICAL_JOB_STATES.AUTHENTICATING;
    try {
      job.state = HISTORICAL_JOB_STATES.CREATING_TARGET;
      const targetSession = await this.adapter.restoreHistoricalSnapshot(
        job.sourceSession,
        job.snapshotBytes,
        true
      );
      job.snapshotBytes.fill(0);
      job.snapshotBytes = null;
      job.state = HISTORICAL_JOB_STATES.COMPLETED;
      this.jobManager.releaseLock(jobId);
      job.targetSession = targetSession;
      return {
        jobId,
        state: job.state,
        targetSession
      };
    } catch (error) {
      this.jobManager.fail(jobId, error);
      throw error;
    }
  }

  cancel(jobId) {
    const job = this.jobManager.get(jobId);
    if (job.state === HISTORICAL_JOB_STATES.COMPLETED ||
        job.state === HISTORICAL_JOB_STATES.RELEASED ||
        job.state === HISTORICAL_JOB_STATES.STALE) return false;
    job.snapshotBytes?.fill(0);
    job.snapshotBytes = null;
    job.state = HISTORICAL_JOB_STATES.CANCELLED;
    this.jobManager.releaseLock(jobId);
    return true;
  }

  release(jobId) {
    this.jobManager.release(jobId);
  }

  getStatus(jobId) {
    const job = this.jobManager.get(jobId);
    return {
      jobId: job.id,
      state: job.state,
      operationType: job.operationType,
      errorCode: job.error?.code ?? null
    };
  }
}
