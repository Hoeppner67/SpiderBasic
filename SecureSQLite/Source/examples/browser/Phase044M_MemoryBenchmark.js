import initSqlcipher from '../../dist/phase0443_5/sqlcipher.mjs';
import { Phase0442a5Adapter } from '../../src/phase0442a5/sqlcipher-adapter.mjs';

const status = document.querySelector('#status');
const reportElement = document.querySelector('#report');
let candidateModule;
let candidateSha256;

async function sha256(bytes) {
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(hash), value =>
    value.toString(16).padStart(2, '0')).join('');
}

document.querySelector('#run').addEventListener('click', async () => {
  try {
    status.textContent = 'Benchmark läuft.';
    if (!candidateModule) {
      candidateModule = await initSqlcipher();
      const candidateUrl = new URL('../../dist/phase0443_5/sqlcipher.mjs', import.meta.url);
      const candidateBytes = await fetch(candidateUrl).then(response => response.arrayBuffer());
      const candidateHash = await crypto.subtle.digest('SHA-256', candidateBytes);
      candidateSha256 = Array.from(new Uint8Array(candidateHash), value =>
        value.toString(16).padStart(2, '0')).join('');
    }
    const payloadSize = Number(document.querySelector('#size').value);
    const adapter = new Phase0442a5Adapter(candidateModule);
    const session = await adapter.createDatabase();
    await session.exec('CREATE TABLE memory_payload(id INTEGER PRIMARY KEY, value BLOB)');
    const payload = new Uint8Array(payloadSize);
    for (let index = 0; index < payloadSize; index++) {
      payload[index] = (index * 31 + 17) & 0xff;
    }
    await session.exec('INSERT INTO memory_payload VALUES(1,?)', [payload]);
    payload.fill(0);

    const before = performance.memory ? { ...performance.memory } : null;
    const snapshotStart = performance.now();
    const snapshot = await session.snapshot();
    const snapshotMs = performance.now() - snapshotStart;
    const blobStart = performance.now();
    const blob = new Blob([snapshot], {
      type: 'application/vnd.securitylibrary.sbsnapshot'
    });
    const blobMs = performance.now() - blobStart;
    const blobSha256 = await sha256(await blob.arrayBuffer());
    const after = performance.memory ? { ...performance.memory } : null;
    await session.close();
    await session.deleteTemporaryFile();

    const origin = location.origin;
    const externalRequests = performance.getEntriesByType('resource')
      .map(entry => entry.name)
      .filter(url => {
        try { return new URL(url, location.href).origin !== origin; }
        catch { return true; }
      });
    const report = {
      phase: '0.4.4.M',
      candidateSha256,
      payloadSize,
      snapshotSize: snapshot.byteLength,
      snapshotSha256: blobSha256,
      blobSha256,
      snapshotMs,
      blobMs,
      wasmBytes: candidateModule.HEAPU8?.byteLength ?? null,
      jsHeapBefore: before,
      jsHeapAfter: after,
      memfsFiles: candidateModule.FS.readdir('/')
        .filter(name => /^phase0442a5-.*\.db$/.test(name)),
      externalRequests
    };
    snapshot.fill(0);
    reportElement.textContent = JSON.stringify(report, null, 2);
    window.phase044mReport = report;
    document.body.dataset.phase044mState = 'PASSED';
    status.textContent = 'Benchmark abgeschlossen.';
  } catch (error) {
    const report = {
      phase: '0.4.4.M',
      status: 'FAILED',
      error: error.code || String(error)
    };
    reportElement.textContent = JSON.stringify(report, null, 2);
    window.phase044mReport = report;
    document.body.dataset.phase044mState = 'FAILED';
    status.textContent = 'Benchmark fehlgeschlagen.';
  }
});

document.querySelector('#copy-report').addEventListener('click', async () => {
  await navigator.clipboard.writeText(reportElement.textContent);
  status.textContent = 'Bericht kopiert.';
});
