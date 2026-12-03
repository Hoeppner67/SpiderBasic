# Phase 0.4.5.2b – Code review

Review scope: `src/phase0452/indexeddb-storage-engine.mjs`,
`src/phase0452/internal-test-hooks.mjs`, the validation page, and the Edge
runner. This is a focused implementation review, not a production security
approval.

| Finding | Cause / reproduction | Impact / severity | Fix or disposition | Regression |
|---|---|---|---|---|
| Caller-owned bytes could change during async setup/commit | Start operation with a view, mutate its backing bytes before IndexedDB write | Persisted bytes could differ from the authenticated input; High | Copy to an owned `Uint8Array` before the first `await` in `initializeDataset` and `commitSnapshot` | Direct browser mutation-before-return and during-async checks |
| Init operation-ID reuse could accept an unrelated existing operation | Reuse an ID without confirming persisted snapshot bytes | Idempotency ambiguity; High | Resolve existing op and compare confirmed bytes; mismatch is conflict | Same bytes idempotent; different bytes conflict |
| `commitSnapshot` did not validate the identity field | Invalid/missing identity could enter commit path | Cross-dataset confusion; High | Require a non-empty string identity before async work | Node/browser input validation |
| Late open success after `onblocked` could leak a connection | A blocked open request may later succeed after its promise has rejected | Upgrade blockage / resource leak; Medium | Close `request.result` when success arrives after settlement | Blocked upgrade followed by version upgrade |
| Retention failure could be hidden after commit | Commit succeeded but post-commit pruning rejected | Caller could mistake incomplete lifecycle for clean success; Medium | Re-resolve commit and return explicit `retentionWarning`, or surface unknown | Commit resolution and retention checks |
| Historical commit could be confirmed despite a regressed head | A historical snapshot alone was treated as enough evidence | False confirmation after inconsistent persistent state; High | Require a valid current head and classify a commit ahead of it as `Commit_Unknown` | Fresh-module browser test: regressed head returns `Commit_Unknown` |
| Browser view-ownership fixture does not test the supplied view | `validateBinaryOwnership` calls `commitNext`, which creates another snapshot instead of committing `view.bytes` | The app case is invalid evidence; Medium | Fix was denied in this run; direct view test was performed separately | Direct browser offset/sentinel test; app fixture remains open |
| Edge process lifecycle was not established | Launcher exited while browser process behavior was ambiguous | Restart/crash conclusions unavailable; High | Mark Edge restart/crash BLOCKED; transfer to 0.4.5.6 | No process-kill regression; do not claim crash safety |

Additional invariants checked in code: one readwrite transaction covers snapshot,
commit record, head update, and snapshot retention; CAS compares expected head
generation/revisions; operation resolution distinguishes missing history from
confirmed non-commit; injected hooks are held in a private WeakMap module and
not exposed on the public engine constructor.

Important boundary: `authenticated: true` is a caller assertion, not
cryptographic verification performed by this storage engine. The isolated
engine must only receive bytes authenticated by its future integration layer.
The prototype has no production approval, key-package integration, or external
anti-rollback anchor.
