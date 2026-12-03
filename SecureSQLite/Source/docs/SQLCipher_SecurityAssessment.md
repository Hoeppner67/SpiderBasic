# Scoped dependency security assessment

Status checked: 2026-12-02. This is a focused review of the dependency versions
in the SecureSQLite browser package, not an independent cryptographic audit,
production approval, or guarantee that all linked native code is unreachable.

## Verified runtime

The package build uses SQLCipher 4.20.0 community, SQLite 3.54.1, and the
OpenSSL 3.5.9 provider. These are the versions reported by the selected build
records and runtime probes; they are distinct from the earlier vendored npm
package (SQLCipher 4.9.0 / SQLite 3.49.2 / OpenSSL 3.3.2). See
[dependency provenance](SQLCipher_Dependencies.md).

## Advisory applicability

| Component | Advisory / status | Scoped finding |
|---|---|---|
| SQLite 3.54.1 | CVE-2026-119591 affects versions before 3.54.0. | Not affected: the shipped 3.54.1 runtime includes the upstream fix. SQLite 3.54.1 also fixes the 32-bit heap-buffer-overflow issue noted in its release log. |
| OpenSSL 3.5.9 | OpenSSL 3.5.10 was released 2026-12-01 with low-severity security fixes, including QUIC/TLS/DANE/certificate/CMS and AES-SIV/AES-GCM-SIV issues. | The provider update is recommended. SQLCipher's provider path uses random generation, HMAC, PBKDF2, and AES-256-CBC; SecureSQLite exposes no TLS, QUIC, DANE, CMS, PEM, certificate, AES-SIV, or AES-GCM-SIV operation. The reviewed advisories do not identify a reachable affected path in this application, but this is not a full symbol-level audit of the linked archive. |
| SQLite 3.54.1 command-line shell | Third-party CVE-2026-119586 reports `.recover` output injection through the `sqlite3` shell. | The package ships the SQLCipher WebAssembly library, not the SQLite command-line shell or its `.recover` command. The reported shell path is not exposed by the SecureSQLite API. |
| SQLCipher 4.20.0 | Official SQLCipher 4.21.0 was released 2026-12-01 with maintenance fixes; its provider matrix still lists OpenSSL 3.5.9. | No separate security advisory was identified for 4.20.0. Version 4.21.0 fixes a rare schema-change rollback cache issue that can return `SQLITE_CORRUPT` although the database remains intact. This is a maintenance/integrity limitation, not a reported security issue. RC6 retains its already-built, hash-pinned 4.20.0 artifact; moving to 4.21.0 requires a distinct rebuilt and verified WASM candidate. |
| SQLCipher 4.20.0 / CVE-2026-51936 | CVE-2026-51936 affects SQLCipher before 4.15.0: crafted `sqlcipher_export` source names could execute unauthorized SQL statements. | Not affected: the shipped 4.20.0 community runtime is after the fixed 4.15.0 boundary. SecureSQLite's public backup implementation does not expose `sqlcipher_export` or an application-supplied source database name. |
| SQLite 3.54.1 / WAL page size | CVE-2026-119375 reports mismatched WAL page sizes leaking stale page-cache bytes. | Not exposed in the available API path: 4.20.0 bundles SQLite 3.54.1, which is fixed after 4.20.0 was identified as the remediating SQLCipher release. External database/WAL files cannot be selected by the public API. |

OpenSSL 3.5.10 is now available, but the official SQLCipher 4.21.0 release
still identifies OpenSSL 3.5.9 as its provider for other platforms. Therefore,
simply selecting 4.21.0 would not resolve the provider-version lag. The
packaged 3.5.9 remains a pre-production update recommendation, not a finding
that a vulnerable 3.5.10-fixed operation is reachable through this product.

The previous statement that the *current* runtime used SQLite 3.49.2 and was
affected by CVE-2026-119591 was incorrect: it described the historical
`@7mind.io/sqlcipher-wasm` build, not the current SecureSQLite package. That
historical npm dependency is retained as a development/test input only.

## Application-level boundaries

- Inspect performs structural record checks only. It does not derive a key,
  decrypt SQLite, authenticate the password, or reserve the namespace. Create
  still relies on Web Locks and atomic conflict checks.
- IndexedDB is same-origin browser storage. Its contents can be removed or
  rolled back by the user or browser; there is no independent monotonic
  freshness anchor.
- SQLCipher page authentication does not prevent replacement by an older
  complete valid storage state. The persistence generation/commit checks
  address the implemented application paths but cannot detect rollback of all
  local state.
- JavaScript and WASM heaps, SQLite caches, and temporary buffers may retain
  sensitive bytes. Guaranteed secure erasure is not claimed.
- Browser random-source failure handling has prior functional test evidence;
  that is not an entropy-quality audit.

No exploit was reproduced in this assessment. The Phase 0.9.0 package remains
an isolated release candidate for synthetic data. No production approval is
granted.

## References

- [SQLCipher OpenSSL provider source, v4.20.0](https://raw.githubusercontent.com/sqlcipher/sqlcipher/v4.20.0/src/crypto_openssl.c)
- [SQLCipher 4.20.0 release](https://www.zetetic.net/blog/2026/10/27/sqlcipher-4.20.0-release/)
- [SQLCipher 4.21.0 release](https://www.zetetic.net/blog/2026/12/01/sqlcipher-4.21.0-and-5.0.0-rc-release/)
- [SQLite 3.54.1 release log](https://www.sqlite.org/releaselog/3_54_1.html)
- [SQLite CVE information](https://www.sqlite.org/cves.html)
- [CVE-2026-119586, NVD](https://nvd.nist.gov/vuln/detail/CVE-2026-119586)
- [CVE-2026-51936, NVD](https://nvd.nist.gov/vuln/detail/CVE-2026-51936)
- [CVE-2026-119591](https://access.redhat.com/security/cve/cve-2026-119591)
- [OpenSSL 3.5 vulnerabilities](https://openssl-library.org/news/vulnerabilities-3.5/)
- [OpenSSL 3.5.10 release notes](https://openssl-library.org/news/openssl-3.5-notes/)
- [OpenSSL 2026-11-10 security advisory](https://openssl-library.org/news/secadv/20261110.txt)
- [OpenSSL advisory of 2026-11-17](https://openssl-library.org/news/secadv/20261117.txt)
- [OpenSSL advisory of 2026-11-24](https://openssl-library.org/news/secadv/20261124.txt)
- [OpenSSL release strategy](https://openssl-library.org/policies/releasestrat/)
