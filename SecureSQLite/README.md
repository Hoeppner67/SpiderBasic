# SecureSQLite

SecureSQLite is a SpiderBasic module for password-protected SQLite databases
with authenticated persistent storage.

> **Release status:** `1.0.0` is technically complete for private applications.
> It is an isolated release without unrestricted production or security approval.

## Documentation

Open the offline [SecureSQLite documentation](Documentation/index.html).
It includes German and English API references, installation instructions,
examples, security architecture, limitations, and the SecureSQLite_Notes
reference application.

The 49 downloadable documentation examples are SpiderBasic source files.
Open them in the SpiderBasic 4.00 IDE, enable the debugger, and run them; their
results are written to the debugger output window.

## Installation

Use SpiderBasic 4.00. `SecureSQLite.pbi` alone is not sufficient. The complete
`Libraries/` directory is required to use the module. It contains the
JavaScript modules and SQLCipher/WebAssembly runtime; deploy the whole
directory with the web application, preserving its internal structure.

```text
SecureSQLite.pbi
Libraries/
  secure-sqlite-bridge.js
  secure-sqlite-runtime.js
  ...
```

Include the root `SecureSQLite.pbi` from your SpiderBasic source. After
compilation, copy the complete `Libraries` directory beside the generated HTML
file. The module resolves `Libraries/secure-sqlite-bridge.js` relative to that
HTML file when `SQLite::Initialize()` runs. Preserve the directory's internal
structure and serve it from the same HTTP(S) origin as the application. The
SpiderBasic compiler does not copy `Libraries` for you.

The ready-to-use SpiderBasic examples are in [`Demo`](Demo). Compile them with
SpiderBasic 4.00 and copy the complete `Libraries/` directory beside each
generated HTML file. The Notes demo includes its own runtime copy and a
separate compilation guide. Required third-party license texts and notices are
in [`Licenses`](Licenses). Compiling examples requires SpiderBasic 4.00; using
the packaged module and documentation does not require Node.js, npm, or
PowerShell.

## Integrated module demo

Open the root [`SecureSQLite.pbi`](SecureSQLite.pbi) directly in SpiderBasic
4.00 and run it (F5) to launch the integrated application demo. It prompts for
a password and uses a dedicated namespace containing only synthetic sample
rows. It checks browser prerequisites before initializing the runtime; this
does not guarantee storage availability or successful database access. When
the compiler creates an HTML application, place the complete root
`Libraries/` directory next to that HTML file, preserving its directory
structure. The bridge is loaded relative to the generated HTML; no extra
runtime copy is maintained for the integrated demo.

Applications can call `SQLite::IsSupported()` and
`SQLite::MissingFeatures()` before initialization. The synchronous
check covers `Secure Context`, `Web Crypto API`, `crypto.getRandomValues()`,
`crypto.subtle`, `Web Locks API`, `IndexedDB` (including namespace
enumeration), and `WebAssembly`. It also checks `URL`, `TextEncoder`, and
`TextDecoder`. Use a current browser that implements all these APIs and serve
the application from a secure HTTP(S) origin; `file:` URLs are not supported.
Microsoft Edge is the reference browser, but no broad browser/version matrix
is claimed. The check does not open storage or prove that libraries,
cryptographic operations, or later database access will succeed.

## Demo

The [SecureSQLite_Notes demo and its instructions](Demo/SecureSQLite_Notes/README.md)
show database setup, parameterized notes, persistent commits, locking, password
change, and encrypted backup/restore. The demo is delivered as **SpiderBasic
source code** (`SecureSQLite_Notes.sb`, `README.md` and a `Libraries/` copy); it
contains no precompiled website and must be compiled with SpiderBasic 4.00
before use. Its source includes the root `SecureSQLite.pbi` by a relative path;
`Demo/SecureSQLite_Notes/Libraries/` is an unchanged copy of the root
`Libraries/`. When you export it as a web application, copy `Libraries/` next to
the generated HTML file. Running through the IDE web server (F5) has not been
verified. No Node.js or `Source` is needed.

## Project layout

- `Documentation/` — offline bilingual user documentation.
- `Demo/` — four public SpiderBasic examples and the Notes demo source.
- `Demo/SecureSQLite_Notes/` — Notes demo source (`SecureSQLite_Notes.sb`),
  its README, and the `Libraries/` runtime copy.
- `Licenses/` — dependency license texts and notices.
- `Libraries/` — required JavaScript/SQLCipher/WASM runtime closure.
- `SecureSQLite.pbi` — public SpiderBasic module file.
- `Source/` — development sources, tests, dependencies, reports, and build
  outputs. It is not part of the user distribution archive.
- `VERSION` — package version.
- `CHANGELOG.md` — versioned user-visible changes.

See [`Licenses/THIRD_PARTY_NOTICES.md`](Licenses/THIRD_PARTY_NOTICES.md) for
dependency and licensing details. The package does not declare a separate
SecureSQLite module license; see
[`Licenses/SECURESQLITE-MODULE-LICENSE-STATUS.txt`](Licenses/SECURESQLITE-MODULE-LICENSE-STATUS.txt)
before redistributing or using the module beyond the permissions you already
hold.

## Known limitations

This is an isolated evaluation release, not approved for production use; use
synthetic data only. Browser storage may be unavailable, limited, or cleared
by the user or browser. A positive compatibility check does not guarantee
successful storage, runtime loading, cryptography, or database access.
Passwords cannot be recovered, password changes do not rotate the database
encryption key, and the module provides no cloud synchronization, user
authentication, or recovery keys. The Notes demo and documentation describe
additional technical limitations and failure handling.
