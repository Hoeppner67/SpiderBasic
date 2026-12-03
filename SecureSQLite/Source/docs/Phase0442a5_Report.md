# Phase 0.4.4.2a.5 - Abschluss- und Qualitätssicherungsbericht

## Status und Empfehlung

Die isolierte Implementierung ist mit synthetischen Testdaten funktional
geprüft. Der vollständige Node-Lauf bestand 53/53 Tests; vier zusätzliche
Tests mit einem nur im separaten Testbuild verfügbaren Fault-Hook bestanden
4/4. Die Edge-Seite bestand 7/7 Prüfungen einschließlich eines tatsächlichen
Seitenneuladens. Zwei unabhängige Clean Builds mit voneinander getrennten
Emscripten-Caches lieferten identische finale JavaScript- und eingebettete
WASM-Artefakte.

**Die verbindlichen QA-Abnahmekriterien für Phase .5 sind erfüllt.** Die
kontrollierte Fehler-Injektion deckt Metadaten-Read/Revision-Stage,
Commit-Fehler nach dem erfolgreichen Revision-Stage sowie fehlgeschlagenes
Statement-Rollback-Cleanup ab. Die Test-Exports sind ausschließlich im
separaten Fault-Testbuild vorhanden und fehlen im normalen Kandidaten.

Empfehlung: **Phase .5 für den isolierten Evaluationsumfang abschließen**.
Dies ist weder Produktionsfreigabe noch Freigabe für Phase .6. Nicht geprüft
sind reale VFS-/Host-Dateisystemfehler mitten in einem physischen Schreibvorgang,
Stromausfall-/Crash-Konsistenz und persistente Browserablage. Eine zweite
Browser-Engine wurde nicht ausgeführt.

## 1. Implementierung

Die Phase `.5` führt eine STRICT-Singleton-Tabelle
`main.__phase0442a5_meta` ein:

| Spalte | Invariante |
|---|---|
| `id` | INTEGER PRIMARY KEY, einzig zulässiger Wert 1 |
| `schema_version` | INTEGER NOT NULL, aktuell exakt 1 |
| `database_identity` | BLOB, exakt 16 Byte |
| `data_revision` | INTEGER in `1..Number.MAX_SAFE_INTEGER` |

Die zufällige 16-Byte-Identität wird beim Erstellen erzeugt und innerhalb der
verschlüsselten Datenbank gespeichert. Ein erneutes Öffnen liest und
validiert dieselbe Identität und Revision. Ein beschädigtes, fehlendes oder
abweichend definiertes Metadatenschema wird abgewiesen; Phase `.4`-Datenbanken
werden nicht automatisch migriert.

Das C-Bridge aktiviert den SQLite-Preupdate-Hook. Ein erfolgreicher
Autocommit-Schreibbefehl erhöht die Revision einmal, wenn er tatsächlich
mindestens ein `main`-Tabellenzeilenereignis oder eine tatsächliche Änderung
der Schema-Version bewirkt. Innerhalb einer expliziten äußeren Transaktion
erhöht sich die Revision höchstens einmal. Gelesene Daten, Null-Zeilen-
Schreibvorgänge, wirkungslose `IF NOT EXISTS`-/`IF EXISTS`-DDL und Snapshots
ändern die Revision nicht. Ein Update eines gefundenen Datensatzes zählt
aufgrund des Preupdate-Ereignisses auch dann als Änderung, wenn der neue Wert
gleich dem alten ist.

Der neue Revisionswert wird vor dem tatsächlichen äußeren COMMIT in derselben
SQLite-Transaktion geschrieben. Commit-Wiederholungen nach einem
deferred-Foreign-Key-Fehler schreiben ihn nicht ein zweites Mal. Vollständiger
Rollback verwirft Daten- und Revisionsänderung gemeinsam. Jede gewöhnliche
SQL-Anweisung erhält zusätzlich einen privaten C-Savepoint; schlägt sie fehl,
werden auch Teilwirkungen von `ON CONFLICT FAIL` zurückgerollt. Ein
Revisionsüberlauf blockiert die Änderung vor dem Commit.

Savepoints bilden eine C-seitig verfolgte LIFO-Historie. `ROLLBACK TO` setzt
den gespeicherten Dirty-/Revision-Zustand zurück und behält den genannten
Savepoint gemäß SQLite-Semantik bei. `RELEASE` entfernt den Savepoint und die
darüberliegenden verschachtelten Einträge; erst das Freigeben des äußersten
Savepoints committet eine eigene Savepoint-Transaktion. Ein RELEASE innerhalb
einer umgebenden `BEGIN`-Transaktion committet diese nicht.

