import initSqlcipher from '../../dist/phase0443_5/sqlcipher.mjs';
import {
  createPersistentDataset,
  inspectPersistentDataset,
  importPersistentBackup,
  openPersistentDataset,
  validatePersistentBackup
} from '../phase0452e/persistent-session.mjs';
import { createSecureSQLiteCore } from './secure-sqlite-core.mjs';

export function createRuntime({ testMode = false } = {}) {
  return createSecureSQLiteCore({
    initializeModule: () => initSqlcipher(),
    testMode,
    persistence: Object.freeze({
      createPersistentDataset,
      inspectPersistentDataset,
      openPersistentDataset,
      validatePersistentBackup,
      importPersistentBackup
    })
  });
}
