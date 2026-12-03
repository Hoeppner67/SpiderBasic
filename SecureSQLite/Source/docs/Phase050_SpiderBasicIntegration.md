# Phase 0.5.0 – SpiderBasic-Modulintegration

## Status: PASS – isolierte Entwicklungsphase

Keine Produktionsfreigabe, keine externe Sicherheitszertifizierung,
ausschließlich synthetische Testdaten. Ergebnisse: [Phase050_TestReport.md](Phase050_TestReport.md).
API: [SecureSQLite_API_Reference.md](SecureSQLite_API_Reference.md).

## Ausgangslage und Annahmen

Grundlage ist der Stand nach Phase 0.4.7 (Node 99/99, Edge, 25-MiB-
SQLite-End-to-End, gezielte Sicherheitsprüfung ohne Befund; siehe
[Phase047_BackupRestore.md](Phase047_BackupRestore.md) und
[Phase047_TestReport.md](Phase047_TestReport.md)). Alle bisherigen,
nicht eingecheckten Entwicklungsdateien blieben unverändert.

**Der ursprüngliche Phase-0.5.0-Prompt lag in der Sitzung nicht vor** und
war weder im Repository noch in der Sitzungshistorie auffindbar. Die
Umsetzung beruht daher ausschließlich auf der Aktualisierung zu Phase 0.5.0
(Übernahme der tatsächlich implementierten und getesteten Backup-/Restore-
Funktionen, vier Kernnachweise im kompilierten SpiderBasic-4.00-Kontext,
reduziertes Prüfkonzept). Namen, Dateiaufteilung und Jobmodell der API sind
Entwurfsentscheidungen dieser Phase und müssen gegen den Originalprompt
abgeglichen werden, sobald dieser vorliegt.

## Entscheidungen

| Thema | Entscheidung |
|---|---|
| Neue Datei statt Änderung | `spiderbasic/SecureSQLite.pbi` (Modul `SecureSQLite`). `SQLite.pbi` (synchron, nicht persistent) bleibt unverändert. |
| Asynchronität | Passwort-KDF, IndexedDB, Web Locks und SQL sind asynchron; SpiderBasic hat kein `await`. Alle Operationen sind Jobs mit `Start…()`, `GetJobStatus()` und `FinishJob()`, analog zu `StartInitialize()`. |
| Übernommener Umfang | Anlegen/Entsperren, SQL mit Parametern (Text, Zahl, Fließkomma, NULL, BLOB), Commit und Commit-Auflösung, Sperren/Freigeben, Passwortwechsel, Backup-Export, Backup-Validierung, Backup-Import. |
| Nicht übernommen | NormalRestore-/HistoricalRestore-Dateien, Snapshot-Datei-Export/-Import, Ersetzung vorhandener Datenbestände, DEK-Rotation, Recovery, Test-Hooks. Nur Implementiertes und Getestetes wird veröffentlicht. |
| **Wiederherstellung** | **Auf leere Storage-Namespaces beschränkt.** `StartImportBackup()` validiert vollständig und importiert atomar nur in einen leeren Namespace; belegte Namespaces enden mit `STORAGE_CONFLICT` ohne Änderung. Eine ausdrücklich autorisierte Ersetzung ist weder implementiert noch Teil der API (siehe Phase 0.4.7). |
| Speicherpuffer | SpiderBasic-Speicher ist ein `ArrayBuffer`; die Bridge kopiert ihn beim Übergeben und erzeugt für Rückgaben neue Puffer mit den SpiderBasic-Sichten (`view8`, `viewu8`, `view`). Der Aufrufer behält die Verantwortung für seine eigenen Puffer. |

## Architektur

```
SecureSQLite.pbi  ──►  SecureSQLiteBridge (secure-sqlite-bridge.js, eingefroren)
                          └─ secure-sqlite-runtime.mjs → secure-sqlite-core.mjs
                               └─ persistent-session.mjs (Phase 0.4.5.2e–0.4.7)
```

- `src/phase050/secure-sqlite-bridge.js`: klassisches Skript, definiert
  einmalig die nicht überschreibbare Bridge und lädt die ES-Module nach.
- `src/phase050/secure-sqlite-core.mjs`: Job- und Handle-Verwaltung,
  Parameterbindung, Ergebniszugriff, Pufferkopien, Fehlerabbildung. Alle
  persistenten Operationen werden unverändert an `persistent-session.mjs`
  delegiert; es entsteht kein zweiter Krypto- oder Speicherpfad.
- `Bridge.diagnostics` (Digest, Pufferkopie, Zähler) dient nur den
  Kernnachweisen und ist nicht Teil der PBI-API.

### Auslieferung

