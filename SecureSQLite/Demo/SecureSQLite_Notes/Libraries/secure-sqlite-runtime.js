import initSqlcipher from './sqlcipher.js';
import {
  createPersistentDataset,
  inspectPersistentDataset,
  importPersistentBackup,
  openPersistentDataset,
  validatePersistentBackup
} from './persistent-session.js';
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
