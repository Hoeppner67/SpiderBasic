# SecureSQLite 0.9.0-rc.1

This is an isolated release candidate for synthetic data only. It is not
production-approved.

## Read-only Inspect API

`StartInspect(DatabaseName)` checks the IndexedDB namespace without a
passphrase, key derivation, or SQLite decryption. Successful jobs report
`EMPTY`, `PRESENT`, or `INCOMPLETE`; storage and unsupported-schema errors
remain failed jobs with their specific error codes. The result is a structural,
point-in-time observation, not password authentication, a usability guarantee,
or a reservation. Creation still relies on conflict checks and atomic writes.

SecureSQLite_Notes uses this API at startup instead of attempting a random
password-based open.

## Runtime and dependencies

- SQLCipher 4.20.0 community
- SQLite 3.54.1
- OpenSSL provider 3.5.9
- SpiderBasic 4.00 required for compiling SpiderBasic applications
- Microsoft Edge is the reference browser

The official OpenSSL downloads page still listed 3.5.9 as the current 3.5
release when checked on 2026-12-01. The announced 3.5.10 update was not yet
available at that check; this RC therefore records the dependency update as
pending. See `SQLCipher_Dependencies.md` and `SQLCipher_SecurityAssessment.md`.

The release package includes the SQLCipher and OpenSSL license texts and
verifies the SQLCipher JavaScript and embedded WebAssembly hashes.

## Scope and limitations

This RC is for isolated development and synthetic test data. It does not grant
production approval, provide anti-rollback protection, or establish that a
structurally present database can be decrypted. See the included API,
dependency, security, and test documentation for exact evidence and limits.
