# Snapshot authentication key derivation

## Inputs and parameters

The existing 32-byte SQLCipher DEK is used as the HKDF input key material.
Snapshot authentication uses a distinct derivation context:

| Parameter | Value |
|---|---|
| KDF | HKDF-SHA-256 |
| Salt | 32 zero bytes |
| Info | UTF-8 `SecurityLibrary/v1/snapshot-authentication/hmac-sha256` |
| Output | 256-bit HMAC-SHA-256 key |
| HMAC | HMAC-SHA-256 |

The preparation-key derivation used elsewhere in the KeyManager has a
different context and is not reused for snapshot authentication.

## Web Crypto and key custody

The KeyManager imports the DEK as a non-exportable HKDF key, derives a
non-exportable HMAC key with only `sign` and `verify` usages, and performs
HMAC operations inside its purpose-specific API. The derived `CryptoKey`,
DEK, and raw key bytes are not returned to the adapter or application.

The authenticated message is the header and complete encrypted database
file. The authentication tag is supplied separately and is never part of
the message being signed or verified. Verification delegates tag comparison
to `SubtleCrypto.verify`; JavaScript does not compare tag bytes manually.

The KeyManager copies operation inputs, wipes temporary copies after use,
and checks its operation generation after asynchronous HKDF/HMAC steps.
Release, failure, or transfer invalidates a stale asynchronous result.
Missing Web Crypto support fails closed; there is no software or random
fallback for this operation.

## Reference coverage

The tests include RFC 5869 HKDF-SHA-256 and RFC 4231 HMAC-SHA-256 vectors,
plus a complete snapshot vector independently calculated with Python
`hashlib`/`hmac`. See
[SQLite_SnapshotAuthenticationTests.md](SQLite_SnapshotAuthenticationTests.md).

