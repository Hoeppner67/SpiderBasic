# SecureSQLite: Getting Started

SecureSQLite is an isolated, browser-persistent SpiderBasic module. Use
synthetic data only; the underlying SQLCipher build and this phase have no
production approval.

## What users need

- SpiderBasic 4.00 and its normal compiler/browser runtime.
- A secure browser context with these required features: `Secure Context`,
  `Web Crypto API`, `crypto.getRandomValues()`, `crypto.subtle`,
  `Web Locks API`, `IndexedDB` namespace enumeration, and `WebAssembly`.
  `URL`, `TextEncoder`, `TextDecoder`, and same-origin JavaScript module
  loading are also required.
- A same-origin HTTP(S) web server. Do not open the compiled page as a `file:`
  URL.

Using the ready-to-use module does **not** require Node.js or npm. Node.js is
used only when running the development tests and build automation. SpiderBasic
and SQLCipher/WASM are separately licensed dependencies; see
[third-party notices](../../Licenses/THIRD_PARTY_NOTICES.md).

## Package layout

```text
SecureSQLite/
  SecureSQLite.pbi
  Libraries/
    secure-sqlite-bridge.js
    secure-sqlite-runtime.js
    secure-sqlite-core.js
    sqlcipher.js
    ...required runtime modules...
  Demo/
  Documentation/
  Licenses/
```

`Libraries` contains the production ES modules and the pinned SQLCipher
JavaScript with embedded WASM. Its internal relative imports must remain
unchanged. The JavaScript and SQLCipher/WASM binary data are copied from the
verified, pinned module without modification.

## Install in a SpiderBasic application

The complete Libraries directory is required to use the SecureSQLite module. It contains all necessary JavaScript and SQLCipher components. The directory must be deployed together with the web application, preserving its internal directory structure.

1. Include the public module from your SpiderBasic source. For a source file in
   `Demo/`, the relative include is:

   ```purebasic
   IncludeFile "..\SecureSQLite.pbi"
   ```

   Adjust the relative path for your project layout; do not use an absolute
   development path.
2. Compile the application normally with SpiderBasic 4.00.
3. Copy the complete `Libraries` directory beside the generated HTML file,
   preserving its structure. For example:

   ```text
   Website/
     MyApplication.html
     Libraries/
       secure-sqlite-bridge.js
       ...
   ```

   The module loads `Libraries/secure-sqlite-bridge.js` relative to the
   generated HTML page when `Initialize()` is called. No manually
   inserted script tag is needed. The SpiderBasic compiler does not copy
   `Libraries`; copy it yourself when you export the application. The Notes
   demo ships its own unchanged `Libraries` copy next to its source.
4. Serve the HTML and `Libraries` through the same HTTP(S) origin. Do not open
   the generated HTML as a `file:` URL. The server must serve `.js` as
   JavaScript; the shipped SQLCipher module embeds its WASM.

The ready-to-use module requires no Node.js, npm, or access to `Source`.
SpiderBasic's runtime scripts are supplied by the SpiderBasic environment and
are not part of this package.

## First use

Optionally call `IsSupported()` before initialization to report missing
browser features with `MissingFeatures()`. This check is synchronous and
does not touch storage or initialize the runtime. A positive result only
confirms feature presence; it does not guarantee storage availability, library
loading, cryptographic operations, or database access.

Then call `Initialize()` and poll `InitializeStatus()` until `#Init_Ready`
or `#Init_Failed`. `Error()`, `ErrorName()`, and `ErrorCode()` report initialization
errors, including a missing runtime file. `Inspect(DatabaseName)` can
distinguish an empty namespace from a structurally present or incomplete one
without a password or key derivation; it is only a point-in-time observation.
Continue to rely on `Create()`'s atomic conflict checks for races.

Poll each returned job, read its result, and call `FinishJob()` once complete.
Use `Commit()` after SQL changes that must survive a reload.

The module makes no CDN, remote API, or cloud requests. Browser support is
fail-closed: missing prerequisites are reported, not replaced with a weaker
fallback.

## Minimal async pattern

```purebasic
IncludeFile "..\SecureSQLite.pbi"

If SQLite::IsSupported() = #False
  Debug "Missing browser features: " + SQLite::MissingFeatures()
ElseIf SQLite::Initialize() = 0
  Debug SQLite::ErrorName() + ": " + SQLite::Error()
Else
  ; Poll InitializeStatus() from a timer until #Init_Ready or #Init_Failed.
EndIf
```

See the complete, independently compiled programs in
[SecureSQLite_Examples.md](SecureSQLite_Examples.md). Never hard-code a real
password in source code. The backup example imports only into an empty
namespace and does not replace existing databases.

## IDE server / MIME troubleshooting

If a SpiderBasic IDE web server returns a non-JavaScript MIME type for `.js`,
do not disable browser MIME checks or use a file URL. Correct the server MIME
configuration or use a local HTTP server that serves `.js` with
`text/javascript`.

Compile the examples with SpiderBasic 4.00 and keep `Libraries/` beside the
generated HTML when running them.
