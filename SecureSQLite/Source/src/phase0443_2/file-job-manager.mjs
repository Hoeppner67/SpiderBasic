export const EXPORT_JOB_STATES = Object.freeze({
  STARTED: 'Started',
  PREPARING: 'Preparing',
  DOWNLOAD_READY: 'DownloadReady',
  DOWNLOAD_TRIGGERED: 'DownloadTriggered',
  CANCELLED: 'Cancelled',
  FAILED: 'Failed',
  STALE: 'Stale',
  RELEASED: 'Released'
});

export const IMPORT_JOB_STATES = Object.freeze({
  STARTED: 'Started',
  AWAITING_FILE: 'AwaitingFile',
  READING_HEADER: 'ReadingHeader',
  READING_FILE: 'ReadingFile',
  AUTHENTICATING: 'Authenticating',
  CHECKING_RESTORE_POLICY: 'CheckingRestorePolicy',
  RESTORING: 'Restoring',
  VERIFYING_DATABASE: 'VerifyingDatabase',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
  FAILED: 'Failed',
  STALE: 'Stale',
  RELEASED: 'Released'
});

export class FileJobManager {
  constructor() {
    this.jobs = new Map();
    this.nextJobId = 1;
    this.activeJob = null;
  }

  create(operationType = 'export') {
    if (this.activeJob) {
      const job = this.jobs.get(this.activeJob);
      if (job && job.state !== EXPORT_JOB_STATES.CANCELLED &&
          job.state !== EXPORT_JOB_STATES.FAILED &&
          job.state !== EXPORT_JOB_STATES.RELEASED &&
          job.state !== EXPORT_JOB_STATES.STALE) {
        const error = new Error('A file operation is already active or prepared.');
        error.code = 'ERR_FILE_OPERATION_BUSY';
        throw error;
      }
    }
    const id = this.nextJobId++;
    const job = {
      id,
      state: EXPORT_JOB_STATES.STARTED,
      operationType,
      operationGeneration: id,
      snapshot: null,
      download: null,
      error: null
    };
    this.jobs.set(id, job);
    this.activeJob = id;
    return job;
  }

  get(jobId) {
    const job = this.jobs.get(jobId);
    if (!job) {
      const error = new Error('Export job was not found.');
      error.code = 'ERR_EXPORT_JOB';
      throw error;
    }
    return job;
  }

  transition(jobId, state) {
    const job = this.get(jobId);
    if (job.state === EXPORT_JOB_STATES.RELEASED ||
        job.state === EXPORT_JOB_STATES.STALE) {
      const error = new Error('The export job is no longer usable.');
      error.code = 'ERR_STALE_OPERATION';
      throw error;
    }
    job.state = state;
    return job;
  }

  fail(jobId, error) {
    const job = this.get(jobId);
    job.error = error;
    job.state = EXPORT_JOB_STATES.FAILED;
    job.snapshotBytes?.fill(0);
    job.snapshotBytes = null;
    if (job.download) job.download.release();
    if (this.activeJob === jobId) this.activeJob = null;
    return job;
  }

  cancel(jobId) {
    const job = this.get(jobId);
    if (job.state === EXPORT_JOB_STATES.DOWNLOAD_TRIGGERED ||
        job.state === EXPORT_JOB_STATES.RELEASED ||
        job.state === EXPORT_JOB_STATES.STALE) return false;
    job.snapshot?.fill(0);
    job.snapshot = null;
    job.bytes?.fill(0);
    job.bytes = null;
    job.snapshotBytes?.fill(0);
    job.snapshotBytes = null;
    if (job.download) job.download.release();
    job.state = EXPORT_JOB_STATES.CANCELLED;
    if (this.activeJob === jobId) this.activeJob = null;
    return true;
  }

  release(jobId) {
    const job = this.get(jobId);
    job.snapshot?.fill(0);
    job.snapshot = null;
    job.bytes?.fill(0);
    job.bytes = null;
    job.snapshotBytes?.fill(0);
    job.snapshotBytes = null;
    if (job.download) job.download.release();
    job.download = null;
    job.state = EXPORT_JOB_STATES.RELEASED;
    if (this.activeJob === jobId) this.activeJob = null;
  }

  releaseLock(jobId) {
    if (this.activeJob === jobId) this.activeJob = null;
  }

  stale(jobId) {
    const job = this.get(jobId);
    job.snapshot?.fill(0);
    job.snapshot = null;
    job.bytes?.fill(0);
    job.bytes = null;
    job.snapshotBytes?.fill(0);
    job.snapshotBytes = null;
    if (job.download) job.download.release();
    job.download = null;
    job.state = EXPORT_JOB_STATES.STALE;
    if (this.activeJob === jobId) this.activeJob = null;
  }
}
