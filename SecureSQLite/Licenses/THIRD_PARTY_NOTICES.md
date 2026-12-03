# Third-party and module license notices

## SecureSQLite module

No separate license file, SPDX identifier, or explicit license grant for the
SecureSQLite module was found in the supplied project files. This package
therefore does not assign a license to `SecureSQLite.pbi`, the SecureSQLite
runtime modules, examples, or documentation. See
[`SECURESQLITE-MODULE-LICENSE-STATUS.txt`](SECURESQLITE-MODULE-LICENSE-STATUS.txt).
Do not infer that a third-party license grants rights to SecureSQLite itself.

## Bundled database runtime

`Libraries/sqlcipher.js` contains generated JavaScript and embedded
WebAssembly for the SQLCipher 4.20.0 community build, SQLite 3.54.1, and
OpenSSL 3.5.9 provider. No separate `.wasm` file is needed. The JavaScript
runtime is also based on the `@7mind.io/sqlcipher-wasm` 1.4.0 package; its MIT
license is included as `SQLCipher-WASM-LICENSE.txt`.

- **SQLCipher**: Zetetic BSD-style license. The full license, including
  copyright, conditions, and disclaimer, is in `SQLCipher-LICENSE.txt`.
- **SQLite**: public domain. The bundled component and official source
  reference are documented in `SQLITE-PUBLIC-DOMAIN.txt`.
- **OpenSSL**: Apache License 2.0. The complete license is in
  `OpenSSL-LICENSE.txt`.
- **Emscripten-generated runtime code**: the Emscripten license information
  and both published license texts are in `EMSCRIPTEN-LICENSE.txt`.

The included permissive licenses require retaining their applicable notices
and license texts. They do not generally require shipping the corresponding
upstream source code; this package includes the runtime binaries and notices,
not the development toolchains. This summary is informational and is not a
legal opinion or final SBOM-based license clearance.

## SpiderBasic

SpiderBasic 4.00 is required to compile applications. Its compiler and runtime
are provided by its vendor and are not included or relicensed by this package.
Obtain and use SpiderBasic under its own license.

## Development-only tools

Node.js and `playwright-core` are used only by repository tests and build/test
automation. They are not required to run the packaged module or examples and
are not included. Development toolchains and test dependencies are not
re-distributed here.

## No warranty or production approval

Third-party licenses do not change this isolated release's limitations. Use
synthetic data only. The SQLCipher/WebAssembly build and SecureSQLite
integration are not approved for production use.
