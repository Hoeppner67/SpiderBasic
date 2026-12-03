# SQLCipher-WASM: Build-Inventar und Konsolidierungsstand

Stand: 2026-11-26. Dies ist die Bestandsaufnahme für Phase 0.4.4.2a, keine
Produktionsfreigabe. Versionen und Testresultate sind pro Build-Zweig
aufgeführt; Resultate eines Kandidaten dürfen nicht auf einen anderen
übertragen werden.

## Kandidatenübersicht

| Kandidat | SQLCipher / SQLite | OpenSSL | Emscripten | Herkunft und Build | Nachweisstatus |
|---|---|---|---|---|---|
| Vendortes npm-Paket `@7mind.io/sqlcipher-wasm` 1.4.0 | 4.9.0 / 3.49.2 | 3.3.2 | 4.0.12 | In `vendor/` eingefrorene Distribution. Das Paket dokumentiert die Versionen und seinen Buildpfad; ein eindeutiger Quellcommit der vendorten Binärdateien ist nicht festgehalten. SHA-256 der Dateien stehen in `vendor/SHA256SUMS.txt`. | Laufzeit und Integrationsregressionen wurden in den Phasen 0.4.1–0.4.3 geprüft. |
| Isolierte 4.9-Referenzbuilds | 4.9.0 / 3.49.2 | 3.3.2 | 4.0.12 | Portierungsrepository `ecb5b2d977b302ba7a94bd0bd0868433a2fdb627`; SQLCipher-Quelle `c7e811b399379c948b423872ad7ba91d2ce38434`. Zwei stabilisierte Builds verwenden einen festen OpenSSL-Prefix und normalisierte Build-/Archivparameter. | Zwei stabilisierte Referenzen waren untereinander reproduzierbar. Die Reproduktion diente als Vergleichsbasis, nicht als Updateempfehlung. |
| SQLCipher-4.20-Update mit OpenSSL 3.3.2 | 4.20.0 / 3.54.1 | 3.3.2 | 4.0.12 | SQLCipher-Commit `355d4db92d3404e71faa8088d071a71d767807f4`. Der Portierungs-Patcher erwartete einen in 4.20 entfernten NSS-Abschnitt; der isolierte Patch `sqlcipher-420-missing-nss.patch` behandelt dessen Fehlen. | Kompiliert; allgemeine Upstream-, Node-, Edge-, SpiderBasic- und Snapshot-Regressionen bestanden in den protokollierten Läufen. |
| SQLCipher-4.20-Update mit OpenSSL 3.5.9 | 4.20.0 / 3.54.1 | 3.5.9 | 4.0.12 | Isolierter OpenSSL-Updatezweig, unter anderem mit `openssl-359-experiment.patch`. | Kompiliert, aber der Projekt-Node-Lauf bestand nur 11/12: Entropiefehler werden anders propagiert. OpenSSL 3.5.9 ist hier kein freigegebener Produktionskandidat. |
| SQLCipher-4.20-Update mit OpenSSL 3.5.9 | 4.20.0 / 3.54.1 | 3.5.9 | 7.0.1 | Separater Emscripten-7.0.1-Zweig. Die Kandidaten-Node-Harness-Prüfungen wurden repariert; beide sauberen Builds wurden mit reproduzierbaren Umgebungsparametern erzeugt. | Kandidaten-Node 6/6; Browserkern 18/18, SpiderBasic 134/134 und Snapshot-Regressionsgruppen 12/12 auf beiden Builds. Bitidentische Reproduktion nachgewiesen. |
| Entropie-gepatchte SQLCipher-4.20-Kandidaten | 4.20.0 / 3.54.1 | 3.5.9 | 4.0.12 und 7.0.1 | Getrennte Kandidaten mit `openssl-359-emscripten-entropy.patch`; die Emscripten-spezifische `getentropy()`-Route wird umgangen. Fail-closed-Wrapper-Änderungen liegen ebenfalls als isolierte Experimente vor. | Gezielte Node- und Edge-Entropieprüfungen einschließlich injizierter Fehler bestanden. Die Änderungen sind nicht in Vendor/SpiderBasic integriert; rohe Emscripten-Aufrufe und vollständige Bereinigung sind nicht abgedeckt. |
| Phase-0.4.4.2-Snapshot-Kandidat | Laufzeit bestätigt: 4.9.0 / 3.49.2 | Laufzeit bestätigt: 3.5.9 | 7.0.1 (`ac0578743420bcbe9a4f77d0b6599c25f8d43702`) | Der emsdk-7-Portierungscheckout `sqlcipher-emsdk701-experiment` (Portierungs-HEAD `ecb5b2d977b302ba7a94bd0bd0868433a2fdb627`) pinnt in `flake.nix` SQLCipher `v4.9.0`. Sein `sqlite3.o` hat SHA-256 `120fc4fa6146cc60a3a8306fd109f05c79dc6e8f7d40b441309d8c86437cb933`; das OpenSSL-Archiv hat SHA-256 `71a496054c6d93926356c87b5c6f4469189103f857442c5cd9e019d835be9971`. Der Buildzweig setzt OpenSSL auf 3.5.9 und wendet den Emscripten-Entropiepatch an; sein `lib.sh` behandelt fehlende NSS-Amalgamationsmarker. | Chromium 150: 12 bestanden, 1 erwartete NoAntiRollback-Grenze, 0 fehlgeschlagen; Runtime bestätigt SQLCipher/SQLite/OpenSSL; Node 12/12. Microsoft Edge wurde damit nicht nachgewiesen. |
| Isolierte Clean-Builds `phase0442a-clean` + `phase0442a-repro` | 4.20.0 / 3.54.1 | 3.5.9 | 7.0.1 (`ac0578743420bcbe9a4f77d0b6599c25f8d43702`) | SQLCipher-Commit `355d4db92d3404e71faa8088d071a71d767807f4`; zwei separate WSL-Buildcheckouts mit Entropiepatch. Reproduzierbar mit festem OpenSSL-Prefix, `SOURCE_DATE_EPOCH=0`, `TZ=UTC`, `LC_ALL=C` und normalisierten ZIP-Zeitstempeln. `libcrypto.a` SHA-256 `fbe86efcd79dafb16dbe9d5eb2070b2315869bc14d065d31519a61eac8855425`; SQLCipher-Objekt `0bc970c4d7da5a0e737c755344185db3f41088ac44db5beb3a21af21d5dcfb97`; Bridge-Modul `7f6c6833f215ed95f5e632111bcae65949a4d63c2338e5ac0a78b51109574705`. | Chromium 150 und headless Edge 158: SQLCipher 4.20.0 community / SQLite 3.54.1 / OpenSSL 3.5.9; je Lauf 12 bestanden, 1 erwartete NoAntiRollback-Grenze, 0 fehlgeschlagen. Browserkern 18/18, SpiderBasic 134/134, Snapshot 12/12 und Kandidaten-Node 6/6. Beide Builds bitidentisch; Produktionsfreigabe bleibt blockiert. Manifest und Ergebnisse sind separat verlinkt. |

