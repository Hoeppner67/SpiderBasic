# Phase 0.4.7 – Testbericht

## Status: PASS – isolierte Entwicklungsphase

Node.js und Microsoft Edge 158.0.4370.45; ausschließlich synthetische
Daten. Keine Produktionsfreigabe.

| Prüfung | Ergebnis |
|---|---|
| Node-Gesamtsuite | PASS, 99/99 (95 bestehende + 4 Paket-Unit-Tests) |
| Kanonisches Format / HKDF-Domain | PASS; Roundtrip, getrennte Backup-HMAC-Domain, Snapshot- und Commit-HMAC |
| Ungültige Formate | PASS; unbekannte Version/Flags, ungültige Längen, abgeschnittene und angehängte Bytes, widersprüchliche Identitäten/Revisionen |
| Paketmanipulationen | PASS; Envelope, Commit-Metadaten, Commit-Tag, Snapshot und Paket-Tag werden abgewiesen |
| Passwort- und Passwortwechselverhalten | PASS; falsches Passwort, altes Backup mit altem Passwort nach Passwortwechsel, neues Backup mit neuem Passwort und beide falschen Kombinationen |
| Exportzustand | PASS; unbestätigte Änderung abgewiesen; Export verändert Head, Snapshot-Generation, Datenrevision, Commit und Snapshot nicht |
| Leerer Namespace / Bootstrap | PASS; 3 vollständige Backup-Import-/Bootstrap-Roundtrips, Identität, Generation, Revision und Dateninhalte stimmen |
| Offset-/Ownership-Views | PASS; Offset-View wird exakt kopiert, sofortige Eingabemutation verändert den Import nicht |
| Atomare Import-Abbrüche | PASS, 3 gezielte Fault-Injections an unterschiedlichen Schreibpunkten; nach jedem Abbruch leer und erneut importierbar |
| Unbekannter Import-Ausgang | PASS; bestätigter persistenter Zustand wird durch Readback erkannt, Importmethode wurde genau einmal aufgerufen |
| Bestehender Storage | PASS; Import in belegten Namespace abgewiesen, vorhandene Daten bleiben erhalten |
| Import-Nebenläufigkeit | PASS; 3 konkurrierende Bootstrap-Zugriffe während gehaltenem Import-Lock mit `STORAGE_BUSY` abgewiesen |
| Ungültiges Backup vor Zielzugriff | PASS; Authentifizierungsfehler erstellt keinen IndexedDB-Ziel-Namespace |
| Repräsentativer SQLite-Größentest | PASS; 25-MiB-BLOB, Datenbankdatei 26.775.552 Bytes, Paket 26.775.965 Bytes; Export, Paketprüfung, atomarer Import, Bootstrap, Integrität und BLOB-Grenzwerte |
| Vorhandene Regressionen | PASS; Phase-0.4.6-Passwortwechsel, Lock/Unlock, Reload, NormalRestore, Ownership, CAS, Idempotenz, Commit-Auflösung, IndexedDB-Atomarität, Mehrfensterkoordination und Prozessabbrüche |
| SQLCipher-/WASM-Hashes | PASS; Werte unverändert |
| Syntax / Whitespace | PASS; geänderte Module `node --check`, `git diff --check` und untracked-file-Prüfung |

Die 25-MiB-Nutzlast betrug exakt 26.214.400 Bytes. Die SQLCipher-
Datenbankdatei war 26.775.552 Bytes; das vollständige Backup-Paket war
26.775.965 Bytes. Dies ist ein repräsentativer Test und keine Größenmatrix.
Der bereits vorhandene 64-MiB-Bridge-Test bleibt kein Nachweis einer
vollständig unterstützten 64-MiB-SQLite-Datenbank. Der frühere Phase-g-
Nachweis dafür wurde wiederverwendet; öffentliche SpiderBasic-PBI-Dateien
blieben unverändert.

Die Importabbrüche und Unknown-Outcome-Fälle sind Fault-Injection bzw.
synthetische Fehlerzustände, keine tatsächlichen Browser-Quota-Fehler.
Zusätzliche Prozessabbrüche wurden nicht benötigt; die bestehenden
Phase-g-Prozessabbrüche und Restart-Prüfungen wurden im vollständigen
Browserrunner erneut ausgeführt.

## Hashes

- SQLCipher-JavaScript SHA-256:
  `57522152F9C1A0094346599F4301A4A16197B82551068F59A3949FC658B5013F`
- Direkt aus dem JavaScript dekodiertes Embedded-WASM:
  3.216.436 Bytes; SHA-256
  `29F23A15901BE98F9A42731EA42D9D903A89DA9FFE8858C5A27F4311E9801A44`

## Reproduktion

Im Projektverzeichnis:

```powershell
npm test
node tests\phase0452f-browser-runner.mjs
```

Der Edge-Runner verwendet ausschließlich synthetische Daten und führt
neben den Phase-0.4.7-Prüfungen die relevanten vorherigen Browserregressionen,
den regulären Neustart sowie die beiden bestehenden Prozessabbruchszenarien
aus.

## Sicherheitsprüfung

Gezielt geprüft wurden `parseBackupPackage()`, `buildBackupPackage()`,
`validateBackupContents()`, `session.exportBackup()`,
`importPersistentBackup()`, `IndexedDBStorageEngine.importBackupState()`,
`KeyManager.authenticateBackupPackage()`/`verifyBackupPackage()` und die
direkt verwendeten Envelope-, Snapshot-, Commit- und SQLCipher-Bootstrap-
Prüfungen. Kein ungelöster sicherheitskritischer Befund im implementierten
Umfang; die unabhängige gezielte Security-Review fand keine Schwachstellen
in den geprüften Änderungen. Details und Grenzen:
[Phase047_BackupRestore.md](Phase047_BackupRestore.md).

## Zurückgestellt

Atomarer Austausch eines belegten Namespace, UI-Dateidialoge/Downloads,
SpiderBasic-Modulintegration, Cloud, automatische oder inkrementelle
Backups, Recovery, DEK-Rotation, mobile Browser, echte Quota-Fehler,
umfangreiche Stress-/Lasttests und Produktionsfreigabe.
