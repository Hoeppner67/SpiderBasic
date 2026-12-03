# Phase 0.4.4.2 – isolierter Snapshot-Prototyp

## Ergebnis

Phase 0.4.4.2 ist als **isolierter technischer Prototyp** abgeschlossen.
Der Prototyp belegt eine kontrollierte C-Authorizer-Brücke, Passphrase-
Initialisierung, Snapshot-Gates und verschlüsselte IndexedDB-Generationen.
Er ändert weder Vendor-Dateien noch die öffentliche SpiderBasic-`SQLite.pbi`-
Schnittstelle. Er ist **nicht für Produktion freigegeben**.

Die Browserprobe lief im integrierten VS-Code-Chromium 150
(Chrome 150.0.7871.250), nicht in Microsoft Edge. Ergebnis:
**11 bestanden, 0 fehlgeschlagen, 1 erwartete Einschränkung**. Die Einschränkung
ist die vereinbarte `NoAntiRollback`-Policy: ein älterer gültiger IndexedDB-
Head wird angenommen. Es wurden keine externen Ressourcen geladen. Der
persistierte Rohbericht steht in
[phase0442-chromium-result.json](../tests/phase0442-chromium-result.json).
Eine erneute Probe mit tatsächlichen Laufzeitversionsabfragen erreichte
**12 bestanden, 0 fehlgeschlagen, 1 erwartete Einschränkung**; ihr
Versionsnachweis steht in
[phase0442a-chromium-inventory.json](../tests/phase0442a-chromium-inventory.json).

## Umgesetzter Umfang

- Separater WASM-Link-Kandidat mit C-Authorizer und expliziter Allowlist;
  unbekannte SQLite-Aktionen werden abgelehnt.
- UTF-8-Passphrase wird als Bytes an `sqlite3_key()` übergeben. Im Prototyp
  gelten 12 bis 1024 Bytes; sie wird nicht in IndexedDB abgelegt.
- Snapshot wird bei aktiver Transaktion, offenen Statements oder nicht
  zulässigem Datenbanklayout abgelehnt. Die Operation führt selbst kein
  `COMMIT` oder `ROLLBACK` aus.
- Verschlüsselte Datenbankbytes werden mit Digest, Formatversion und
  Generation in einer IndexedDB-Transaktion gespeichert und zurückgelesen.
  Vorige Generationen bleiben erhalten.
- Restore erfolgt in einer frischen WASM-Instanz; korrekte und falsche
  Passphrase, BLOB/Unicode, Authorizer-Ablehnungen, Fehler beim Speichern,
  Statement-Close und `NoAntiRollback`-Verhalten wurden geprüft.

## Build und Wiederholung

Der isolierte Link-Schritt ist in
[build-phase0442.sh](../custom-build/build-phase0442.sh) dokumentiert; die
Buildwarnungen sind in
[phase0442-link.log](../custom-build/build-logs/phase0442-link.log)
festgehalten. Das Skript verlangt `EXPECTED_EMCC_VERSION` und externe
`SQLCIPHER_BUILD_DIR`-/`OPENSSL_ROOT`-Pfade, anschließend linkt es vorhandene
Objekte und Bibliotheken. Die konkreten Werte dieser Eingaben wurden weder im
Link-Log noch in einem Buildmanifest festgehalten. Der passende Checkout `sqlcipher-emsdk701-experiment` ist auf Portierungs-
Commit `ecb5b2d977b302ba7a94bd0bd0868433a2fdb627`; sein `flake.nix` pinnt
SQLCipher `v4.9.0`. Das dort vorhandene `sqlite3.o` hat SHA-256
`120fc4fa6146cc60a3a8306fd109f05c79dc6e8f7d40b441309d8c86437cb933`;
`sqlite3.h` meldet 3.49.2. Das OpenSSL-Archiv
`libcrypto.a` hat SHA-256
`71a496054c6d93926356c87b5c6f4469189103f857442c5cd9e019d835be9971`.
Die Laufzeitprobe bestätigt SQLCipher 4.9.0, SQLite 3.49.2 und OpenSSL 3.5.9.
Der exakte Link-Aufruf mit den absoluten Eingabepfaden ist im Log weiterhin
nicht erhalten.