Die Quellen und Versionsangaben der isolierten Kandidaten sind im
[Phase-0.4.S.2-Fortschrittsbericht](../custom-build/docs/Phase04S2_Progress.md),
der [Abhängigkeitsübersicht](../custom-build/docs/SQLCipher_DependencyVersions.md)
und der [Entropieanalyse](../custom-build/docs/Phase04S24_EntropyAnalysis.md)
festgehalten. Der Phase-0.4.4.2-Stand ist in
[Phase0442_Report.md](./Phase0442_Report.md) beschrieben.
Der separate 4.20.0-Clean-Build und seine kandidatenbezogene Probe stehen in
[Phase0442a_Report.md](./Phase0442a_Report.md) und
[Phase0442a_AcceptanceMatrix.md](./Phase0442a_AcceptanceMatrix.md).

## Warum Phase 0.4.4.2 SQLCipher 4.9.0 verwendet

Der Abschlussbericht bezeichnet den Phase-0.4.4.2-Kandidaten als SQLCipher
4.9.0 / SQLite 3.49.2. Die aktualisierte Browserprobe hat diese
Laufzeitversionen sowie OpenSSL 3.5.9 bestätigt. Die Ursache liegt in der
gewählten Buildbasis:

1. `build-phase0442.sh` erhält `SQLCIPHER_BUILD_DIR` und `OPENSSL_ROOT` von
   außen und linkt vorhandene Objektdateien/Bibliotheken. Es prüft die
   Emscripten-Version, nicht aber SQLCipher-, SQLite- oder OpenSSL-Versionen.
