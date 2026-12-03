import { SNAPSHOT_FORMAT } from '../phase0442a4/snapshot-format.mjs';
import { BrowserDownloadAdapter, SNAPSHOT_MIME_TYPE } from './browser-download-adapter.mjs';
import { ExportLifecycle } from './export-lifecycle.mjs';
import { FileJobManager, EXPORT_JOB_STATES } from './file-job-manager.mjs';
import { SNAPSHOT_EXPORT_LIFECYCLE } from '../phase0442a4/snapshot-format.mjs';

export function defaultSnapshotFilename(date = new Date()) {
  const pad = value => String(value).padStart(2, '0');
  const yyyy = date.getFullYear();
  const mm = pad(date.getMonth() + 1);
  const dd = pad(date.getDate());
  const hh = pad(date.getHours());
  const mi = pad(date.getMinutes());
  const ss = pad(date.getSeconds());
  return `SecurityLibrary-Snapshot-${yyyy}${mm}${dd}-${hh}${mi}${ss}.sbsnap`;
}

function validatePreparedSnapshot(snapshot) {
  if (!(snapshot instanceof Uint8Array)) {
    const error = new Error('Snapshot bytes are unavailable.');
    error.code = 'ERR_EXPORT_FORMAT';
    throw error;
  }
  if (snapshot.byteLength < 56 + 16 + 32 ||
      snapshot.byteLength > SNAPSHOT_FORMAT.maximumSnapshotLength) {
    const error = new Error('Snapshot size is outside the supported evaluation range.');
    error.code = 'ERR_EXPORT_TOO_LARGE';
    throw error;
  }
  const magic = String.fromCharCode(...snapshot.subarray(0, 8));
  if (magic !== SNAPSHOT_FORMAT.magic) {
    const error = new Error('Snapshot magic is invalid.');
    error.code = 'ERR_EXPORT_FORMAT';
    throw error;
  }
  const view = new DataView(
    snapshot.buffer,
    snapshot.byteOffset,
    snapshot.byteLength
  );
  if (view.getUint16(8, false) !== SNAPSHOT_FORMAT.version ||
      view.getUint16(10, false) !== SNAPSHOT_FORMAT.algorithmId ||
      view.getUint32(12, false) !== 1) {
    const error = new Error('Snapshot profile or format metadata is unsupported.');
    error.code = 'ERR_EXPORT_FORMAT';
    throw error;
  }
  const generation = view.getBigUint64(32, false);
  const revision = view.getBigUint64(40, false);
  const databaseLength = view.getBigUint64(48, false);
  if (databaseLength < 16n ||
      databaseLength > BigInt(SNAPSHOT_FORMAT.maximumDatabaseLength) ||
      BigInt(snapshot.byteLength) !== 56n + databaseLength + 32n ||
      generation < 1n ||
      revision < 1n) {
    const error = new Error('Snapshot length or counter metadata is invalid.');
    error.code = 'ERR_EXPORT_FORMAT';
    throw error;
  }
  return {
    snapshotGeneration: Number(generation),
    dataRevision: Number(revision),
    databaseLength: Number(databaseLength),
    size: snapshot.byteLength,
    mimeType: SNAPSHOT_MIME_TYPE
  };
}

export class SnapshotFileExporter {
  constructor({
    jobManager = new FileJobManager(),
    downloadAdapter = new BrowserDownloadAdapter(),
    lifecycle = new ExportLifecycle()
  } = {}) {
    this.jobManager = jobManager;
    this.downloadAdapter = downloadAdapter;
    this.lifecycle = lifecycle;
  }

  async prepare(session, { filename = defaultSnapshotFilename(), timezone = 'local browser timezone' } = {}) {
    const job = this.jobManager.create('export');
    this.jobManager.transition(job.id, EXPORT_JOB_STATES.PREPARING);
    try {
      const sourceLifecycle = session[SNAPSHOT_EXPORT_LIFECYCLE]?.();
      if (!sourceLifecycle) {
        throw Object.assign(new Error('The export lifecycle is unavailable.'), {
          code: 'ERR_EXPORT_DATABASE_STATE'
        });
      }
      this.lifecycle.assert(session, sourceLifecycle.operationGeneration);
      if (job.state !== EXPORT_JOB_STATES.PREPARING) {
        throw Object.assign(new Error('Export job became stale.'), {
          code: 'ERR_STALE_OPERATION'
        });
      }
      const snapshot = await session.snapshot();
      const preparedLifecycle = session[SNAPSHOT_EXPORT_LIFECYCLE]?.();
      this.lifecycle.assert(session, preparedLifecycle.operationGeneration);
      const metadata = validatePreparedSnapshot(snapshot);
      const download = this.downloadAdapter.prepare(snapshot, filename);
      job.session = session;
      const lifecycle = session[SNAPSHOT_EXPORT_LIFECYCLE]?.();
      job.operationGeneration = lifecycle?.operationGeneration ?? -1;
      job.snapshot = snapshot;
      job.download = download;
      job.metadata = Object.freeze({
        ...metadata,
        timezone,
        persistentGenerationUnchanged: true
      });
      this.jobManager.transition(job.id, EXPORT_JOB_STATES.DOWNLOAD_READY);
      return {
        jobId: job.id,
        state: job.state,
        filename,
        size: download.size,
        mimeType: download.mimeType,
        metadata: job.metadata
      };
    } catch (error) {
      if (job.state !== EXPORT_JOB_STATES.CANCELLED &&
          job.state !== EXPORT_JOB_STATES.STALE) {
        this.jobManager.fail(job.id, error);
      }
      throw error;
    }
  }

  trigger(jobId) {
    const job = this.jobManager.get(jobId);
    if (job.state !== EXPORT_JOB_STATES.DOWNLOAD_READY) {
      throw Object.assign(new Error('The export is not prepared for download.'), {
        code: 'ERR_EXPORT_DOWNLOAD_STATE'
      });
    }
    this.lifecycle.assert(job.session, job.operationGeneration);
    this.downloadAdapter.trigger(job.download);
    this.jobManager.transition(jobId, EXPORT_JOB_STATES.DOWNLOAD_TRIGGERED);
    this.jobManager.releaseLock(jobId);
    this.downloadAdapter.scheduleRelease(job.download);
    return { jobId, state: EXPORT_JOB_STATES.DOWNLOAD_TRIGGERED };
  }

  cancel(jobId) {
    return this.jobManager.cancel(jobId);
  }

  release(jobId) {
    this.jobManager.release(jobId);
  }

  getStatus(jobId) {
    const job = this.jobManager.get(jobId);
    return {
      jobId: job.id,
      state: job.state,
      errorCode: job.error?.code ?? null
    };
  }

  markStale(jobId) {
    this.jobManager.stale(jobId);
  }
}
