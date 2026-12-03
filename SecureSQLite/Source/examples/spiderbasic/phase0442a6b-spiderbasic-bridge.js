(function () {
  'use strict';

  const scriptUrl = document.currentScript?.src;
  const jobs = new Map();
  let nextJob = 1;

  function setResult(job, report, status) {
    job.report = JSON.stringify(report);
    job.status = status;
    const element = document.querySelector('#report');
    if (element) element.textContent = job.report;
  }

  async function run(job) {
    const marker = 'phase0442a6b-reload-probe';
    const reloadRequested = sessionStorage.getItem(marker) === '1';
    const candidateUrl = new URL('../../dist/phase0442a5/sqlcipher.mjs', scriptUrl);
    try {
      if (!scriptUrl) throw new Error('SpiderBasic bridge has no script URL.');
      const [candidate, scenario] = await Promise.all([
        import(candidateUrl.href),
        import(new URL('../../src/phase0442a6/index.mjs', scriptUrl).href)
      ]);
      const response = await fetch(candidateUrl);
      if (!response.ok) throw new Error(`Candidate bundle could not be read: ${response.status}.`);
      const candidateBytes = await response.arrayBuffer();
      const digest = await crypto.subtle.digest('SHA-256', candidateBytes);
      const sha256 = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
      let moduleAtBoot;
      let managedDatabaseFilesAtBoot;
      const initializeCandidate = async () => {
        moduleAtBoot = await candidate.default();
        managedDatabaseFilesAtBoot = moduleAtBoot.FS.readdir('/')
          .filter(name => /^phase0442a5-.*\.db$/.test(name))
          .length;
        return moduleAtBoot;
      };
      const report = await scenario.runConsolidatedIntegration(initializeCandidate, {
        url: candidateUrl.href,
        sha256,
        initiatedBy: 'SpiderBasic 4.00 application'
      });
      report.phase = '0.4.4.2a.6b';
      report.initiatedBy = 'SpiderBasic 4.00 application';
      if (reloadRequested) {
        const passed =
          managedDatabaseFilesAtBoot === 0 &&
          report.runtime.initialActiveKeyCount === 0 &&
          report.runtime.finalActiveKeyCount === 0 &&
          report.runtime.finalManagedDatabaseFiles === 0;
        report.reloadProbe = {
          pageReloaded: true,
          storageArchitecture: 'Emscripten MEMFS (volatile per page context)',
          managedDatabaseFilesAtBoot,
          activeKeysAtAdapterBoot: report.runtime.initialActiveKeyCount,
          activeKeysAfterScenarioCleanup: report.runtime.finalActiveKeyCount,
          managedDatabaseFilesAfterCleanup: report.runtime.finalManagedDatabaseFiles,
          priorKeyStateReactivated: false,
          expectedDurablePersistence: false
        };
        report.checks.push({
          id: 'R01',
          description: 'Page reload starts with a fresh MEMFS and no reactivated key state',
          status: passed ? 'PASSED' : 'FAILED',
          detail: report.reloadProbe
        });
        if (passed) report.summary.passed++;
        else report.summary.failed++;
        sessionStorage.removeItem(marker);
      }
      report.externalRequests = performance.getEntriesByType('resource')
        .map(entry => entry.name)
        .filter(url => {
          try {
            return new URL(url, location.href).origin !== location.origin;
          } catch {
            return true;
          }
        });
      report.summary.externalRequests = report.externalRequests.length;
      if (report.externalRequests.length !== 0) {
        report.summary.failed++;
        report.checks.push({
          id: 'N01',
          description: 'No external runtime requests',
          status: 'FAILED',
          error: `Unexpected external resource count ${report.externalRequests.length}.`
        });
      }
      report.completedAt = new Date().toISOString();
      setResult(job, report, 2);
    } catch (error) {
      setResult(job, {
        phase: '0.4.4.2a.6b',
        initiatedBy: 'SpiderBasic 4.00 application',
        completedAt: new Date().toISOString(),
        checks: [],
        summary: { passed: 0, failed: 1, skipped: 0 },
        fatalError: String(error?.message || error)
      }, 3);
    }
  }

  globalThis.SQLCipherPhase0442a6bSpiderBasicBridge = Object.freeze({
    start() {
      const id = nextJob++;
      const job = { status: 1, report: '' };
      jobs.set(id, job);
      run(job);
      return id;
    },
    status(id) {
      const job = jobs.get(id);
      if (!job) throw new Error('UNKNOWN_BRIDGE_JOB');
      return job.status;
    },
    report(id) {
      const job = jobs.get(id);
      if (!job) throw new Error('UNKNOWN_BRIDGE_JOB');
      return job.report;
    },
    finish(id) {
      if (!jobs.delete(id)) throw new Error('UNKNOWN_BRIDGE_JOB');
    }
  });
}());
