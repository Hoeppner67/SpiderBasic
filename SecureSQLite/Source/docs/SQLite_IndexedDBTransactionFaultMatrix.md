# Phase 0.4.5.2b – IndexedDB transaction fault matrix

Scope: synthetic data only. Results below are from direct IndexedDB browser
tests in integrated VS Code Chromium; they are not Edge results. Each injected
abort was followed by a new engine/connection and persistent-store inspection.

| Transaction | Injected point | Persistent postcondition | Status |
|---|---|---|---|
| Initialization | After dataset put | `Empty`; no dataset, snapshot, or commit | PASS |
| Initialization | After snapshot put | `Empty`; no dataset, snapshot, or commit | PASS |
| Initialization | After commit put | `Empty`; no dataset, snapshot, or commit | PASS |
| Initialization | Before completion | `Empty`; no dataset, snapshot, or commit | PASS |
| Commit | Before head read | Previous head and retained snapshots unchanged | PASS |
| Commit | After head read | Previous head and retained snapshots unchanged | PASS |
| Commit | After CAS validation | Previous head and retained snapshots unchanged | PASS |
| Commit | After snapshot put | Previous head and retained snapshots unchanged | PASS |
| Commit | After commit-record put | Previous head and retained snapshots unchanged | PASS |
| Commit | After head update | Previous head and retained snapshots unchanged | PASS |
| Commit | After oldest-snapshot delete | Previous head and retained snapshots unchanged | PASS |
| Commit | Before transaction completion | Previous head and retained snapshots unchanged | PASS |

All commit aborts returned `STORAGE_TRANSACTION_ABORTED`. A separate injected
quota failure returned `STORAGE_QUOTA_EXCEEDED`; after reopening, the prior
head remained at generation 1 and no new snapshot was present. A real browser
quota exhaustion was not attempted and remains BLOCKED.

The test hook is held in the internal WeakMap registry in
`src/phase0452/internal-test-hooks.mjs`; it is not constructor configuration
or a public SpiderBasic export. The new browser suite's abort cases are useful
for reproduction, but its ownership case has a fixture defect documented in
`Phase0452b_CodeReview.md`; do not treat that ownership result as evidence.

Full status detail: `Phase0452b_AcceptanceMatrix.md`.
