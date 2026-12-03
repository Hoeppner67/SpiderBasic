# Dependencies, provenance, and licenses

Status checked: 2026-12-02. This file distinguishes the current browser
runtime from the earlier npm package used for the initial evaluation.

## Runtime shipped by the SecureSQLite package

| Component | Runtime / pinned version | Evidence |
|---|---|---|
| SQLCipher | 4.20.0 community | `PRAGMA cipher_version` in the Phase 0.4.4.3.5 runtime report |
| SQLite | 3.54.1 | `SELECT sqlite_version()` and Phase 0.4.4.3.5 report |
| OpenSSL provider | 3.5.9 | Runtime provider report and selected build manifest |
| Emscripten | 7.0.1 | Selected build manifest |
| Browser entry point | `dist/phase0443_5/sqlcipher.mjs`, packaged as `sqlcipher.js` | `scripts/Build-Phase051.ps1` |
| SQLCipher JavaScript SHA-256 | `57522152F9C1A0094346599F4301A4A16197B82551068F59A3949FC658B5013F` | Build and package hash check |
| Embedded WebAssembly | 3,216,436 bytes; SHA-256 `29F23A15901BE98F9A42731EA42D9D903A89DA9FFE8858C5A27F4311E9801A44` | Build and package hash check |

The selected source commit is SQLCipher
`355d4db92d3404e71faa8088d071a71d767807f4`. The same JavaScript candidate
was produced by two clean builds with identical hashes. The exact runtime
version and package hashes must be checked again against the final RC archive.

## Development-only and historical packages

`vendor/sqlcipher-wasm` records the separately pinned npm package
`@7mind.io/sqlcipher-wasm` 1.4.0. Its runtime is SQLCipher 4.9.0,
SQLite 3.49.2, and OpenSSL 3.3.2. It was used by the initial evaluation and
remains in the repository as a historical test input; it is **not** the
SQLCipher runtime copied into the current SecureSQLite distribution package.
The package build's source input is `dist/phase0443_5/sqlcipher.mjs`.

The npm package's lockfile integrity does not establish provenance for the
separately built Phase 0.4.4.3.5 candidate. The selected candidate's build
manifest, source commit, runtime probes, and hashes are the applicable
provenance records.

## Security update status

The SQLCipher 4.20.0 release uses SQLite 3.54.1. SQLite 3.54.1 includes the
upstream fix for the 32-bit heap-buffer-overflow issue corrected in that
release; it also includes the 3.54.0 fix for CVE-2026-119591. The previous
assessment that attributed CVE-2026-119591 to the current runtime was based on
the historical 3.49.2 runtime and is superseded.

The OpenSSL provider is 3.5.9. OpenSSL 3.5.10 was released on 2026-12-01 with
low-severity security fixes; its advisories include TLS, QUIC, DANE,
certificate/PEM, CMS, AES-SIV, and AES-GCM-SIV paths. SQLCipher's configured
provider path uses `RAND_bytes`, HMAC, PBKDF2 and AES-256-CBC; SecureSQLite
does not expose those affected APIs. A provider update remains recommended
before production, but no reviewed 3.5.10 advisory maps to a reachable
SecureSQLite operation. This is not proof that every linked OpenSSL function
is unreachable.

SQLCipher 4.21.0 was released on 2026-12-01, but its official provider matrix
still lists OpenSSL 3.5.9. The already-built 4.20.0 WebAssembly artifact
remains selected for RC6; switching SQLCipher requires a separately rebuilt,
hash-verified and tested artifact. The 4.21.0 release also fixes a rare
schema-change rollback cache issue that can return `SQLITE_CORRUPT` although
the database remains intact. This is a maintenance/integrity limitation, not
a reported security issue. CVE-2026-119586 is reported against the SQLite
command-line `.recover` output; the shipped package contains no SQLite shell
or `.recover` operation.

CVE-2026-51936 affected SQLCipher before 4.15.0 and is outside the shipped
4.20.0 runtime. Its `sqlcipher_export` source-name input is not exposed by
SecureSQLite. CVE-2026-119375 affects older SQLite/WAL combinations and is
fixed by the selected 3.54.1 runtime; the public API does not accept an
external database plus mismatched WAL pair.

See [SQLCipher security assessment](SQLCipher_SecurityAssessment.md) for
findings, limitations, and source links. `npm audit` alone cannot assess
OpenSSL or SQLite code embedded in the WebAssembly runtime.

## Licenses

- SQLCipher Community Edition: BSD-3-Clause-style license from Zetetic.
- SQLite: public domain.
- OpenSSL 3.x: Apache License 2.0.
- Emscripten-generated runtime: MIT/NCSA.
- The historical npm wrapper: MIT.

Keep the corresponding copyright and license notices in the release package;
the npm package's MIT metadata does not replace the SQLCipher/OpenSSL notices.
See [third-party notices](THIRD_PARTY_NOTICES.md) and the bundled license
files.

## Sources

- [Selected runtime build report](Phase0443_5_Report.md)
- [Phase 0.4.4.2a selected build manifest](../custom-build/phase0442a/build-manifest.json)
- [SQLCipher 4.20.0 release](https://www.zetetic.net/blog/2026/10/27/sqlcipher-4.20.0-release/)
- [SQLCipher 4.21.0 release](https://www.zetetic.net/blog/2026/12/01/sqlcipher-4.21.0-and-5.0.0-rc-release/)
- [SQLCipher 4.20.0 change log](https://raw.githubusercontent.com/sqlcipher/sqlcipher/v4.20.0/CHANGELOG.md)
- [SQLite 3.54.1 release log](https://www.sqlite.org/releaselog/3_54_1.html)
- [SQLite CVE-2026-119591 advisory](https://access.redhat.com/security/cve/cve-2026-119591)
- [CVE-2026-119586, NVD](https://nvd.nist.gov/vuln/detail/CVE-2026-119586)
- [CVE-2026-51936, NVD](https://nvd.nist.gov/vuln/detail/CVE-2026-51936)
- [OpenSSL 3.5 vulnerabilities](https://openssl-library.org/news/vulnerabilities-3.5/)
- [OpenSSL 3.5.10 release notes](https://openssl-library.org/news/openssl-3.5-notes/)
- [SQLite CVE information](https://www.sqlite.org/cves.html)
- [OpenSSL release strategy](https://openssl-library.org/policies/releasestrat/)
- [SQLCipher OpenSSL provider source](https://raw.githubusercontent.com/sqlcipher/sqlcipher/v4.20.0/src/crypto_openssl.c)