Ein tatsächlicher Indexaufbau löste im erweiterten Testlauf zusätzlich
`SQLITE_REINDEX` aus. Die Allowlist wurde eng ergänzt: `REINDEX` wird für
gewöhnliche Objekte zugelassen, aber für den reservierten Metadatennamen
abgewiesen. Das ist eine konkrete Korrektur aus der Qualitätssicherung.

## 2. Geänderte und relevante Dateien

- `custom-build/phase0442a5-bridge.c` – Managed-DB-C-Bridge,
  Metadatentabelle/Validierung, Authorizer, Preupdate-Tracking,
  Revisionsstaging, Savepoints und Snapshot-Lock.
- `custom-build/build-phase0442a5.sh` – isolierter Build mit
  `SQLITE_ENABLE_PREUPDATE_HOOK` und begrenzter Exportliste.
- `src/phase0442a5/phase0442a5-database.mjs` – Statement-Routing zur C-Bridge
  und Fehlercode in SQL-Step-Fehlermeldungen.
- `src/phase0442a5/sqlcipher-adapter.mjs`,
  `key-manager.mjs`, `wasm-key-transfer.mjs` – Phase-.5-Lifecycle,
  Metadatenbindung, Snapshot und Restore.
- `src/phase0442a4/snapshot-format.mjs` und
  `snapshot-authenticator.mjs` – opt-in Flag für authentifizierte Phase-.5-
  Snapshots; Phase-.4-Default bleibt unverändert.
- `tests/phase0442a5-database-identity.test.mjs` – fokussierte Node-Tests.
- `custom-build/tests/phase0442a5-fault-injection.test.mjs` – vier Tests
  gegen einen isolierten Build mit nur dort exportiertem Fault-Hook.
- `tests/phase0442a5-browser.mjs` und
  `examples/browser/Phase0442a5_DatabaseIdentityTest.html` – Browserlauf.
- `custom-build/tests/phase0442a3-edge-probe.mjs` – Phase-auswählbarer
  Edge-Runner und Page-Reload-Prüfung.
- `dist/phase0442a5/sqlcipher.mjs` – isoliertes, frisch gebautes Kandidaten-
  Bundle mit eingebettetem WASM.
- `tests/phase0442a5-build-result.json`,
  `tests/phase0442a5-edge-result.json` – maschinenlesbare Build- und
  Browserergebnisse.
- `docs/Phase0442a5_AcceptanceMatrix.md`, dieses Dokument,
  `docs/SQLite_SnapshotAuthentication.md` und `README.md` – aktualisierte
  Phase-/Architekturdokumentation.

Vendor-Dateien, öffentliche `SQLite.pbi`, SecurityLibrary-Produktionscode und
Phase-.3b-Referenzartefakte wurden nicht verändert.

## 3. Regressionstests und Fehlerbehebungen

Die fokussierte Node-Auswahl (`phase0442a5-database-identity` plus
Phase-.4-Snapshot-Authentifizierung) bestand 28/28 Tests. Die vollständige
Projekt-Suite bestand **53/53 Tests, 0 fehlgeschlagen, 0 übersprungen**. Die
separat gestartete Testbuild-Suite bestand **4/4 Tests, 0 fehlgeschlagen,
0 übersprungen**; zusammen wurden damit 57 gezielte/vollständige Node-Tests
erfolgreich ausgeführt.
Darunter liegen 15 neue Phase-.5-Tests, 13 Phase-.4-Snapshot-Tests und die
bestehenden KeyManager-, Zufallsquellen-, Core- und DOM-Shim-Regressionen.

Die Phase-.5-Tests decken ab:

- revisionsneutrale Reads, Null-Zeilen-Änderungen und wirkungslose DDL;
- mehrere effektive Daten-/DDL-Änderungen in einer Transaktion;
- normale und duplizierte verschachtelte Savepoints, `ROLLBACK TO`,
  `RELEASE`, äußerste Savepoint-Commits und vollständige Rollbacks;
- `ABORT`, `FAIL`, `IGNORE`, `REPLACE`, `ROLLBACK` und deferred-FK-Commitfehler;
- Fehler an ungültigen COMMIT-/ROLLBACK-Grenzen und Nutzbarkeit danach;
- Identitäts-/Revisionsstabilität nach Close/Reopen;
- STRICT-Metadatenvalidierung, ungültige gespeicherte Revisionen und
  Revisionsüberlauf ohne teilweise DDL-Änderung;
- direkten und indirekten Tabellenzugriff, Schema- und PRAGMA-Pfade,
  Attach-Versuch, TEMP-Objekte, View- und Triggerzugriff;
- Fehler beim privilegierten Metadaten-Lesen und Revision-Stage, Commit-Fehler
  nach erfolgreichem Revision-Stage mit anschließendem vollständigem Rollback,
  sowie fehlgeschlagenes privates Rollback-Cleanup mit fail-closed-Verhalten
  bis Close/Reopen;