2. Der passende emsdk-7-Portierungscheckout `sqlcipher-emsdk701-experiment`
   pinnt im `flake.nix` ausdrücklich SQLCipher `v4.9.0`; sein vorhandenes
   Objekt meldet SQLite 3.49.2 und sein OpenSSL-Archiv entspricht dem im
   Browser gemessenen Provider OpenSSL 3.5.9. Diese Quellenwahl, nicht eine
   Inkompatibilität der Bridge, erklärt den älteren Datenbankkern.
3. Die ursprüngliche Browserprobe schrieb `dependencyCandidate` als feste
   Metadaten in den Bericht und prüfte nur, dass `PRAGMA cipher_version`
   eine Zeile zurückliefert; sie verglich den Laufzeitwert nicht mit 4.9.0.
   Eine ergänzte Inventurprobe bestätigt inzwischen die Laufzeitwerte
   SQLite 3.49.2, SQLCipher 4.9.0 und OpenSSL 3.5.9
   ([Ergebnis](../tests/phase0442a-chromium-inventory.json)).
4. Der SQLCipher-4.20.0-Quellcheckout (`355d4db92d3404e71faa8088d071a71d767807f4`)
   und aktualisierte Buildzweige existieren getrennt, wurden aber nicht als
   SQLCipher-Quellpin in diesen emsdk-7-Portierungscheckout übernommen. Die
   neuen Kandidaten hatten zudem offene
   Entropie-, Test- und Freigabefragen; diese erforderten eine getrennte
   Validierung, nicht die unkommentierte Wiederverwendung des alten
   Quellpins.

Damit lautet das belastbare Ergebnis: **Phase 0.4.4.2 verwendete den
Emscripten-7-Portierungscheckout, dessen Flake weiterhin SQLCipher v4.9.0
pinnt; die aktuell gemessene Laufzeit stimmt mit diesem Objektbestand
überein.** Die genaue Aufrufzeile und Werte der Umgebungsvariablen stehen
nicht im Link-Log, die Objekt-Hashes wurden nachträglich aus dem passenden
Checkout ermittelt. Es gibt keinen Beleg, dass die C-Brücke technisch
inkompatibel mit SQLCipher 4.20.0 ist.

## C-Exports, Schlüssel und Authorizer nach Kandidat

| Fähigkeit | Vendorte Buildbasis | Phase-0.4.4.2-Kandidat | 4.20.0-Kandidaten |
|---|---|---|---|
| `sqlite3_set_authorizer`-Callback über eine kontrollierte C-Brücke | Nicht über die bestehende Moduloberfläche verfügbar; Phase 0.4.4.1 nennt dies als Blocker. | In isoliertem C-Code ergänzt und in der Chromium-Probe getestet. | `phase0442a-clean`: ausgewählte Bridge-Exports und Authorizer-Prüfungen auf 4.20.0 in Chromium getestet; noch keine öffentliche API-Integration. |
| Transaktionszustand und alle offenen Statements | `sqlite3_txn_state`/`sqlite3_next_stmt` nicht verfügbar über die getestete Moduloberfläche. | `phase0442_transaction_state`, `phase0442_open_statement_count` und geprüfter Close ergänzt; Snapshot-Probe deckt die kontrollierten Wrapper-Aufrufe ab. | `phase0442a-clean` und Reproduktion: Transaktions-/Statement-Exports, Snapshot- und SpiderBasic-Regressionen bestanden; keine öffentliche API-Integration. |
| Schlüsselübergabe | Bestehende Referenzpfade umfassen Passphrase und getrennte Raw-Key-Kompatibilitätsprüfungen; daraus folgt keine neue interne 32-Byte-Schlüsselverwaltung. | UTF-8-Passphrase wird als Bytes an `sqlite3_key()` übergeben. Das ist **nicht** die nun geforderte unabhängige Zufallsschlüsselarchitektur. | Passwort-/Raw-Key-Kompatibilität zwischen ausgewählten Builds wurde getestet; ein geschützter 32-Byte-C-Wrapper für Phase 0.4.4.2 ist nicht nachgewiesen. |
| Entropie-Fail-Closed-Verhalten | Alte OpenSSL-3.3.2-Referenz hat nicht den später analysierten 3.5.9-Fehlerpfad. | 3.5.9-Objekte, aber keine integrierte neue Schlüsselverwaltung oder vollständige Entropie-Fehlerbehandlung belegt. | Entropiepatch und Wrapper wurden separat geprüft; keine Integration in öffentliche Adapter/Vendor-Artefakte. |

