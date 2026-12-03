// bridge.js
// Copyright (c) 2026 Thorsten Hoeppner
// SpiderBasic Module License (SBML) 1.0
// SPDX-License-Identifier: LicenseRef-SBML-1.0
// Commercial and non-commercial use permitted; standalone resale prohibited.
// See LICENSE for full terms. Contact: Thorsten.Hoeppner@mailbox.org

(() => {
  const events = [];
  window.Phase00Bridge = {
    number: value => value * 2,
    text: value => value + " ✓",
    startAsync: () => Promise.resolve().then(() => events.push(17, 18)),
    next: () => events.shift() || 0,
    recordSync: (number, text) => {
      document.documentElement.dataset.phase00Sync = JSON.stringify([number, text]);
    },
    recordEvent: event => {
      const root = document.documentElement;
      root.dataset.phase00Events = (root.dataset.phase00Events || "") + event + ",";
    }
  };
})();
