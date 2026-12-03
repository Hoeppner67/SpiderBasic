# Phase 0.4.1 – Abschlussbericht

## Ergebnis

**Bewertung: SQLCipher WASM bedingt geeignet** – ausschließlich für eine
isolierte technische Evaluation, nicht als derzeit freigegebene
Produktionsgrundlage.

Die neueste verfügbare WASM-Portierungsversion (npm 1.4.0) wurde lokal
eingebunden. Der Node.js-Smoke-Test besteht bei den wichtigsten SQL-,
Verschlüsselungs-, Export/Import- und Rohschlüsselpfaden. Das Paket enthält
jedoch SQLCipher 4.9.0 / SQLite 3.49.2 / OpenSSL 3.3.2. SQLite 3.49.2 liegt
vor der Behebung von CVE-2026-119591 (ab SQLite 3.54.0), während SQLCipher
4.20.0 bereits verfügbar ist. Daher darf die aktuelle WASM-Portierung nicht
mit der aktuellen SQLCipher-Kernversion verwechselt werden.

Ein neuer Build mit SQLCipher 4.20.0 wurde nicht erstellt: die erforderliche
Nix-/Emscripten-Toolchain ist in dieser Windows-Umgebung nicht vorhanden und
es wurde keine konfigurierte WSL-Distribution gefunden. Ein direkter Aufruf
der Build-Voraussetzungen ergab auch kein `emcc`, `make` oder `nix`. Ein selbst
modifiziertes Binary ohne reproduzierbaren Build und Tests wäre kein
verlässlicher Ersatz.

## Tatsächlich ausgeführt

- `npm ci`/Installation der exakt gepinnten npm-Version und lokale Vendoring-
  Dateien.
- Node.js-Test: Initialisierung, echte SQLCipher-/SQLite-Versionen,
  parameterisierte Abfragen, Unicode/Emoji, NULL, BigInt, BLOB, Transaktion,
  Passwort-/Schlüsselprüfung, Export/Import, Integritätsabfrage und
  Manipulationserkennung.
- Zusätzlich lief die Browser-Testlogik in Node.js mit einem DOM-Shim,
  einschließlich lokalem Export/Import. Dies ersetzt keinen Edge-Test.
- Ein manueller Edge-Bericht (Edge 158.0.0.0; 25.11.2026 16:59 UTC) meldete
  **16 von 16 Prüfungen bestanden**: Initialisierung, SQLite-/SQLCipher-
  Laufzeitversionen, SQL/Parameter/Unicode/BigInt-Ausgabe/BLOB/FK/JOIN,
  COMMIT/ROLLBACK, Export/Import, richtige/falsche/fehlende Passphrase,
  Integritätsprüfungen, 256-Bit-Rohschlüssel, manipulierte und abgeschnittene
  Dateien.
- Ein zusätzlicher manueller Edge-Test nach vollständigem Seitenneuladen
  (25.11.2026 17:02:42 UTC) bestand bei Initialisierung (I-01) und Dateiimport
  (X-02). Die exportierten Testdaten und Unicode wurden wiederhergestellt.
  Damit ist die Wiederherstellung nach Reload nachgewiesen.
- Die später erweiterte Testseite bestand am 25.11.2026 in Headless Edge
  158.0.4370.33 **18 von 18 ausgeführten Kernprüfungen**. Darunter sind
  parallele Initialisierung, Gleitkomma-Bindung, Import mit Unicode/BLOB/JOIN,
  zwei weitere Datei-Rundläufe, eine Hauptdateikopie während aktiver
  Rollback-Transaktion und der Nachweis einer fehlenden bestätigten WAL-Zeile
  in einer isoliert kopierten Hauptdatei. Manuelle Download-/Importdialoge
  waren in diesem automatisierten Lauf nicht enthalten; der frühere manuelle
  Reload-Nachweis gilt für die damalige Testseitenversion. Die ausgegebenen
  Tabellenzeilen liegen in
  [edge-integration-2026-11-25.json](../tests/edge-integration-2026-11-25.json).
- Der vorherige Edge-Lauf hatte Fehler in der Testseite. Diese wurden
  behoben; die korrigierte Version bestand anschließend sowohl den
  Node.js-DOM-Shim als auch den gemeldeten Edge-Lauf.
- Node-Test dauerte rund 1,3 Sekunden in einem Lauf. Das ist kein Benchmark.
- Ein reproduzierbarer Node.js/MEMFS-Benchmark (Windows x64, Node.js 24.18.0,
  ein Aufwärmlauf und fünf Messläufe) wurde ausgeführt; Ergebnisse einschließlich
  der gemessenen Dateigrößen stehen in `Benchmarks.md`. Ein zusätzlicher
  Node-Vergleich mit lokalem SQL.js 1.17.0 wurde für Inserts mit und ohne
  Transaktion ausgeführt; SQL.js lehnte die verschlüsselte Datei beim
  Schemazugriff ab. Unterschiedliche Engines, Speicher und Wrapper machen
  den Vergleich nicht zu einer isolierten Kryptografiemessung.
- Ein automatisierter Headless-Edge-Lauf (158.0.4370.33) maß dieselben
  Operationen und Nutzdatengrößen separat im Browser; Messgrenzen und Werte
  stehen in `Benchmarks.md`.
- Der gebündelte Emscripten-Code bindet seine Zufallsgeräte an WebCrypto.
  Headless Edge beobachtete bei frischen Instanzen mit und ohne Schlüssel
  denselben WebCrypto-Aufruf und dieselben `/dev/urandom`-Leseanforderungen.
  In einer separaten Ausfallprobe meldete der SQLCipher-OpenSSL-Provider bei
  blockiertem WebCrypto einen `RAND_bytes`-/DRBG-Fehler, und das Öffnen
  schlug fehl. Das belegt den getesteten Initialisierungspfad, nicht sämtliche
  OpenSSL-Entropiepfade oder deren kryptografische Qualität.
- npm meldete keine anfälligen npm-Abhängigkeiten; dies deckt die in WASM
  eingebetteten C-Bibliotheken nicht ab.
- `npm audit signatures` bestätigte Registry-Signatur und Attestation des
  npm-Pakets; die zehn Vendor-SHA-256-Prüfsummen stimmten. Ein unabhängiger
  Rebuild oder ein vollständiger Advisory-Audit wurde nicht durchgeführt.

## Noch offen

- SQLCipher 4.20.0 / SQLite 3.54.1 / gepflegter OpenSSL-Build, reproduzierbar
  erstellt und in Edge getestet.
- Vollständiger Audit der OpenSSL-Entropiepfade und der für den konkreten
  Build relevanten Drittanbieter-Advisories; unabhängiger Provenienzvergleich.
- Ein sicherer Snapshot-/WAL-Persistenzpfad, umfassende API-Parität und eine
  Produktionsfreigabe sind nicht Teil dieser Evaluation.

## Phase-Grenze

Phase 0.4.1 ist anhand der 24 Abnahmepunkte abgeschlossen, nicht jedoch für
den Produktiveinsatz freigegeben. Phase 0.4.2 wurde ausdrücklich freigegeben;
deren konkrete Spezifikation lag bei Abschluss dieses Berichts noch nicht vor.
In dieser Evaluation wurden bestehende SecurityLibrary-/SQL.js-Komponenten
nicht geändert und weder IndexedDB-Persistenz, Passwortpakete, Recovery noch
ein SpiderBasic-Modul implementiert.

Siehe `Phase041_AcceptanceMatrix.md` für Einzelstatus.