Der Phase-0.4.4.2-Stand ist weiterhin ein technischer Prototyp. Die
Authorizer-Allowlist ist kein Schutz gegen beliebiges JavaScript derselben
Origin. Sie gewährt außerdem keine Berechtigung, den Authorizer in einer
späteren allgemeinen öffentlichen API zu deaktivieren.

## Saubere Builds und Provenienz

- Für den vendorten npm-Build liegen Paketversion, Prüfsummen und
  Builddokumentation vor; ein eindeutiger Quellcommit der Binärdateien und
  eine unabhängige bitidentische Reproduktion sind nicht nachgewiesen.
- Die historischen 4.9.0-Referenzen enthalten explizite Quellencommits und
  zwei stabilisierte, untereinander reproduzierbare Ergebnisse.
- Die 4.20.0-Zweige wurden in isolierten Checkouts kompiliert. Für
  `phase0442a-clean` und `phase0442a-repro` sind SQLCipher-Quellcommit,
  OpenSSL-Archivhash, Entropiepatchhash, Objekt-/Modulhashes, Toolchain,
  reproduzierbare Buildparameter und Buildlogs im
  [Buildmanifest](../custom-build/phase0442a/build-manifest.json)
  festgehalten. Beide Builds stimmen über 985 OpenSSL-Archivmitglieder und
  alle protokollierten Folgeartefakte bitgenau überein.
- Phase 0.4.4.2 war nur ein Link gegen vorhandene Objektdateien. Die
  ausgewählte Checkout-Konfiguration und Objekt-Hashes sind jetzt
  identifiziert; ein archiviertes Eingabemanifest mit exakter Aufrufzeile und
  allen Quellen-/Patchhashes fehlt weiterhin.
- Für OpenSSL 3.3.2 ist der geprüfte Quellarchiv-Hash
  `2e8a40b01979afe8be0bbfb3de5dc1c6709fedb46d6c89c10da114ab5fc3d281`,
  für OpenSSL 3.5.9
  `603f5602e2eef00d77fbd429d34dcd5822bb301757a1bc9cdb24c670f1eb859a`.
  Die Signaturen wurden geprüft; die verwendeten Dokumente belegen keine
  unabhängige Vertrauenskette für den jeweiligen Signaturschlüssel. Ein
  OpenSSL-Git-Commit ist nicht festgehalten.
- Der aktuelle Arbeitsbereich hat in der Root-Git-Ansicht keinen Commit
  (`git log` meldet, dass `main` noch keine Commits enthält). Daher kann ein
  lokaler Repository-Commit nicht als Herkunftsnachweis für die
  Evaluationsdateien verwendet werden.

## Zwischenfazit und nächste Schranke

Die Entwicklungszweige sind **inventarisiert; zwei isolierte 4.20.0-Clean-
Builds wurden reproduzierbar erstellt und geprüft**. SQLCipher-/Bridge-
Integration, Browserkern, Snapshot-, SpiderBasic- und Kandidaten-Node-
Regressionen bestanden auf den dokumentierten Builds. Die 4.9.0-Basis bleibt
als Referenz nützlich, darf aber nicht stillschweigend als Zielbuild
fortgeführt werden. Entropie-/Lieferkettenbewertung, OpenSSL-Freigabe und
Schlüssel-/Anti-Rollback-Architektur bleiben offene Schranken; dies ist keine
Produktionsfreigabe.

