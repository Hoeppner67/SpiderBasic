import assert from 'node:assert/strict';
import test from 'node:test';

class TestElement {
  constructor() {
    this.children = [];
    this.listeners = {};
    this.disabled = false;
    this.textContent = '';
  }

  addEventListener(name, callback) {
    this.listeners[name] = callback;
  }

  append(child) {
    this.children.push(child);
  }

  replaceChildren() {
    this.children = [];
  }

  click() {}
}

test('browser test flow passes under Node DOM shim, including local export/import', async () => {
  const ids = [
    '#initialize', '#run-tests', '#export', '#import-file', '#copy-report',
    '#init-status', '#versions', '#summary', '#results'
  ];
  const elements = Object.fromEntries(ids.map(id => [id, new TestElement()]));
  let exportedBlob;
  const originalCreateObjectURL = URL.createObjectURL;
  const originalRevokeObjectURL = URL.revokeObjectURL;

  globalThis.document = {
    querySelector: selector => elements[selector],
    createElement: () => new TestElement()
  };
  globalThis.window = { prompt: () => 'Phase041 synthetic test password' };
  URL.createObjectURL = blob => {
    exportedBlob = blob;
    return 'blob:sqlcipher-test';
  };
  URL.revokeObjectURL = () => {};

  try {
    await import('../src/browser-test.js?browser-flow');
    await elements['#initialize'].listeners.click();
    await elements['#run-tests'].listeners.click();

    let rows = elements['#results'].children.map(row =>
      row.children.map(cell => cell.textContent));
    const failed = rows.filter(row => row[3] === 'FEHLGESCHLAGEN');
    assert.deepEqual(failed, []);
    for (const id of ['I-02', 'X-03', 'W-01', 'E-02', 'X-04']) {
      assert.equal(rows.find(row => row[0] === id)?.[3], 'BESTANDEN', `${id} must pass`);
    }

    elements['#export'].listeners.click();
    assert.ok(exportedBlob instanceof Blob);
    await elements['#import-file'].listeners.change({
      target: {
        files: [{ arrayBuffer: () => exportedBlob.arrayBuffer() }],
        value: 'synthetic.db'
      }
    });
    await new Promise(resolve => setTimeout(resolve, 0));

    rows = elements['#results'].children.map(row =>
      row.children.map(cell => cell.textContent));
    const importResult = rows.find(row => row[0] === 'X-02');
    assert.equal(importResult?.[3], 'BESTANDEN');
  } finally {
    URL.createObjectURL = originalCreateObjectURL;
    URL.revokeObjectURL = originalRevokeObjectURL;
  }
});