`scripts/Build-Phase050.ps1` kompiliert die Testanwendung mit
`sbcompiler.exe` (SpiderBasic 4.00), prüft den SQLCipher-JavaScript-Hash,
kopiert exakt die statische Importhülle der Runtime nach
`dist\phase050\secure-sqlite\` und trägt das Bridge-Skript in das erzeugte
HTML ein. Der Webserver muss `.mjs` mit JavaScript-MIME-Typ ausliefern; der
frühere IDE-Webserver lieferte `.mjs` als `text/plain` (siehe
[SpiderBasic_SQLCipher_Integration.md](SpiderBasic_SQLCipher_Integration.md)).
Die Auslieferung über den IDE-Webserver wurde in dieser Phase nicht geprüft.

## Gezielte Quellcodeprüfung

Geprüft wurden die neuen Funktionen und ihre Grenzen zu den bestehenden
Sicherheitsinvarianten. Eine externe unabhängige Prüfung war nicht gefordert.

| Bereich | Geprüfte Funktionen | Befund |
|---|---|---|
| Schlüsselverwaltung | `startCreate()`, `startOpen()`, `startChangePassword()`, `startExportBackup()` | Passwörter werden unverändert an die vorhandenen Funktionen übergeben; kein Schlüssel- oder DEK-Zugriff in der Bridge. JavaScript-Strings lassen sich nicht überschreiben (Grenze, siehe unten). |
| Key-Envelope / Authentifizierung | `startValidateBackup()`, `startImportBackup()` | Keine eigene Prüflogik; Envelope-, Paket-, Snapshot- und Commit-Authentifizierung bleiben ausschließlich in `persistent-session.mjs`. Falsches Passwort (`ERR_ENVELOPE_AUTH`) und verändertes Paket (`ERR_BACKUP_AUTH`) wurden im kompilierten Kontext bestätigt. |
| Web Locks | `startOpen()`, `startLock()`, `startRelease()` | Handle wird nur nach erfolgreichem Lock/Release entfernt; zweites Öffnen liefert `STORAGE_BUSY` (innerhalb einer Seite und zwischen Tabs bestätigt). |
| Reload-Bootstrap | `startOpen()` nach Reload/Browserneustart | Unverändert über `openPersistentDataset()`; kein Legacy- oder Test-Pfad. |
| Fehlerbehandlung | `describeError()`, `startJob()` | Nur Code und auf 512 Zeichen begrenzte Nachricht; Passwörter und Parameter werden nicht in Fehler übernommen. `AggregateError` behält den Code des ersten Fehlers mit Code. |
| Ressourcenbereinigung | `bind()`, `takeParameters()`, `finishJob()`, `takeBuffer()`, `startValidateBackup()`, `startImportBackup()` | Kopien von BLOB-Parametern, Backup-Eingaben, Exportpuffern und BLOB-Ergebniszellen werden überschrieben. **Befund (behoben):** Die erste Fassung überschrieb Abfrageergebnis-BLOBs beim Freigeben nicht; `finishJob()` tut dies jetzt und ein Node-Test deckt es ab. |
| Eingabegrenzen | `requireString()`, `copyFromSpiderBasicMemory()`, `bind()` | Typ-, Längen-, Index- (1–999), Ganzzahl- und Puffergrenzen (75.498.124 Bytes); Handle- und Job-Tabellen sind begrenzt (64 Sitzungen, 1024 Jobs). |
| Legacy-/Test-Hook-Umgehung | Bridge-Oberfläche | Die Bridge importiert und exportiert keine Test-Hooks. Die Hook-Datei bleibt Abhängigkeit von `persistent-session.mjs`; Same-Origin-Code kann sie wie in den Vorphasen importieren. Dies ist die bekannte, dokumentierte Grenze. |

Keine offene sicherheitskritische Verletzung wurde festgestellt.

## Grenzen

- Passwörter, SQL-Text und Textwerte liegen als unveränderliche JavaScript-
  Strings vor; ihre Löschung wird nicht garantiert. SpiderBasic-eigene
  Speicherpuffer (auch zurückgegebene) gehören der Anwendung.
- Web Locks koordinieren kooperierende Tabs, nicht beliebigen Same-Origin-Code.
  Sitzungs- und Job-Handles sind fortlaufende Ganzzahlen und keine Geheimnisse.
- Ein Backup beweist keine Aktualität; ein vollständiger lokaler Rollback
  bleibt ohne externen Anker unerkennbar. Ein altes Backup benötigt das alte
  Passwort.
- `ColumnType()` unterscheidet nur Text, BLOB und NULL; eine Spalte mit
  doppeltem Namen wird in der Zeilendarstellung zusammengeführt.
- `StartResolveCommit()` wurde im kompilierten Kontext nicht ausgeführt; der
  zugrunde liegende Pfad ist durch die JavaScript-Tests aus Phase 0.4.5.2g
  und 0.4.7 belegt.
- Keine Produktionsfreigabe; kein Git-Commit erstellt.