Als nächste Schritte bleiben die OpenSSL-Sicherheitsprüfung nach Verfügbarkeit
der angekündigten Version 3.5.10 und die Spezifikation der Raw-Key-, Snapshot-
Authentifizierungs- und unabhängigen Anti-Rollback-Architektur. Vendor-Dateien
und die öffentliche `SQLite.pbi`-Schnittstelle bleiben unverändert. Der neue
Build ist keine Produktionsfreigabe.

## Phase 0.4.4.2a.6b - reaktivierte Toolchain und unabhängige Builds

The pinned Emscripten 7.0.1 SDK was already installed at
`/home/sqlcipher-build/sqlcipher-tools/emsdk`. WSL had started as `root`
without the SDK on `PATH`; no compiler installation or substitution was
needed. Use the unprivileged build account and activate the existing SDK:

```sh
wsl.exe -d Ubuntu-24.04 -u sqlcipher-build -- bash -lc \
  "source /home/sqlcipher-build/sqlcipher-tools/emsdk/emsdk_env.sh && emcc --version"
# 7.0.1 (ac0578743420bcbe9a4f77d0b6599c25f8d43702)
```

The Nix profile's Emscripten 4.0.12 was not used. For each clean build, set a
fresh output directory and a different fresh `EM_CACHE`; the pinned SQLCipher
and OpenSSL inputs remain:

```sh
export SQLCIPHER_BUILD_DIR=/home/sqlcipher-build/phase0442a5-build
export OPENSSL_ROOT=/home/sqlcipher-build/phase0442a-clean/target/build/emcc-7.0.1/openssl-wasm
export EXPECTED_EMCC_VERSION=7.0.1

EM_CACHE=/home/sqlcipher-build/phase0442a6b-cache-20261126172013-I \
OUTPUT_DIR=/home/sqlcipher-build/phase0442a6b-clean-20261126172013-I \
bash /mnt/c/Users/Thors/Documents/Entwicklung/SpiderBasic/evaluation/sqlcipher-wasm/custom-build/build-phase0442a5.sh

EM_CACHE=/home/sqlcipher-build/phase0442a6b-cache-20261126172013-J \
OUTPUT_DIR=/home/sqlcipher-build/phase0442a6b-clean-20261126172013-J \
bash /mnt/c/Users/Thors/Documents/Entwicklung/SpiderBasic/evaluation/sqlcipher-wasm/custom-build/build-phase0442a5.sh
```

Both output files `sqlcipher.mjs` have SHA-256
`debff2e5f46fe5ba94273a04d27f8e9de6681a751eaf108acc772af65d3043b3`.
Independently extracted embedded WASM is 3,214,248 bytes with SHA-256
`2c3bd8d4b532a335a71005dbff9d3ac35da906d8a4033ec337bda4332b6f8655`.
Thus final artifacts are bit-identical and runtime/regression behavior is
functionally reproducible in this pinned WSL environment. This is not a
cross-platform reproducibility claim.

The raw SQLite and bridge LLVM bitcode object hashes differ. Disassembling
both builds and comparing the full textual IR after normalizing the output
and cache paths shows identical IR. The byte differences are confined to
ModuleID and debug-info references containing those distinct paths; they do
not produce different linked JavaScript/WASM artifacts.

The normal candidate exports the expected C/WASM API and `PRAGMA
compile_options` confirms `ENABLE_PREUPDATE_HOOK`, `HAS_CODEC`,
`TEMP_STORE=2`, the SQLCipher extra-init/shutdown hooks, math/percentile
functions, and `THREADSAFE=1`. The normal build does not export the
test-only fault injector. A separate fresh test build enables the injector
and passes all four fault-injection regressions.

Complete input/output hashes, cache paths, required exports/options, test
counts, and remaining compiler warnings are in
[`phase0442a6b-build-result.json`](../tests/phase0442a6b-build-result.json).
