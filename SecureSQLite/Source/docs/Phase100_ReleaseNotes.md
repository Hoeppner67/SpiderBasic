# SecureSQLite 1.0.0 Release Notes

SecureSQLite 1.0.0 is finalized from the successfully verified RC6 source and
runtime. Public commands, constants, data formats, backup compatibility,
cryptographic procedures, and the SQLCipher/WASM runtime remain unchanged.
The release is intended for private applications and synthetic data; it does
not claim unrestricted production or security approval.

The public release contains `SecureSQLite.pbi`, the complete `Libraries`
runtime, public SpiderBasic demos, bilingual documentation, licenses, README,
VERSION, changelog, and internal SHA-256 checksums. Precompiled demo websites
and development sources are not included in the user archive.

The documentation examples remain compact and are intended to run in the
SpiderBasic IDE with the debugger enabled; results are shown in the debug
window. The module and complete application demos do not depend on debugger
execution.

RC6 evidence remains valid for unchanged components: 29/29 Notes Edge checks,
107/107 Node checks, 49 example syntax checks, six additional corrected
examples, event, Busy, UnbindAsync and ownership checks, 205 documentation
pages, 310 internal package checksums, and the RC6 package smoke test. The
stable package adds only version metadata, documentation, and package-wrapper
result-resolution changes.

The package wrapper now resolves the prior release evidence by version:
release candidates use the immediately preceding candidate, while 1.0.0 uses
the RC6 evidence. No hard-coded 1.0.0-rc.5 result is assumed for the stable
release.

The dependency assessment retains SQLCipher 4.20.0 community, SQLite 3.54.1,
and OpenSSL 3.5.9. No relevant newly identified CVE maps to a reachable
SecureSQLite API path, and the availability of newer dependency versions alone
did not trigger a runtime update. Known limits include 3.5.9 provider patch
status, browser-local rollback boundaries, and the lack of a full symbol-level
OpenSSL audit.
