import {
  SNAPSHOT_FORMAT,
  SNAPSHOT_EXPORT_LIFECYCLE
} from '../phase0442a4/snapshot-format.mjs';
import {
  FileJobManager,
  IMPORT_JOB_STATES
} from '../phase0443_2/file-job-manager.mjs';

function importError(code, message, cause) {
  const error = new Error(message, cause === undefined ? undefined : { cause });
  error.code = code;
  return error;
}

function validateHeader(bytes, totalSize) {
  if (!(bytes instanceof Uint8Array) ||
      bytes.byteLength < SNAPSHOT_FORMAT.headerLength) {
    throw importError('ERR_IMPORT_TOO_SMALL', 'The snapshot header is incomplete.');
  }
  const magic = String.fromCharCode(...bytes.subarray(0, 8));
  if (magic !== SNAPSHOT_FORMAT.magic) {
    throw importError('ERR_SNAPSHOT_FORMAT', 'Snapshot magic is invalid.');
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const version = view.getUint16(8, false);
  const algorithm = view.getUint16(10, false);
  const profile = view.getUint32(12, false);
  const generation = view.getBigUint64(32, false);
  const revision = view.getBigUint64(40, false);
  const databaseLength = view.getBigUint64(48, false);
  if (version !== SNAPSHOT_FORMAT.version) {
    throw importError('ERR_SNAPSHOT_VERSION', 'Snapshot format version is unsupported.');
  }
  if (algorithm !== SNAPSHOT_FORMAT.algorithmId) {
    throw importError('ERR_SNAPSHOT_ALGORITHM', 'Snapshot authentication algorithm is unsupported.');
  }
  if (profile !== 1) {
    throw importError('ERR_SNAPSHOT_PROFILE', 'Snapshot profile is unsupported.');
  }
  if (generation < 1n || revision < 1n ||
      generation > BigInt(Number.MAX_SAFE_INTEGER) ||
      revision > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw importError('ERR_SNAPSHOT_METADATA', 'Snapshot generation or revision is invalid.');
  }
  if (databaseLength < BigInt(SNAPSHOT_FORMAT.minimumDatabaseLength) ||
      databaseLength > BigInt(SNAPSHOT_FORMAT.maximumDatabaseLength)) {
    throw importError('ERR_SNAPSHOT_TOO_LARGE', 'Encrypted database length is outside the evaluation range.');
  }
  const expectedSize = BigInt(SNAPSHOT_FORMAT.headerLength) +
    databaseLength +
    BigInt(SNAPSHOT_FORMAT.authenticationTagLength);
  if (BigInt(totalSize) !== expectedSize) {
    throw importError(
      'ERR_SNAPSHOT_FORMAT',
      'Declared snapshot length does not match the actual file length.'
    );
  }
  return {
    formatVersion: version,
    algorithmId: algorithm,
    snapshotProfile: 'phase5',
    snapshotGeneration: Number(generation),
    dataRevision: Number(revision),
    databaseLength: Number(databaseLength)
  };
}

export class SnapshotFileImporter {
  constructor({ adapter, jobManager = new FileJobManager() } = {}) {
    if (!adapter || typeof adapter.restoreSnapshot !== 'function') {
      throw new TypeError('A Phase .5 adapter is required.');
    }
    this.adapter = adapter;
    this.jobManager = jobManager;
  }

  async importFile(sourceSession, file) {
    const job = this.jobManager.create('import');
    job.state = IMPORT_JOB_STATES.STARTED;
    try {
      if (!file || typeof file.size !== 'number') {
        throw importError('ERR_IMPORT_INPUT', 'The selected input is not a readable File.');
      }
      if (file.size === 0 ||
          file.size < SNAPSHOT_FORMAT.headerLength + SNAPSHOT_FORMAT.minimumDatabaseLength +
            SNAPSHOT_FORMAT.authenticationTagLength) {
        throw importError('ERR_IMPORT_TOO_SMALL', 'The snapshot file is too small.');
      }
      if (file.size > SNAPSHOT_FORMAT.maximumSnapshotLength) {
        throw importError('ERR_IMPORT_TOO_LARGE', 'The snapshot file exceeds the evaluation limit.');
      }
      this.jobManager.transition(job.id, IMPORT_JOB_STATES.READING_HEADER);
      if (typeof file.slice !== 'function' || typeof file.arrayBuffer !== 'function') {
        throw importError('ERR_IMPORT_INPUT', 'The selected input has no supported Blob interface.');
      }

      const headerBuffer = await file.slice(0, SNAPSHOT_FORMAT.headerLength).arrayBuffer();
      const header = new Uint8Array(headerBuffer);
      const headerMetadata = validateHeader(header, file.size);
      header.fill(0);

      this.jobManager.transition(job.id, IMPORT_JOB_STATES.READING_FILE);
      const fullBuffer = await file.arrayBuffer();
      let bytes = new Uint8Array(fullBuffer);
      validateHeader(bytes, bytes.byteLength);

      this.jobManager.transition(job.id, IMPORT_JOB_STATES.AUTHENTICATING);
      const lifecycle = sourceSession[SNAPSHOT_EXPORT_LIFECYCLE]?.();
      if (!lifecycle || lifecycle.state !== 'open') {
        throw importError('ERR_IMPORT_DATABASE_STATE', 'The source database is not open for controlled import.');
      }
      await sourceSession.close();

      this.jobManager.transition(job.id, IMPORT_JOB_STATES.CHECKING_RESTORE_POLICY);
      let restoredSession;
      try {
        restoredSession = await this.adapter.restoreSnapshot(sourceSession, bytes);
      } catch (error) {
        if (typeof sourceSession.reopen === 'function') {
          try {
            await sourceSession.reopen();
          } catch {
            // Preserve the original restore error; reopen failure is lifecycle-specific.
          }
        }
        throw error;
      }

      this.jobManager.transition(job.id, IMPORT_JOB_STATES.VERIFYING_DATABASE);
      const integrity = await restoredSession.query('PRAGMA integrity_check');
      const foreignKeys = await restoredSession.query('PRAGMA foreign_key_check');
      if (integrity.length !== 1 || integrity[0].integrity_check !== 'ok') {
        throw importError('ERR_IMPORT_INTEGRITY', 'Restored database integrity check failed.');
      }
      if (foreignKeys.length !== 0) {
        throw importError('ERR_IMPORT_FOREIGN_KEY', 'Restored database has foreign-key violations.');
      }

      this.jobManager.transition(job.id, IMPORT_JOB_STATES.COMPLETED);
      this.jobManager.releaseLock(job.id);
      job.session = restoredSession;
      job.metadata = Object.freeze(headerMetadata);
      job.bytes = bytes;
      bytes = null;
      return {
        jobId: job.id,
        state: job.state,
        session: restoredSession,
        metadata: job.metadata
      };
    } catch (error) {
      if (job.state !== IMPORT_JOB_STATES.CANCELLED &&
          job.state !== IMPORT_JOB_STATES.STALE) {
        this.jobManager.fail(job.id, error);
      }
      throw error;
    }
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
      operationType: job.operationType,
      errorCode: job.error?.code ?? null
    };
  }

  markStale(jobId) {
    this.jobManager.stale(jobId);
  }
}
