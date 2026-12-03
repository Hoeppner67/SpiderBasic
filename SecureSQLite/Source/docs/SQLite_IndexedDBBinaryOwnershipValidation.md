# Phase 0.4.5.2b – Binary ownership validation

Direct browser checks used synthetic snapshot-shaped byte arrays.

| Input / behavior | Result | Status |
|---|---|---|
| Ordinary `Uint8Array` round trip | Exact bytes persisted | PASS |
| View with `byteOffset = 19` into a larger backing buffer | Intended view bytes only; sentinel bytes excluded | PASS |
| Caller mutation immediately after API call | Persisted bytes remain the pre-mutation copy | PASS |
| Mutation while asynchronous commit is pending | Persisted bytes remain the owned copy | PASS |
| Detached `ArrayBuffer` view | Rejected as `STORAGE_SNAPSHOT_INVALID` | PASS |
| `Uint8ClampedArray`, `DataView`, and ordinary array | Rejected as `STORAGE_SNAPSHOT_INVALID` | PASS |
| Oversize input | Rejected as `STORAGE_SNAPSHOT_INVALID` | PASS |
| `SharedArrayBuffer` | BLOCKED | The tested browser context did not expose `SharedArrayBuffer`. |

`initializeDataset` and `commitSnapshot` now clone bytes before their first
`await`. The browser test app currently has a faulty view fixture: its
asynchronous commit helper constructs a new array rather than passing the view
being asserted. Therefore that app case is not evidence; the PASS results above
refer to separate direct browser checks. The fixture correction could not be
applied in this run.

See `Phase0452b_CodeReview.md` and the machine-readable evidence summary.
