import initSqlcipher from '../dist/phase0442a5/sqlcipher.mjs';
import { runConsolidatedIntegration } from '../src/phase0442a6/index.mjs';

const reportElement = document.querySelector('#report');
const statusElement = document.querySelector('#status');
const candidateUrl = new URL('../dist/phase0442a5/sqlcipher.mjs', import.meta.url);
const reloadProbeRequested = sessionStorage.getItem('phase0442a6-reload-probe') === '1';
let report;

function render() {
  reportElement.textContent = JSON.stringify(report, null, 2);
  window.phase0442a6Report = report;
  document.body.dataset.phase0442a6State =
    report.summary?.failed === 0 ? 'PASSED' : 'FAILED';
}

async function main() {
  statusElement.textContent = 'Kandidat-Bundle und WASM werden geprüft.';
  const response = await fetch(candidateUrl);
  if (!response.ok) throw new Error(`Kandidat-Bundle konnte nicht gelesen werden: ${response.status}.`);
  const bytes = await response.arrayBuffer();
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  const sha256 = Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, '0')).join('');
  let moduleAtBoot;
  let managedDatabaseFilesAtBoot;
  const initializeCandidate = async () => {
    moduleAtBoot = await initSqlcipher();
    managedDatabaseFilesAtBoot = moduleAtBoot.FS.readdir('/')
      .filter(name => /^phase0442a5-.*\.db$/.test(name))
      .length;
    return moduleAtBoot;
  };
  report = await runConsolidatedIntegration(initializeCandidate, {
    url: candidateUrl.href,
    sha256
  });
  if (reloadProbeRequested) {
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
    if (!passed) report.summary.failed++;
    else report.summary.passed++;
    sessionStorage.removeItem('phase0442a6-reload-probe');
  }
  const origin = location.origin;
  report.externalRequests = performance.getEntriesByType('resource')
    .map(entry => entry.name)
    .filter(url => {
      try {
        return new URL(url, location.href).origin !== origin;
      } catch {
        return true;
      }
    });
  report.completedAt = new Date().toISOString();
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
  statusElement.textContent = report.summary.failed === 0
    ? 'Konsolidierter Browserlauf abgeschlossen.'
    : 'Konsolidierter Browserlauf mit Fehlern abgeschlossen.';
  render();
}

document.querySelector('#copy-report').addEventListener('click', async () => {
  const message = document.querySelector('#copy-status');
  try {
    await navigator.clipboard.writeText(reportElement.textContent);
    message.textContent = 'Bericht kopiert.';
  } catch (error) {
    message.textContent = `Kopieren fehlgeschlagen: ${error.message || error}`;
  }
});

main().catch(error => {
  report = {
    phase: '0.4.4.2a.6',
    candidatePhase: '0.4.4.2a.5',
    candidateUrl: candidateUrl.href,
    completedAt: new Date().toISOString(),
    checks: [],
    summary: { passed: 0, failed: 1, skipped: 0 },
    fatalError: String(error?.message || error)
  };
  statusElement.textContent = 'Konsolidierter Browserlauf fehlgeschlagen.';
  render();
});
