# Phase 0.4.4.2a.3b – Key and Database Lifecycle

## KeyManager states

The KeyManager record starts `available`. Scoped operations increment an
operation generation and temporarily mark it `in-use`; completion restores
`available` only if the generation is still current. Release changes the
record to `releasing`, advances the generation, drains active operations, and
then wipes and marks it `released`. An unrecoverable cleanup or module failure
marks it `error`; released, transferred, poisoned, and stale records cannot be
reactivated.

Key adoption validates the genuine typed-array storage and copies the key.
Release owns and wipes its internal copy; callers do not receive a general key
callback. Random DEKs come directly from Web Crypto.

## Managed database states

```text
opening -> open -> closing -> closed
                     |           |
                     |           +-> opening -> open  (explicit reopen)
                     |
                     +-> releasing -> released

closed -> transferring -> transferred
     \          |
      \         +-> error if ownership/cleanup cannot be proven safe
       +-> error on unrecoverable module or close failure
```

The state transition is paired with an operation generation. After an
asynchronous boundary, the continuation checks both state and generation
before publishing a handle or changing ownership. A conflicting close,
release, reopen, or transfer is rejected instead of running against stale
state. Module-level WASM failure poisons every adapter sharing that module
instance.

## Snapshot restore and exclusive transfer

1. A source must be closed, retain an available key reference, and have no
   active operation. Snapshot eligibility also requires one managed
   connection, an accepted journal mode, no active transaction or statement,
   an allowed attachment layout, clean sidecar state, and successful integrity
   checks.
2. The source enters `transferring` and advances its operation generation.
   The restore path validates the snapshot's actual typed-array length and
   creates/verifies the target without disturbing a caller's active
   transaction.
3. Only after target open, key verification, authorizer setup, and integrity
   validation succeed does the KeyManager reference transfer atomically. The
   source becomes permanently `transferred`; it cannot reopen or restore a
   second target.
4. On failure, target resources are closed and only files proven to be owned
   by this attempt may be removed. The source may return to `closed` only if
   it still owns a valid key reference and cleanup completed; otherwise it
   fails closed in `error`.

## Release and file ownership

Release advances the state/generation before awaiting any close or key drain.
Each continuation rechecks those values before releasing key material,
unregistering handles, or deleting a file. File deletion additionally requires
that the adapter owns the path and no other managed connection is using it.
Module-wide tracking prevents two adapters from treating a shared path as
private.

The C bridge allows one raw-key application and one authorizer installation
per managed handle. It allocates registry memory before opening SQLite and
rejects invalid handles. WASM key-transfer cleanup validates pointer bounds
and wipes through the current memory view, including after memory growth.

## Regression coverage

L01-L04 cover transfer exclusivity and close/release/reopen races; S01-S04
cover shared connections, WAL, active transactions, and shared module
poisoning; F01-F02 cover file preservation and managed C-handle rules. All
passed in the focused Edge and integrated Chromium runs. See the detailed
[acceptance matrix](Phase0442a3b_AcceptanceMatrix.md).
