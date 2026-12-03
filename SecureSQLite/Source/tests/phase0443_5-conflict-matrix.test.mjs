import assert from 'node:assert/strict';
import test from 'node:test';
import { FileJobManager } from '../src/phase0443_2/file-job-manager.mjs';

const operations = [
  'export',
  'import',
  'historical'
];

test('shared file operations reject every active cross-operation conflict', () => {
  for (const first of operations) {
    for (const second of operations) {
      const jobs = new FileJobManager();
      const firstJob = jobs.create(first);
      assert.equal(firstJob.operationType, first);
      assert.throws(
        () => jobs.create(second),
        error => error.code === 'ERR_FILE_OPERATION_BUSY'
      );
      jobs.release(firstJob.id);
      const secondJob = jobs.create(second);
      assert.equal(secondJob.operationType, second);
      jobs.release(secondJob.id);
    }
  }
});
