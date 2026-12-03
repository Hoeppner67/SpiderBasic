import { SNAPSHOT_EXPORT_LIFECYCLE } from '../phase0442a4/snapshot-format.mjs';

export class ExportLifecycle {
  constructor() {
    this.moduleGeneration = 1;
  }

  assert(session, recordGeneration) {
    if (!session || typeof session.snapshot !== 'function') {
      const error = new Error('The export source session is not usable.');
      error.code = 'ERR_EXPORT_SOURCE';
      throw error;
    }
    const lifecycle = session[SNAPSHOT_EXPORT_LIFECYCLE]?.();
    if (!lifecycle ||
        lifecycle.state !== 'open' ||
        lifecycle.keyState !== 'available' ||
        lifecycle.activeOperations !== 0) {
      const error = new Error('The export database lifecycle is no longer available.');
      error.code = 'ERR_EXPORT_DATABASE_STATE';
      throw error;
    }
    if (recordGeneration !== lifecycle.operationGeneration) {
      const error = new Error('The export lifecycle became stale.');
      error.code = 'ERR_STALE_OPERATION';
      throw error;
    }
  }

  invalidate() {
    this.moduleGeneration++;
  }
}
