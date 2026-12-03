import initSqlcipher from '../dist/phase0443_5/sqlcipher.mjs';
import { createPersistentDataset, openPersistentDataset } from '../src/phase0452e/persistent-session.mjs';
import { getPersistentSessionTestEngine } from '../src/phase0452e/internal-test-hooks.mjs';

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function deleteDatabase(name) {
  await new Promise((resolve, reject) => {
    const request = indexedDB.deleteDatabase(name);
    request.onsuccess = resolve;
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('Synthetic database cleanup was blocked.'));
  });
}

function uniqueName(label) {
  return `synthetic-0452g-${label}-${crypto.randomUUID()}`;
}

export async function runPhase0452gStress() {
  const module = await initSqlcipher();
  const checks = {};

  const unlockName = uniqueName('unlock');
  let session = await createPersistentDataset({
    module, databaseName: unlockName, password: 'synthetic-phase0452g-password'
  });
  try {
    await session.exec('CREATE TABLE stress (value INTEGER)');
    await session.exec('INSERT INTO stress VALUES (1)');
    await session.commit('unlock-baseline');
    await session.release();
    session = null;
    for (let run = 0; run < 5; run++) {
      const attempts = await Promise.allSettled(Array.from({ length: 5 }, () =>
        openPersistentDataset({
          module, databaseName: unlockName, password: 'synthetic-phase0452g-password'
        })));
      const winners = attempts.filter(result => result.status === 'fulfilled');
      const busy = attempts.filter(result => result.status === 'rejected' && result.reason.code === 'STORAGE_BUSY');
      try {
        assert(winners.length === 1 && busy.length === 4,
          `Unlock contention run ${run + 1} did not have exactly one winner.`);
        session = winners[0].value;
        assert((await session.query('SELECT value FROM stress'))[0].value === '1',
          'Contending unlock returned unexpected data.');
      } finally {
        await Promise.all(winners.map(result => result.value.release()));
        session = null;
      }
    }
    checks.concurrentUnlock = { status: 'PASS', runs: 5, attemptsPerRun: 5 };
  } finally {
    if (session) await session.release();
    await deleteDatabase(unlockName);
  }

  const initializeName = uniqueName('initialize');
  try {
    for (let run = 0; run < 3; run++) {
      const attempts = await Promise.allSettled(Array.from({ length: 3 }, () =>
        createPersistentDataset({
          module, databaseName: initializeName, password: 'synthetic-phase0452g-password'
        })));
      const winners = attempts.filter(result => result.status === 'fulfilled');
      const busy = attempts.filter(result => result.status === 'rejected' && result.reason.code === 'STORAGE_BUSY');
      try {
        assert(winners.length === 1 && busy.length === 2,
          `Concurrent initialization run ${run + 1} did not have exactly one winner.`);
      } finally {
        await Promise.all(winners.map(result => result.value.release()));
      }
      const state = await openPersistentDataset({
        module, databaseName: initializeName, password: 'synthetic-phase0452g-password'
      });
      await state.release();
      await deleteDatabase(initializeName);
    }
    checks.concurrentInitialization = { status: 'PASS', runs: 3, attemptsPerRun: 3 };
  } finally {
    await deleteDatabase(initializeName);
  }

  const commitName = uniqueName('commit');
  session = await createPersistentDataset({
    module, databaseName: commitName, password: 'synthetic-phase0452g-password'
  });
  try {
    await session.exec('CREATE TABLE stress (value INTEGER)');
    let commitCount = 0;
    for (let run = 0; run < 5; run++) {
      const commits = await Promise.all(Array.from({ length: 5 }, async (_, index) => {
        await session.exec('INSERT INTO stress VALUES (?)', [run * 5 + index + 1]);
        return session.commit(`stress-commit-${run + 1}-${index + 1}`);
      }));
      assert(commits.length === 5 && commits.every(result => result.confirmed),
        `Concurrent commit run ${run + 1} had an unconfirmed operation.`);
      commitCount += commits.length;
    }
    assert((await session.query('SELECT COUNT(*) AS count FROM stress'))[0].count === '25',
      'Concurrent commits lost database changes.');
    assert((await getPersistentSessionTestEngine(session).readHead('dataset')).snapshotGeneration === 26,
      'Concurrent commits did not advance the head exactly once per commit.');
    checks.concurrentCommit = { status: 'PASS', runs: 5, concurrentCallsPerRun: 5, commits: commitCount };
  } finally {
    await session.release();
    await deleteDatabase(commitName);
  }

  const reloadName = uniqueName('reload-lock');
  session = await createPersistentDataset({
    module, databaseName: reloadName, password: 'synthetic-phase0452g-password'
  });
  await session.exec('CREATE TABLE stress (value INTEGER)');
  await session.exec('INSERT INTO stress VALUES (7)');
  await session.commit('reload-lock-baseline');
  sessionStorage.setItem('phase0452g-reload-database', reloadName);
  window.phase0452gHeldSession = session;
  return {
    status: 'PASS',
    checks,
    reload: { status: 'PREPARED', remainingRuns: 3, databaseName: reloadName }
  };
}

export async function resumePhase0452gHeldLockReload() {
  const databaseName = sessionStorage.getItem('phase0452g-reload-database');
  assert(databaseName, 'Synthetic reload database name is missing.');
  assert(!window.phase0452gHeldSession, 'Reload retained an unlocked session object.');
  const module = await initSqlcipher();
  const session = await openPersistentDataset({
    module, databaseName, password: 'synthetic-phase0452g-password'
  });
  assert((await session.query('SELECT value FROM stress'))[0].value === '7',
    'Reload lost confirmed synthetic data.');
  window.phase0452gHeldSession = session;
  const remaining = Number(sessionStorage.getItem('phase0452g-reload-remaining') ?? '3') - 1;
  sessionStorage.setItem('phase0452g-reload-remaining', String(remaining));
  if (remaining === 0) {
    await session.release();
    delete window.phase0452gHeldSession;
    await deleteDatabase(databaseName);
    sessionStorage.removeItem('phase0452g-reload-database');
    sessionStorage.removeItem('phase0452g-reload-remaining');
    return { status: 'PASS', runs: 3, confirmedData: true };
  }
  return { status: 'PASS', completedRuns: 3 - remaining, remainingRuns: remaining };
}
