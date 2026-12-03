(function () {
  'use strict';

  const jobs = new Map();
  let nextJob = 1;

  globalThis.SQLCipherPhase042BridgeProbe = Object.freeze({
    answer: () => 42,
    add: (a, b) => a + b,
    echo: value => value,
    fail: () => { throw new Error('BRIDGE_TEST_EXCEPTION'); },
    startPromise: shouldFail => {
      const id = nextJob++;
      const job = { status: 1, value: '' };
      jobs.set(id, job);
      new Promise((resolve, reject) => {
        setTimeout(() => shouldFail ? reject(new Error('PROMISE_TEST_EXCEPTION')) : resolve('Promise äöü 😀'), 50);
      }).then(value => {
        job.value = value;
        job.status = 2;
      }, error => {
        job.value = error.message;
        job.status = 3;
      });
      return id;
    },
    status: id => {
      if (!jobs.has(id)) throw new Error('UNKNOWN_BRIDGE_JOB');
      return jobs.get(id).status;
    },
    value: id => {
      if (!jobs.has(id)) throw new Error('UNKNOWN_BRIDGE_JOB');
      return jobs.get(id).value;
    },
    finish: id => {
      if (!jobs.delete(id)) throw new Error('UNKNOWN_BRIDGE_JOB');
    }
  });
}());
