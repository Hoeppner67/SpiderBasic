# Phase 0.4.4.2a.3b – Code Review

## Scope and conclusion

This review covers the isolated evaluation candidate under
`evaluation/sqlcipher-wasm`. It is a code review of the `.3b` changes, not an
independent security audit or production approval. The candidate preserves
vendor files, the legacy implementation, and the public SpiderBasic interface.

The targeted ownership, lifecycle, snapshot, and C/WASM boundary regressions
are addressed by the changes and passed the focused browser tests in both
integrated Chromium 150 and Microsoft Edge 158.

## Reviewed findings and disposition

| Area | Finding addressed | Disposition and evidence |
|---|---|---|
| Key adoption | Caller-controlled typed-array behavior could undermine length checks or copying. | Adoption and raw-key transfer use typed-array intrinsic operations, validate the actual backing data, and copy key bytes. Focused KeyManager tests pass. |
| Key transfer | Snapshot restore could leave a source able to reuse a key reference, or permit more than one successful restore. | Transfer is exclusive and finalized only after the target is opened and verified. The source becomes permanently `transferred`; L01/L02 pass, including malformed snapshot rejection. |
| Lifecycle races | Concurrent close/release/reopen operations could act on stale connection state. | State transitions and operation generations reject conflicting work and stale continuations. L03/L04 pass. |
| Snapshot consistency | A copied database file is not a safe snapshot with shared handles, active statements/transactions, WAL, or auxiliary database state. | Snapshot requires the managed single-connection layout, a safe journal mode, no active transaction/statements or unsupported attachments, clean sidecar state, and integrity checks. S01-S03 and the snapshot regression pass. |
| File ownership | Cleanup could remove a file another adapter or connection owns. | Module-wide connection and file records gate deletion on ownership and active use. Tests verify existing files survive rejected opens and snapshot attempts. |
| Shared WASM failure | A WASM boundary failure could leave sibling adapters using a poisoned module instance. | Failure state is shared per module instance and blocks sibling operations. S04 passes. |
| C handles | Reapplying raw keys or replacing an authorizer could mutate an already managed handle; registration allocation could fail after open. | Handle registration is allocated before opening, key application and authorizer installation are one-shot, and invalid handles are rejected. F02 passes. |
| WASM memory boundary | Invalid pointers, exceptions, or memory growth could leave key bytes unwiped or access an invalid view. | Bounds are checked, cleanup is guarded, and wiping uses the current heap view after memory growth. Unit and browser transfer tests pass. |

## Verification

- `npm.cmd test`: 25 passed, 0 failed.
- Focused `.3b` browser probe: 15/15 in integrated Chromium 150 and 15/15
  in Edge 158.
- Edge regressions: core 18/18; snapshot 12 passed with one documented
  expected limitation and no failures; SpiderBasic main suite 134/134.
- Reproducible build: bridge object and module hashes match across two builds.
- External browser requests: none.

The detailed test records are linked from
[Phase0442a3b_Report.md](Phase0442a3b_Report.md).

## Remaining boundaries

- This review does not certify cryptographic design, supply-chain provenance,
  browser hardening, or production suitability.
- Anti-rollback remains an explicit limitation of the snapshot work.
- Production use and Phase 0.4.4.2a.4 remain blocked pending explicit approval.

