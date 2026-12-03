import initSqlcipher from '../../dist/phase0443_5/sqlcipher.js';
import {
  createPersistentDataset,
  inspectPersistentDataset,
  importPersistentBackup,
  openPersistentDataset,
  validatePersistentBackup
} from '../phase0452e/persistent-session.js';
import { createSecureSQLiteCore } from './secure-sqlite-core.js';

export function createRuntime() {
  return createSecureSQLiteCore({
    initializeModule: () => initSqlcipher(),
    persistence: Object.freeze({
      createPersistentDataset,
      inspectPersistentDataset,
      openPersistentDataset,
      validatePersistentBackup,
      importPersistentBackup
    })
  });
}
