# Phase 0.4.5.2b – Commit resolution validation

Synthetic browser tests exercised these outcomes in integrated Chromium:

| Scenario | Observed result | Status |
|---|---|---|
| Commit transaction succeeds | `Commit_Confirmed` | PASS |
| Completion handling suppressed after the commit is persisted | Resolution returns `Commit_Confirmed` | PASS |
| Operation ID missing | Input rejected with `STORAGE_SCHEMA_INVALID` | PASS |
| Operation ID has no record | `Commit_Unknown` | PASS |
| Commit history pruned | `Commit_Unknown`, not `NotCommitted` | PASS |
| Persisted commit metadata is inconsistent | `Commit_Unknown` | PASS |
| Persistent dataset head is regressed behind its commit record | `Commit_Unknown` | PASS |
| Stale compare-and-swap | `STORAGE_CONFLICT` | PASS |
| Same operation ID and same bytes/metadata | Idempotent reuse | PASS |
| Same operation ID with different bytes | `STORAGE_CONFLICT` | PASS |

The regression for a commit record ahead of a deliberately regressed persistent
head was run against a freshly reloaded module and a new synthetic database.
It returned `Commit_Unknown`; a previous cached module had returned
`Commit_Confirmed`, which is why the reload was required for this check.

Resolution is conservative: absent history is not proof of non-commit, and an
inconsistent or regressed head cannot be overridden by a matching historical
snapshot. Unknown must not trigger an automatic retry. A caller must preserve
the operation ID and resolve explicitly or surface uncertainty.

Environment: integrated Chromium, not Edge. See the machine-readable evidence
summary at `tests/phase0452b-evidence-summary.json`.