- Phase-.5-Snapshotprofil, HMAC/Restore/Integritätsbindung sowie
  Zurückweisung eines gültig authentifizierten Phase-.4-Profil-0-Snapshots.

Erste QA-Läufe fanden zwei Probleme: Ein veralteter Phase-.5-Build enthielt
noch nicht die spätere Foreign-Key-Konfiguration; danach zeigte `CREATE INDEX`
die fehlende `SQLITE_REINDEX`-Allowlist-Aktion. Der Kandidat wurde aus dem
aktuellen C-Quelltext neu gebaut; die Tests prüfen die korrigierte Index-
Operation. Die initiale Browserseite hatte außerdem zu strenge
Fehlermeldungsassertions und einen noch offenen Testtransaktionszustand; beide
Testfehler wurden behoben und der finale Browserlauf bestand.

## 4. Browser-Ergebnis

Der tatsächliche Browserlauf wurde mit dem vorhandenen DevTools-Protocol-
Harness gegen **Microsoft Edge 158.0.4370.45** (Headless Edge auf Windows)
und das lokale Phase-.5-Bundle durchgeführt. Ergebnis: **7 bestanden,
0 fehlgeschlagen**; zusätzlich wurde die Seite neu geladen und die leere
MEMFS-Instanz erneut initialisiert. Es wurden keine externen Ressourcen
geladen.

Prüfungen: Modulinitialisierung, SQLite 3.54.1/SQLCipher 4.20.0,
Preupdate-Compile-Option, verschlüsseltes Öffnen, Datenbankidentität,
Revision, Close/Reopen, Savepoints, Fehlerrollback, Metadaten-Authorizer,
Phase-.5-Snapshot/Restore und Phase-.4-Profilzurückweisung.

Ein zusätzlicher Phase-.4-Benchmark-/Browserlauf wurde gestartet, lieferte
jedoch keinen abgeschlossenen Report und wird daher nicht als Testergebnis
gezählt. Phase-.4-Snapshotkompatibilität wurde direkt in Browserprüfung B06
und durch die vollständige Phase-.4-Node-Regression geprüft.

`worker` und IndexedDB sind im Browser verfügbar, werden von dieser
Implementierung jedoch nicht benutzt. Der Kandidat verwendet Emscripten
MEMFS. Der Reload-Test bestätigt deshalb ausdrücklich, dass der neue
Page-Kontext keine alte Datenbankdatei erhält; dauerhafte Browserablage,
Worker- und persistente VFS-Integration waren nicht Bestandteil dieser Phase.
Integriertes Chromium wurde für Phase `.5` nicht ausgeführt.

## 5. Build-Reproduzierbarkeit

Verwendet wurden die vorhandenen, gepinnten SQLCipher-4.20.0-/SQLite-3.54.1-
Quellen (SQLCipher Commit
`355d4db92d3404e71faa8088d071a71d767807f4`), OpenSSL 3.5.9 und Emscripten
7.0.1 (`ac0578743420bcbe9a4f77d0b6599c25f8d43702`). `sqlite3.c` und die
Bridge wurden jeweils direkt in zwei neuen Output-Verzeichnissen kompiliert;
beide Läufe verwendeten getrennte, vorher nicht vorhandene Emscripten-Caches.
Der Build bricht bei einer abweichenden `emcc`-Version ab.

Wesentliche Optionen sind `SQLITE_HAS_CODEC`,
`SQLCIPHER_CRYPTO_OPENSSL`, `SQLITE_TEMP_STORE=2`,
`SQLITE_ENABLE_PREUPDATE_HOOK`, die SQLCipher Extra-Init-/Shutdown-Hooks,
Thread-Safety sowie Math-/Percentile-Funktionen. Das Symbol
`sqlite3_preupdate_hook` wurde in beiden neu erzeugten SQLite-Objekten
gefunden; `PRAGMA compile_options` bestätigt `ENABLE_PREUPDATE_HOOK` zur
Laufzeit. Adapter- und Integrationstests prüfen die erforderlichen
Bridge-Exporte.

`-sSINGLE_FILE=1` erzeugt kein separates `.wasm`; der WASM-Stream ist im
JavaScript-Bundle eingebettet. Die beiden finalen `.mjs`-Dateien waren
byteidentisch, ebenso das aus dem Bundle extrahierte und mit
`WebAssembly.Module` validierte WASM:

- JavaScript-Bundle SHA-256:
  `debff2e5f46fe5ba94273a04d27f8e9de6681a751eaf108acc772af65d3043b3`
- eingebettetes WASM (3.214.248 Byte) SHA-256:
  `2c3bd8d4b532a335a71005dbff9d3ac35da906d8a4033ec337bda4332b6f8655`
