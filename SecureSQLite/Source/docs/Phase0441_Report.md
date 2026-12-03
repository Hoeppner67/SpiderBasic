# Phase 0.4.4.1 – Untersuchungsbericht

## Ergebnis und Entscheidung

Die isolierte Untersuchung ist durchgeführt; eine vollständige sichere
Snapshot-Schnittstelle ist **nicht freigegeben**. Die
[Abnahmematrix](./Phase0441_AcceptanceMatrix.md) weist zwei technische
Blockierungen aus. Es wurden weder öffentliche Export-/Importfunktionen noch
IndexedDB, automatische Speicherung oder ein neuer WASM-Build implementiert.
Phase 0.4.4.2 wurde nicht begonnen.

Für die nächste Phase wird **DELETE** mit kontrollierter einzelner
MEMFS-Verbindung, `sqlite3_get_autocommit()` und synchroner Kopie der
verschlüsselten Hauptdatei vorgeschlagen. Die Datenbank muss im geprüften
Fall nicht geschlossen werden. Ein materialisiertes Ergebnis bleibt erhalten;
echte aktive SQLite-Statements müssen verhindert bzw. nachweislich
abgeschlossen sein. Die Kopie darf keine Transaktion bestätigen. Ein
zentraler Lebenszyklus-/Operationsmechanismus muss asynchrone Vorgänge,
Schließen, Mehrfachanfragen und weitere Zugriffe kontrollieren. Die einzelnen
Voraussetzungen und der Persistenzvertrag sind in der
[Architekturentscheidung](./SQLite_SnapshotArchitecture.md) beschrieben.

## Tatsächliche Nachweise

- **Eigenständige JavaScript-Browseranwendung:** 12/12 Prüfgruppen in
  Headless Microsoft Edge 158.0.4370.33, SQLite 3.49.2,
  SQLCipher 4.9.0 community. Es wurden bei der überwachten Testseite keine
  externen HTTP-Anfragen festgestellt.
  [Maschinenlesbarer Bericht](../tests/phase0441-edge-result.json).
- **Node.js:** 12/12 bestehende Tests sowie separat die Prüfung mit
  Node 24.18.0 und unverschlüsseltem SQLite 3.53.1 erfolgreich. Die
  separate Engine lehnt in diesem Node-Test unabhängig erzeugte Kopien der
  offenen und geschlossenen Datenbank und das VACUUM-Ziel beim Datenzugriff ab.
- **Kompiliertes SpiderBasic:** Phase-0.4.3-Suite erneut 134/134 und
  Einzelgruppen in Headless Edge bestanden; Phase-0.4.2-Bridge und
  Minimalanwendung bestanden. Die Phase-0.4.1-Browserkernprüfungen
  bestanden 18/18. Absichtlich blockierte Ressourcen und die bereits
  bekannten nativen Referenzfehler bleiben ausdrücklich `FAILED`.
  [Regression 0.4.3](../tests/phase043-edge-result.json),
  [Regression 0.4.1](../tests/phase043-phase041-edge-result.json),
  [Regression 0.4.2](../tests/phase042-edge-result.json).
- **Nicht ausgeführt:** neuer manueller F5-Lauf, neuer WASM-Build,
  Authorizer-Callback, IndexedDB, Quota-/OOM- und Crash-Injektion,
  gleichzeitige Worker/Verbindungen und vollständige Close-/Reopen-
  Fehlerbehandlung. Es wurde keine neue SpiderBasic-Testanwendung benötigt;
  die vorhandene IDE-Integration wurde nicht verändert.

Die Testdatei für einen optionalen manuellen Browserlauf ist
[`Phase0441_SnapshotProbe.html`](../examples/browser/Phase0441_SnapshotProbe.html).
Sie muss über den lokalen Testserver geladen werden; der genaue Startbefehl
steht in der [README](../README.md). Sie startet automatisch, verwendet
ausschließlich künstliche Daten und benötigt gegebenenfalls mehrere hundert
MiB Speicher.

Die Datenvergleiche umfassen leeres Schema, bestätigte und zurückgerollte
Änderungen, Savepoints, mehrere Datenbanken, Unicode, BLOB, Tabellen und
Fremdschlüssel. HMAC-, Struktur- und Fremdschlüsselprüfungen sowie
Schlüssel-/Manipulations-/Kürzungstests sind in
[Konsistenz](./SQLite_SnapshotConsistency.md) und
[Exportsicherheit](./SQLite_ExportSecurity.md) eingeordnet.

## Journal und SQL-Grenze

Alle sechs Modi wurden tatsächlich zurückgelesen. In DELETE war nach
COMMIT und ROLLBACK im Test nur die Hauptdatei vorhanden; TRUNCATE und
PERSIST behielten Journaldateien. In WAL führte die Hauptdatei allein beim
Import zu `no such table`: bestätigte Änderungen lagen im WAL. OFF wird trotz
des einfachen Testverlaufs wegen unzureichender Rollback-/Crash-Sicherheit
ausgeschlossen. Details: [Journalbewertung](./SQLite_JournalModeAssessment.md).

