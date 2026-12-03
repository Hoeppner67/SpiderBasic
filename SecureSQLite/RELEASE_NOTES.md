# SecureSQLite 1.0.0

This is the stable 1.0.0 release. It packages the existing verified module
without changing its runtime behavior or public API.

## Included

- The `SecureSQLite.pbi` module, its integrated demo, and all required runtime
  files under `Libraries/`.
- Four public SpiderBasic examples and the complete SpiderBasic source,
  instructions, and runtime copy for the SecureSQLite_Notes demo.
- Offline German and English HTML documentation, including all 205 pages and
  49 downloadable SpiderBasic examples.
- Third-party license texts and notices.

## Requirements and limitations

Use SpiderBasic 4.00. Applications require a current browser providing the
documented secure-context, Web Crypto, Web Locks, IndexedDB, WebAssembly, URL,
TextEncoder, and TextDecoder features. Serve the app and its `Libraries/`
directory from the same secure HTTP(S) origin; `file:` URLs are unsupported.

This isolated evaluation release is not approved for production; use synthetic
data only. The package does not declare a separate SecureSQLite module license.
Review `Licenses/SECURESQLITE-MODULE-LICENSE-STATUS.txt` before publication or
redistribution.
