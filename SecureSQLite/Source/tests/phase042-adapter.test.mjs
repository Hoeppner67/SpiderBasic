import test from 'node:test';
import assert from 'node:assert/strict';
import { createAdapter } from '../src/sqlcipher-adapter.mjs';

async function waitForInitialization(adapter) {
  for (let i = 0; i < 200 && adapter.initializeStatus() === 1; i++) {
    await new Promise(resolve => setTimeout(resolve, 10));
  }
}

test('phase 0.4.2 reports initialization failure', async () => {
  const adapter = createAdapter(() => Promise.reject(new Error('synthetic initialization failure')));
  assert.equal(adapter.startInitialize(), 1);
  await waitForInitialization(adapter);
  assert.equal(adapter.initializeStatus(), 3);
  assert.match(adapter.error(), /synthetic initialization failure/);
  assert.equal(adapter.open(0, 0), 0);
  assert.match(adapter.error(), /nicht initialisiert/);
});

test('phase 0.4.2 adapter binds, navigates and rejects invalid operations', async () => {
  const adapter = createAdapter();
  assert.equal(adapter.open(0, 0), 0);
  assert.match(adapter.error(), /nicht initialisiert/);
  assert.equal(adapter.startInitialize(), 1);
  await waitForInitialization(adapter);
  assert.equal(adapter.initializeStatus(), 2, adapter.error());
  assert.equal(adapter.open(0, 1), 0);
  assert.match(adapter.error(), /puffer/);
  assert.equal(adapter.open(0, 0), 1, adapter.error());
  assert.equal(adapter.open(0, 0), 0);
  assert.match(adapter.error(), /bereits/);
  assert.equal(adapter.update(0, 'CREATE TABLE t(s TEXT, n INTEGER)'), 1, adapter.error());
  const text = `Test äöü 😀 ' " \nZeile`;
  assert.equal(adapter.setString(0, 0, text), 1);
  assert.equal(adapter.setLong(0, 1, -42), 1);
  assert.equal(adapter.update(0, 'INSERT INTO t VALUES (?, ?)'), 1, adapter.error());
  assert.equal(adapter.update(0, 'INSERT INTO t VALUES (?, ?)'), 0);
  assert.match(adapter.error(), /Parameteranzahl/);
  assert.equal(adapter.setLong(0, -1, 1), 0);
  assert.match(adapter.error(), /Parameterindex/);
  assert.equal(adapter.query(0, 'SELECT s, n, n FROM t'), 1, adapter.error());
  assert.equal(adapter.nextRow(0), 1);
  assert.equal(adapter.getString(0, 0), text);
  assert.equal(adapter.getLong(0, 1), -42);
  assert.equal(adapter.getLong(0, 2), -42);
  assert.equal(adapter.getLong(0, 3), 0);
  assert.match(adapter.error(), /Spaltenindex/);
  assert.equal(adapter.finishQuery(0), 1);
  assert.equal(adapter.getLong(0, 1), 0);
  assert.match(adapter.error(), /aktive Abfrage/);
  assert.equal(adapter.update(0, 'BEGIN'), 1);
  assert.equal(adapter.update(0, 'UPDATE t SET n = 7'), 1);
  assert.equal(adapter.update(0, 'ROLLBACK'), 1);
  assert.equal(adapter.query(0, 'SELECT n FROM t'), 1);
  assert.equal(adapter.nextRow(0), 1);
  assert.equal(adapter.getLong(0, 0), -42);
  assert.equal(adapter.finishQuery(0), 1);
  assert.equal(adapter.query(0, 'SELECT * FROM absent'), 0);
  assert.match(adapter.error(), /absent/);
  assert.equal(adapter.update(0, 'DROP TABLE t; CREATE TABLE surprise(id)'), 0);
  assert.match(adapter.error(), /eine SQL-Anweisung/);
  assert.equal(adapter.close(0), 1);
  assert.equal(adapter.isOpen(0), 0);
  assert.equal(adapter.nextRow(0), 0);
  assert.match(adapter.error(), /Datenbankkennung/);
});
