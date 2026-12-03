import assert from 'node:assert/strict';
import test from 'node:test';
import { KeyManager } from '../src/phase0442a5/key-manager.mjs';

test('duplicateForHistoricalRestore rejects wrong job and source generations', () => {
  const manager = new KeyManager();
  const sourceIdentity = Object.freeze({});
  const sourceReference = manager.create(sourceIdentity);
  const status = manager.status(sourceReference);

  assert.equal(typeof manager.duplicate, 'undefined');
  assert.throws(
    () => manager.duplicateForHistoricalRestore(
      sourceReference,
      Object.freeze({}),
      null,
      status.operationGeneration
    ),
    error => error.code === 'ERR_HISTORICAL_SCOPE'
  );
  assert.throws(
    () => manager.duplicateForHistoricalRestore(
      sourceReference,
      Object.freeze({}),
      Object.freeze({}),
      status.operationGeneration + 1
    ),
    error => error.code === 'ERR_KEY_DUPLICATION'
  );
});

test('temporary historical key scope cannot transfer or be duplicated again', () => {
  const manager = new KeyManager();
  const sourceIdentity = Object.freeze({});
  const sourceReference = manager.create(sourceIdentity);
  const status = manager.status(sourceReference);
  const jobIdentity = Object.freeze({});
  const temporaryReference = manager.duplicateForHistoricalRestore(
    sourceReference,
    Object.freeze({}),
    jobIdentity,
    status.operationGeneration
  );

  assert.equal(manager.status(temporaryReference).historicalScoped, true);
  assert.equal(manager.status(temporaryReference).regularOwnership, false);
  assert.throws(
    () => manager.transfer(temporaryReference, Object.freeze({})),
    error => error.code === 'ERR_KEY_TRANSFER'
  );
  assert.throws(
    () => manager.duplicateForHistoricalRestore(
      sourceReference,
      Object.freeze({}),
      jobIdentity,
      status.operationGeneration
    ),
    error => error.code === 'ERR_HISTORICAL_SCOPE'
  );
});