- Zwischenobjekte waren **nicht** byteidentisch: `sqlite3.o` und
  `phase0442a5-bridge.o` hatten unterschiedliche Hashes. Der Endlink ergab
  dennoch in beiden sauberen Builds dieselben Bundle-/WASM-Hashes. Die Ursache
  der Zwischenobjekt-Abweichungen wurde nicht abschließend ermittelt.

Die normalen Clean Builds I/J verwendeten zuvor nicht vorhandene Output- und
Cache-Verzeichnisse. Ein zusätzlicher Testbuild mit
`PHASE0442A5_TEST_FAULT_INJECTION=1` exportiert
`_phase0442a5_test_inject_fault`; der normale Build exportiert diesen Hook
nicht. Dieser Testbuild ist nicht der auszuliefernde Kandidat.

Für einen separaten Fault-Testbuild müssen frische, voneinander getrennte
Output- und Cache-Verzeichnisse verwendet werden:

```bash
PHASE0442A5_TEST_FAULT_INJECTION=1 \
SQLCIPHER_BUILD_DIR=/path/to/pinned/sqlcipher-build \
OPENSSL_ROOT=/path/to/pinned/openssl-wasm \
EXPECTED_EMCC_VERSION=7.0.1 \
OUTPUT_DIR=/path/to/fresh/fault-build \
EM_CACHE=/path/to/fresh/fault-cache \
bash custom-build/build-phase0442a5.sh

PHASE0442A5_TEST_MODULE=/path/to/fault-build/sqlcipher.mjs \
node --test custom-build/tests/phase0442a5-fault-injection.test.mjs
```

Damit ist die funktionale und finale Artefakt-Reproduzierbarkeit nachgewiesen;
eine vollständige bitidentische Reproduzierbarkeit aller Build-Zwischenstufen
wird ausdrücklich **nicht** behauptet. Einzelne Compilerwarnungen (volatile
Sequenzierung in gepinntem SQLCipher-Code und Emscripten-Deprecated-
`allocateUTF8`) blieben bestehen; die Builds waren erfolgreich.

Alle Fingerprints und Compileroptionen stehen in
[`phase0442a5-build-result.json`](../tests/phase0442a5-build-result.json).

## 6. Sicherheitsprüfung

Der fokussierte Security-Review fand **keine bestätigten ausnutzbaren
Schwachstellen** im geprüften Phase-.5-Umfang. Die Kernkontrollen sind:

- Die reservierte Tabelle ist eine STRICT-Tabelle mit exakt validiertem
  Schema und genau einem zulässigen Datensatz.
- Der Authorizer verweigert direkte Lese-/Schreib-/DDL-/PRAGMA-Zugriffe und
  lehnt die Verwendung über View/Trigger bei tatsächlicher Ausführung ab.
  `ATTACH`, nicht erlaubte TEMP-Objekte und nicht aufgelistete PRAGMAs
  scheitern standardmäßig.
- Es gibt keinen öffentlichen Authorizer-Bypass. Nur fest codierte C-
  Operationen verwenden den internen Privilegierungszustand und setzen ihn
  nach SQLite-Rückgaben zurück.
- Revision und Nutzeränderungen teilen dieselbe Transaktion; Revision wird
  vor Commit gestaged und Rollbacks verwerfen beides.
- Restore authentifiziert vor WASM-FS-Import und SQLCipher-Öffnung; danach
  vergleicht es Datenbankidentität/-revision und prüft Integrität, bevor die
  Schlüsselreferenz übertragen wird.
- SQLCipher-Schlüsseltransfer bleibt im vorhandenen KeyManager; die neue
  öffentliche Datenbank-Session-Oberfläche erhält keinen Raw-Key-Zugriff.

Der fokussierte Security-Review fand auch für die ergänzten Testhooks keine
bestätigten Probleme. Der Review und die Tests sind keine formale Verifikation.
Die Hooks erzwingen definierte C-Fehlerpfade; sie ersetzen keine physischen
VFS-/Host-Dateisystemfehler mitten im Schreibvorgang. Ebenso unbewiesen sind
Stromausfall-/Crash-Konsistenz und eine Laufzeitbedrohungsanalyse des
Produktiv-Integrationspfads.

## 7. Offene Aufgaben und Einschränkungen

1. Eine zweite echte Browser-Engine (Chromium) wäre zusätzliche, nicht
   verbindliche Evidenz.
2. Echte Host-Dateisystem-/VFS-I/O-Fehler mitten im Schreiben,
   Stromausfall-/Crash-Konsistenz sowie persistente Browser-VFS-/Worker-
   Integration und Anti-Rollback bleiben außerhalb des nachgewiesenen Umfangs.

Die Phase `.5` ist für den isolierten QA-Umfang abgeschlossen und bleibt
synthetisch. Keine Produktionsfreigabe, Migration bestehender Phase-.4-
Datenbanken oder Erlaubnis für Phase `.6` ist erteilt. Es wurde keine weitere
Entwicklungsphase begonnen.
