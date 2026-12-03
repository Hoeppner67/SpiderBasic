import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import initSqlcipher from '../dist/phase0442a5/sqlcipher.mjs';
import { runConsolidatedIntegration } from '../src/phase0442a6/index.mjs';

test('consolidated Phase .6 integration flow uses the Phase .5 candidate end to end', async () => {
  const candidatePath = new URL('../dist/phase0442a5/sqlcipher.mjs', import.meta.url);
  const candidateBytes = await readFile(candidatePath);
  const artifact = {
    url: 'dist/phase0442a5/sqlcipher.mjs',
    sha256: createHash('sha256').update(candidateBytes).digest('hex')
  };
  const report = await runConsolidatedIntegration(initSqlcipher, artifact);

  assert.equal(report.phase, '0.4.4.2a.6');
  assert.equal(report.candidatePhase, '0.4.4.2a.5');
  assert.equal(report.summary.passed, 9);
  assert.equal(report.summary.failed, 0);
  assert.equal(report.summary.skipped, 0);
  assert.equal(report.runtime.sqlite, '3.54.1');
  assert.equal(report.runtime.sqlcipher, '4.20.0 community');
  assert.equal(report.runtime.wasmTestFaultExportPresent, false);
  assert.ok(report.checks.every(check => check.status === 'PASSED'));
});
