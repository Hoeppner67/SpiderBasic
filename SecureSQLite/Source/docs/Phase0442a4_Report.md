# Phase 0.4.4.2a.4 - Snapshot Authentication Report

## Outcome

The isolated candidate now wraps the full encrypted SQLCipher database file
in a strict binary format authenticated with HKDF-SHA-256 and HMAC-SHA-256.
Restore authenticates the snapshot before writing any database bytes to WASM
FS or opening SQLCipher. All work and test data remain in the evaluation
project.

**Status:** isolated synthetic-data evaluation only. This is not a production
release or security certification. Phase 0.4.4.2a.5 remains blocked pending
explicit approval.

## Format and cryptographic parameters

- Magic: `SBSNAUTH`; format version 1; algorithm identifier 1.
- Header: 56 bytes, including zero flags, 16-byte database identity, and
  big-endian 64-bit generation, revision, and encrypted-file length.
- Payload: complete SQLCipher file. HMAC input is header plus payload.
- Tag: 32-byte HMAC-SHA-256, excluded from its own input.
- KDF: HKDF-SHA-256 from the existing 32-byte DEK, using a 32-byte zero salt
  and UTF-8 info `SecurityLibrary/v1/snapshot-authentication/hmac-sha256`.
- Derived HMAC key: 256-bit, non-exportable Web Crypto `CryptoKey`.
- Maximum encrypted database: 72 MiB; maximum snapshot: 75,497,560 bytes.

Generation and revision are evaluation metadata, not transactional SQLite
counters. The random database identity is authenticated but not bound to an
SQLite record. An older valid snapshot is accepted: anti-rollback protection
is explicitly not provided.

## Candidate identity

| Item | Value |
|---|---|
| SQLCipher | 4.20.0 community |
| SQLite | 3.54.1 |
| OpenSSL build | 3.5.9 |
| OpenSSL runtime probe | Not available; the stabilized bridge exports no runtime version |
| Candidate bundle | `dist/phase0442a3/sqlcipher.mjs`, 3,995,395 bytes |
| Candidate SHA-256 | `c6b2e6ca03dd2ac48afa04f14a6a8ec552502c848f1980a39b13629da0fbea6f` |
| Separate `.wasm` candidate file | None observed; the tested candidate is the bundled ES module |

No C/WASM source changed in Phase `.4`, and no new WASM build was produced.
The existing `.3b` SQLCipher module was reused; Phase `.4` JavaScript source
and adapter code were exercised against it.

## Verification

| Suite | Result |
|---|---:|
| Complete Node suite | 38 passed, 0 failed |
| Phase `.4` integrated Chromium 150 | 10 passed, 0 failed |
| Phase `.4` Microsoft Edge 158 | 10 passed, 0 failed |
| Focused `.3b` Chromium 150 | 15 passed, 0 failed |
| Focused `.3b` Microsoft Edge 158 | 15 passed, 0 failed |
| Existing core Edge regression | 18/18 passed |
| Existing snapshot Edge regression | 12/12 passed; NoAntiRollback is documented |
| SpiderBasic Edge main suite | 134/134 passed; five supporting suites passed |
| External browser requests | 0 in captured runs |

The SpiderBasic result also contains one intentionally blocked adapter-load
negative control. Its expected `FAILED` result is distinct from the positive
suites.

## Performance and memory observations

The browser benchmark used payload targets 64 KiB, 1, 8, 16, 32, and 64 MiB,
with one warm-up and five measurements per operation. For the 64-MiB target,
the encrypted database was 68,521,984 bytes and the complete snapshot was
68,522,072 bytes.

At that size, median end-to-end snapshot creation was 1,155.8 ms in
integrated Chromium and 2,681.5 ms in Edge. Median authenticated creation
was 117.9 ms and 165.1 ms, respectively; median verification was 126.3 ms
and 146.2 ms.

The reported JavaScript heap delta was 855,623,513 bytes in Chromium and
307,429,409 bytes in Edge. These are after-run observations, not actual peak
memory or process RSS. A production memory budget and target-device peak
measurement were not established. See [Benchmarks.md](Benchmarks.md).

## Remaining limitations

- NoAntiRollback: a previous complete snapshot remains valid when authenticated
  by the same DEK.
- The database identity and revision are not anchored to the encrypted
  database contents or a trusted monotonic store.
- Browser heap telemetry is not a peak-memory measurement; the 72-MiB format
  limit is an evaluation boundary, not a production sizing recommendation.
- OpenSSL 3.5.9 is reported as a build version; runtime version probing is not
  exported by the stabilized bridge.
- This phase does not establish production readiness, platform compatibility,
  or a security certification.

Detailed specifications, tests, and criteria are in the
[authentication overview](SQLite_SnapshotAuthentication.md),
[format](SQLite_SnapshotFormat.md),
[key derivation](SQLite_SnapshotKeyDerivation.md),
[verification flow](SQLite_SnapshotVerification.md),
[threat model](SQLite_SnapshotThreatModel.md),
[test report](SQLite_SnapshotAuthenticationTests.md), and
[acceptance matrix](Phase0442a4_AcceptanceMatrix.md).

For the manual browser test, load
`examples\browser\Phase0442a4_SnapshotAuthenticationTest.html` from the
loopback-only local test server.

