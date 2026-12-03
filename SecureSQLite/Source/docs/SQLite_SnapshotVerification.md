# Snapshot verification and restore ordering

## Verification

1. Validate the caller's typed-array view using intrinsic accessors and copy
   the bytes into an owned `ArrayBuffer`.
2. Reject a `SharedArrayBuffer`, detached/invalid view, undersized input,
   oversized input, invalid magic, unknown version/algorithm, nonzero flags,
   invalid counters, and any mismatch between declared and actual length.
3. Derive the snapshot HMAC key through the KeyManager and verify the tag
   over the exact header plus encrypted database bytes.
4. On failure, wipe the parsed owned snapshot and metadata copies and return
   an explicit error. Do not write, open, or transfer a database.

## Restore

After verification succeeds, the adapter writes the authenticated encrypted
database bytes to a newly allocated WASM filesystem path, opens it with
SQLCipher, applies the existing DEK and authorizer, and checks database
integrity. Evaluation metadata is accepted only for the successful target.
The KeyManager reference transfers from the closed source to the target
after these steps; the source becomes permanently transferred.

If opening or validation fails, cleanup is restricted to files owned by the
restore attempt. The source remains usable only if the key is still available
and cleanup succeeds; otherwise the operation fails closed.

The `snapshot()` API is gated on the adapter's existing eligibility checks:
exclusive managed connection, acceptable journal state, no active
transaction/statement or unsupported attachments, clean sidecar state, and
successful integrity checks. It does not implicitly commit or roll back an
active transaction.

## Security boundary

HMAC provides integrity/authenticity relative to possession of the DEK; it
does not add encryption and does not prevent replay of a complete older
snapshot. The binary format and its limitations are specified in
[SQLite_SnapshotFormat.md](SQLite_SnapshotFormat.md) and
[SQLite_SnapshotThreatModel.md](SQLite_SnapshotThreatModel.md).

