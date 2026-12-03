# Herkunft und Upstream-Build

Prüfdatum 25.11.2026. Das Paket
[`@7mind.io/sqlcipher-wasm@1.4.0`](https://registry.npmjs.org/@7mind.io%2Fsqlcipher-wasm/1.4.0)
verweist auf [7mind/sqlcipher-wasm](https://github.com/7mind/sqlcipher-wasm).
Der Registry-Wert `gitHead` ist
`ecb5b2d977b302ba7a94bd0bd0868433a2fdb627`; das annotierte
[Tagobjekt](https://api.github.com/repos/7mind/sqlcipher-wasm/git/tags/c1016770cbad7607244e0eb11858ee3a8b1e416c)
`c1016770cbad7607244e0eb11858ee3a8b1e416c` zeigt auf genau diesen Commit.
Das Tagobjekt ist laut API nicht signiert. Verfügbare
[Tags](https://api.github.com/repos/7mind/sqlcipher-wasm/tags?per_page=30)
sind v1.4.0, v1.3.0, v1.2.0, v1.1.0, v1.0.11, v1.0.10, v1.0.9,
v1.0.7 und v1.0.6; [Releases](https://github.com/7mind/sqlcipher-wasm/releases)
einschließlich v1.4.0 sind veröffentlicht.

Registry-SRI und bestehendes `package-lock.json` stimmen überein:
`sha512-ExOMgwQGG2nlKrAvETrzSEMZs9UtRgN36GlxkYUQeIMtgdIfNHOoxMDrs7OiaW6vUgNqjlSiXzdnUf2pk+0EPg==`.
Alle zehn lokal installierten Paketdateien und alle zehn Vendordateien
stimmen mit dem bestehenden SHA-256-Manifest überein. Registry und
[Provenance](https://registry.npmjs.org/-/npm/v1/attestations/@7mind.io%2fsqlcipher-wasm@1.4.0)
benennen Tag, Commit und GitHub-Actions-Herkunft; die Attestierung wurde
**nicht kryptographisch verifiziert**, das ursprüngliche Paketarchiv wurde
nicht neu heruntergeladen oder separat geprüft.

## Tag-Konfiguration

- [`flake.nix`](https://github.com/7mind/sqlcipher-wasm/blob/ecb5b2d977b302ba7a94bd0bd0868433a2fdb627/flake.nix)
  und [`flake.lock`](https://github.com/7mind/sqlcipher-wasm/blob/ecb5b2d977b302ba7a94bd0bd0868433a2fdb627/flake.lock)
  fixieren SQLCipher v4.9.0 mit Nix-Hash
  `sha256-FQlTz4iEU4AMzLZNvfYh8IGJHzP3cIXD2NFw8eNMmBU=`,
  den allgemeinen nixpkgs-Commit `871b9fd269ff6246794583ce4ee1031e1da71895`
  und emcc-nixpkgs `2fb006b87f04c4d3bdf08cfdbc7fab9c13d94a15`
  für Emscripten 4.0.12. Unity 3.1.10 ist ein gesondertes Ziel.
- [`build-openssl.sh`](https://github.com/7mind/sqlcipher-wasm/blob/ecb5b2d977b302ba7a94bd0bd0868433a2fdb627/build-openssl.sh)
  lädt OpenSSL 3.3.2 ohne im Skript verifizierten Hash und baut statisch
  `linux-generic32`, ohne ASM, Threads, Engines, DSO und Tests.
- [`build-wasm.sh`](https://github.com/7mind/sqlcipher-wasm/blob/ecb5b2d977b302ba7a94bd0bd0868433a2fdb627/build-wasm.sh)
  erzeugt SQLCipher-Amalgamation mit `configure`/`make`, patcht über
  [`lib.sh`](https://github.com/7mind/sqlcipher-wasm/blob/ecb5b2d977b302ba7a94bd0bd0868433a2fdb627/lib.sh)
  Provider und `.fini_array`, kompiliert `-O3 -flto`, linkt `libcrypto.a`.
  Die Browser-ESM-Ausgabe verwendet `SINGLE_FILE=1`; CJS verwendet eine
  externe WASM-Datei. SQLite-Flags umfassen `SQLITE_HAS_CODEC`,
  `SQLCIPHER_CRYPTO_OPENSSL`, `SQLITE_TEMP_STORE=2`,
  `SQLITE_OMIT_LOAD_EXTENSION`, FTS5, RTREE und `SQLITE_THREADSAFE=1`.
  `ALLOW_MEMORY_GROWTH=1`, initial 16 MiB, maximal 2 GiB.
- Die explizite Exportliste enthält u. a. `sqlite3_get_autocommit`,
  `sqlite3_finalize`, `sqlite3_close`, `sqlite3_db_filename`, nicht aber
  Authorizer, `sqlite3_key` oder `sqlite3_txn_state`. Details im
  [Exportkonzept](./SQLCipher_WASM_Exports.md).
- Der veröffentlichte Wrapper bietet `open`, `exec`, `query`, typisierte
  Werte und Bindung. Unser Adapter verwendet darüber hinaus direkte
  C-Exports. Bestehende lokalen Dateien bleiben unverändert.
- Der Tag enthält Node-Tests für Grundfunktionen, Verschlüsselung, Datei-DB,
  End-to-End und typisierte Abfragen sowie Generator für einen nativen
  Cross-Platform-Test. Das ist kein eigener tatsächlicher Browsernachweis.
- [CI](https://github.com/7mind/sqlcipher-wasm/blob/ecb5b2d977b302ba7a94bd0bd0868433a2fdb627/.github/workflows/ci.yml):
  `ubuntu-latest`, Nix, Build, Tests und Benchmarks; Tag-Push publiziert npm
  mit Provenance und GitHub-Release-Artefakten. Action-Tags und Runnerimage
  sind nicht vollständig unveränderlich gepinnt; `prepublishOnly` führt den
  WASM-Build erneut aus.

Die Herkunft ist damit **stark eingegrenzt**, aber eine bitidentische
Neuerstellung wurde nicht versucht. Nicht unabhängig belegt sind genaue
Runner-Images, vollständiger damaliger Downloadinhalt und kryptographische
Verifikation aller Attestierungen. Release-Build und publiziertes npm-Paket
dürfen nicht allein aufgrund gleicher Versionsnummer als byteidentisch gelten.