Die ergänzte Probe liest `sqlite_version()`, `PRAGMA cipher_version` und
`PRAGMA cipher_provider_version` direkt aus dem geladenen WASM. Sie bestätigt
SQLite 3.49.2, SQLCipher 4.9.0 community und OpenSSL 3.5.9. Zusammen mit dem
passenden Checkout und den Objekt-Hashes erklärt dies die ältere Kernversion:
der emsdk-7-Portierungscheckout pinnt SQLCipher v4.9.0. Ein vollständiger
Clean-Build aus festgelegten, unveränderten Upstream-Quellen ist nicht belegt.
Emscripten meldet die bekannte Deprecation von `allocateUTF8`; sie verhinderte
den erfolgreichen Link nicht.

Der zuvor notierte SHA-256 des erzeugten `sqlcipher.mjs` lautet
`DC6EEF27B2BC84E8563F6F64DCE9EA758BA94735EBA37D9CB725E54BDE785CEC`.
Ohne Input-Manifest identifiziert dieser Hash nur die Ausgabedatei, nicht
deren Upstream-Versionen.

Node-Regression: `npm.cmd test` mit 12/12 bestandenen Tests. SQLCipher gibt
beim absichtlich falschen Passphrasentest erwartungsgemäß HMAC-/Decrypt-
Fehlermeldungen aus; die Probe behandelt diese Fälle als erwartete Ablehnung.
Das ist getrennt vom Browsernachweis zu betrachten.

## Nicht nachgewiesen und Produktionsblocker

- Der Browsernachweis stammt aus VS-Code-Chromium; ein separater manueller
  Lauf in Microsoft Edge ist noch ausstehend.
- SQLCipher-/SQLite-Laufzeitversionen werden mit dem aktuellen Probe-Code
  direkt abgefragt. Die Quellrevisionen der bereits verlinkten Objekte und
  das genaue OpenSSL-Eingabearchiv bleiben unbekannt.
- Kein Anti-Rollback: IndexedDB kann auf eine ältere gültige Generation
  zurückgesetzt werden. Der Digest ist keine Authentifizierung und kein
  unabhängiger monotoner Anker.
- `dataId` und Datenrevision sind nicht kryptographisch an den Datenbestand
  gebunden; eine atomare SQLite-Revisionserfassung fehlt.
- Quota-/OOM-/Abbruch-/Crash-Injektion, Cross-Tab-/Worker-Koordination,
  Speicherbereinigung und vollständige Produktions-Lifecycle-Integration
  wurden nicht validiert.
- Beliebiges JavaScript derselben Origin kann außerhalb dieser internen
  Brücke auf WASM-/Dateisystemzugriffe zugreifen; der Authorizer ist keine
  Grenze gegen kompromittiertes Same-Origin-JavaScript.
- Die frühere Buildbeschreibung nannte OpenSSL 3.5.9; das genaue
  Eingabearchiv des Link-Laufs ist nicht rückverfolgbar. Unabhängig davon
  folgt aus diesem Prototyp keine Sicherheits-, Lieferketten- oder
  Produktionsfreigabe.

## Manueller Browserlauf

Im Verzeichnis `evaluation\sqlcipher-wasm` den lokalen Server starten:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\Start-BrowserTest.ps1 -StartPage 'examples/browser/Phase0442_SnapshotProbe.html'
```

Die konkret zu ladende Datei ist
`evaluation\sqlcipher-wasm\examples\browser\Phase0442_SnapshotProbe.html`.
Der Test verwendet nur künstliche Daten und bindet den Server an localhost.