`ATTACH` mit leerem Schlüssel und `sqlcipher_export()` erzeugten im isolierten
MEMFS-Versuch mit künstlichen Daten eine **unverschlüsselte**, ohne Schlüssel
lesbare Zieldatei, die anschließend entfernt wurde. `VACUUM INTO` erzeugte
unter den getesteten Bedingungen ein mit dem ursprünglichen Schlüssel
lesbares, gegen den geprüften falschen Schlüssel und Manipulation geschütztes
Ziel; dies ist keine Freigabe für andere Konfigurationen oder Fehlerfälle.
`rekey`, `journal_mode` und `writable_schema` waren ausführbar;
`load_extension` fehlte. Ein SQL-Keywordfilter genügt nicht.

## Offene Blocker und Fehlerfälle

1. `sqlite3_set_authorizer()` und eine Callback-Brücke sind im verwendeten
   JavaScript-Modul nicht exportiert; der C-Quellcode liegt nicht vor.
   Ein zukünftiger Build und echte Policy-/Umgehungstests sind erforderlich.
   Ein Authorizer schützt nicht gegen beliebiges JavaScript derselben Origin.
2. Der Test für ein aktives SQLite-Statement verwendet einen expliziten
   Testzähler. Die vollständige Kontrolle aller Statements, Verbindungen und
   Reentranz in einem späteren Manager ist noch nicht nachgewiesen.
3. Der vorhandene Adapter verwirft den erzeugten Rohschlüssel nach dem
   Öffnen. Sichere Schlüssel-Lebensdauer, Wiederöffnung und späteres
   Schlüsselpaket sind ungelöst. Der aktuelle WASM-Build benötigt für
   Schlüsselsetzung einen temporären JavaScript-Hex-String.
4. Identitätsbindung, atomare tatsächliche Revisionserfassung, IndexedDB-
   Commit-Verifikation und Wiederherstellung sind nur konzipiert.
   Ohne unabhängigen vertrauenswürdigen monotonen Anker verhindert
   SQLCipher keinen Replay einer älteren gültigen Datei.
5. Dateifehler, fehlende/offene Datenbank, falscher Modus und
   Transaktionszustände wurden isoliert geprüft. Fehler bei Speichermangel,
   Integritätsprüfung im späteren Ablauf, Close/Reopen, Konkurrenz und
   Überschreiben einer alten Sicherung sind konzeptionell geregelt, aber
   nicht praktisch nachgewiesen.

[SQL-Authorizer-Bewertung](./SQLite_SQLAuthorizerAssessment.md) enthält
die erforderlichen zukünftigen WASM-Änderungen.

## Leistung

Einzelmessung in derselben Headless-Edge-Sitzung, synthetische `zeroblob`-
Nutzlasten, MEMFS, keine statistische Wiederholung oder separat kontrolliertes
Warmup. Die tatsächlich verschlüsselten Dateien sind größer als die Nutzlast.
Zeiten umfassen nur Modus-/Transaktionsprüfung und synchrones Kopieren bzw.
das isolierte Kopieren nach Schließen; Schließen ist separat gemessen.
Erstellung, Wiederöffnung, Inhalts-/Integritätsprüfung und IndexedDB sind
nicht in diesen Zeiten. `performance.memory` ist browserspezifisch und
enthält weitere Objekte/Instanzen; es ist keine Peak- oder WASM-
Speichermessung. Nachfolgende Werte sind gerundet; Rohwerte im Edge-Bericht.

| Nutzlast KiB | Datei Bytes | Offen: Snapshot ms | Schließen ms | Geschlossen: Kopie ms | beobachteter JS-Heap Bytes |
|---:|---:|---:|---:|---:|---:|
| 64 | 73728 | 0,1 | 0,0 | 0,1 | 18279747 |
| 1024 | 1077248 | 0,5 | 0,2 | 0,4 | 18279747 |
| 8192 | 8568832 | 2,7 | 0,1 | 3,0 | 91840949 |
| 16384 | 17133568 | 5,3 | 0,0 | 9,1 | 152463439 |
| 32768 | 34263040 | 10,8 | 0,1 | 10,6 | 265439267 |
| 65536 | 68521984 | 27,8 | 0,1 | 35,9 | 485835998 |

Der Kopiervorgang erzeugt mindestens eine zusätzliche vollständige
JavaScript-Bytekopie und blockiert die UI während seiner synchronen Dauer.
Die Schließmessung enthält keine Wiederöffnung; Close-Rückgabewerte prüft der
bisherige Wrapper nicht. Backup-API und `sqlcipher_export` wurden nicht
vergleichbar zeitlich vermessen. Für große Datenbanken sind Speichergrenzen,
UI-Auswirkung und eine andere Architektur weiter zu untersuchen.

SQLCipher 4.9.0, SQLite 3.49.2 und OpenSSL 3.3.2 im vorhandenen Paket bleiben
veraltet. Es besteht **keine Produktionsfreigabe**.
