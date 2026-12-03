import { probeRandomFailure, probeRandomSource, runBrowserBenchmark } from './browser.mjs';

const run = document.querySelector('#run');
const copy = document.querySelector('#copy');
const status = document.querySelector('#status');
const result = document.querySelector('#result');

run.addEventListener('click', async () => {
  run.disabled = true;
  copy.disabled = true;
  result.textContent = '';
  try {
    status.textContent = 'Zufallsquellenprobe läuft …';
    const randomSource = await probeRandomSource();
    const randomFailure = await probeRandomFailure();
    const benchmark = await runBrowserBenchmark(name => { status.textContent = `Messung: ${name}`; });
    result.textContent = JSON.stringify({ randomSource, randomFailure, benchmark }, null, 2);
    status.textContent = 'Abgeschlossen.';
    copy.disabled = false;
  } catch (error) {
    status.textContent = `Fehlgeschlagen: ${error instanceof Error ? error.message : String(error)}`;
    console.error(error);
  } finally {
    run.disabled = false;
  }
});

copy.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(result.textContent);
    status.textContent = 'Ergebnis in die Zwischenablage kopiert.';
  } catch (error) {
    status.textContent = `Kopieren fehlgeschlagen: ${error instanceof Error ? error.message : String(error)}`;
    console.error(error);
  }
});
