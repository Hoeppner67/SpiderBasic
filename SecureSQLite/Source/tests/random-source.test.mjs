import assert from 'node:assert/strict';
import test from 'node:test';
import { probeRandomFailure, probeRandomSource } from '../benchmarks/browser.mjs';

test('keyed and unkeyed database probes observe Emscripten random-device requests', async () => {
  const originalGetRandomValues = globalThis.crypto.getRandomValues;
  const result = await probeRandomSource();
  for (const probe of [result.unkeyedControl, result.keyedDatabase]) {
    assert.ok(probe.webCrypto.some(call => call.bytes > 0));
    assert.ok(probe.deviceReads.some(read => read.bytes > 0));
  }
  assert.equal(globalThis.crypto.getRandomValues, originalGetRandomValues);
});

test('random-source failure rejects database initialization and reports OpenSSL RAND failure', async () => {
  const original = globalThis.crypto.getRandomValues;
  const result = await probeRandomFailure();
  assert.ok(result.requests > 0);
  assert.match(result.openError, /Failed to open database/);
  assert.equal(globalThis.crypto.getRandomValues, original);
});
