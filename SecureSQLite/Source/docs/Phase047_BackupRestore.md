# Phase 0.4.7 – Verschlüsselter Backup-Export und Import

## Status: PASS – isolierte Entwicklungsphase

Implementiert im internen SecureSQLite-Persistenzpfad. Keine
Produktionsfreigabe, keine externe Sicherheitszertifizierung und keine
Änderung an öffentlichen SpiderBasic-PBI-Dateien.

## Interne Funktionen

- `session.exportBackup({ password })` exportiert den bestätigten Zustand als
  eigenständigen `Uint8Array`.
- `validatePersistentBackup({ module, backupBytes, password })` führt die
  vollständige Offline-Prüfung in einem isolierten temporären
  SQLCipher-Kontext aus und liefert nur Identitäts- und Revisionsmetadaten.
- `importPersistentBackup({ module, databaseName, backupBytes, password })`
  validiert zuerst vollständig und importiert dann atomar ausschließlich in
  einen leeren Storage-Namespace. Die Funktion gibt keine entsperrte Session
  frei. Das Öffnen erfolgt danach über `openPersistentDataset()`.

Die APIs sind interne ECMAScript-Modul-Exporte und keine SpiderBasic-PBI-
oder Benutzeroberflächenfunktion. Dateidialoge, Downloads und Dateizugriff
bleiben späterer Integration vorbehalten.

## Paketformat und Commit-Historie

Das kanonische Format `SBBACK01`, Version 1, ist in
[SQLite_BackupPackageConcept.md](SQLite_BackupPackageConcept.md) vollständig
beschrieben. Es enthält Dataset-/Schlüsselidentität, aktuelle Revisionen,
Vorgängerrevisionen des Commits, Operations-ID, 124-Byte-Key-Envelope,
Commit-Tag und vollständigen authentifizierten Snapshot. Alle Felder sind
Big-Endian; Padding, unbekannte Flags, unbekannte Versionen und zusätzliche
Bytes werden abgewiesen. Die Paketlänge ist auf 75.498.124 Bytes begrenzt.

Die Bootstrap-Implementierung liest für den aktuellen Head genau den
zugehörigen Snapshot, das bestätigte Commit-Objekt und das Key-Package.
Ältere Commit-Datensätze oder Snapshots werden für dessen Authentifizierung
nicht benötigt. Der aktuelle Commit enthält die kryptografisch gebundenen
Vorgängerrevisionen; die Engine-Retention kann vorherige Commit-Datensätze
löschen. Das Paket bewahrt diese aktuell gespeicherten Werte, ergänzt aber
keine nicht vorhandene Historie und übernimmt keine überflüssigen
historischen Snapshots.

## Kryptografischer Ablauf

1. Der bestehende Key-Envelope-Parser prüft Format, Identitäten und feste
   PBKDF2-Parameter, bevor eine 600.000-Iterationen-KDF ausgeführt wird.
2. Das Backup-Passwort entsperrt den enthaltenen DEK. Dieser bleibt im
   KeyManager und wird nicht exportiert.
3. Ein HKDF-SHA-256-Schlüssel mit der separaten Domain
   `SecurityLibrary/v1/backup-package-authentication/hmac-sha256`
   prüft den Paket-HMAC über Header, Envelope, Commit-Metadaten, Commit-Tag
   und vollständigen Snapshot.
4. Der vorhandene Snapshot-HMAC und der commitgebundene HMAC werden separat
   geprüft.
5. `openBootstrapSession()` öffnet die entschlüsselte SQLCipher-Datei in
   einem isolierten temporären Kontext. Identität und Revision, SQLCipher-
   Cipher-Integrität, SQLite-Integrität und Foreign Keys werden geprüft.
6. Temporäre Dateien, Schlüsselreferenzen und kontrollierbare Bytepuffer
   werden vor Abschluss bereinigt. Ein nicht erfolgreich bereinigter oder
   geschlossener Kontext gilt nicht als erfolgreich validiert.

Das Paket verschlüsselt die sichtbaren Verwaltungsmetadaten nicht zusätzlich.
Sichtbar sind Identitäten, Revisionen, Operations-ID, Größen, das
passwortverschlüsselte Envelope sowie SQLCipher-Chiffretext. Weder Passwort
noch ungeschützter DEK werden in die Datei serialisiert.

## Export

Der Session-Wrapper serialisiert den Export mit SQL-Aufrufen, Commit,
Passwortwechsel und Lock. Export ist nicht erlaubt bei einem ungeklärten
Commit oder unbestätigten Datenänderungen. Der Export vergleicht den
In-Memory-Head mit dem persistenten Head, prüft Commit und Snapshot mit dem
aktiven Schlüssel und reauthentifiziert das Envelope-Passwort. Eine
HMAC-Challenge bestätigt, dass das Passwort-Envelope denselben DEK enthält
wie die aktive Session.

Es wird kein Snapshot neu erzeugt und kein Commit ausgeführt. Snapshot-
Generation, Datenrevision, Managementrevision, Head und Datenbestand bleiben
unverändert. Ohne gültiges Envelope-Passwort oder bei widersprüchlichem
Storagezustand wird kein Paket ausgegeben.

## Validierung und Import

Die Parser-Kopie des Quell-Bytepuffers erfolgt synchron und ist durch die
Formatobergrenze limitiert. Danach werden Magic, Version, Flags, Header-,
Operations-ID-, Envelope-, Snapshot- und Gesamtlänge sowie alle Integer
validiert. Eingaben aus Offset-Views werden auf den exakten sichtbaren
Bereich kopiert; spätere Mutation des Quellpuffers ändert die validierte
Kopie nicht.

Der Import validiert Envelope, Paket-HMAC, Snapshot-HMAC, Commit-HMAC und
SQLCipher-Inhalt vollständig, bevor er den Ziel-Namespace öffnet. Unter
exklusivem Web Lock prüft eine einzelne strikte IndexedDB-Transaktion alle
Stores auf Leere und fügt Head, einzelnen aktuellen Snapshot, Commit und
Key-Package atomar hinzu. Eine bereits vorhandene oder teilweise gefüllte
Storage-Instanz wird nicht ersetzt. Nach Import wird persistent exakt gegen
das validierte Paket zurückgelesen.

Bei Transaktionsabbruch bleibt der Namespace ohne Dataset-Datensätze. Bei
unklarem Ausgang wird genau einmal nachgelesen: exakte Paketgleichheit
bestätigt den Import, nachgewiesene Leere erhält den ursprünglichen Fehler,
ein anderer oder nicht lesbarer Zustand bleibt ein Fehler. Es gibt keinen
automatischen Retry und keine Session-Veröffentlichung während des Imports.

### Ersetzung vorhandener Datenbestände

Nicht implementiert. Die Phase enthält keine Atomaritäts- oder
Unknown-Outcome-Lösung zum Ersetzen von Heads, Commit-Historie, Snapshots
und Envelopes in einem bestehenden Namespace. Ein Import in einen nicht
leeren Namespace scheitert mit `STORAGE_CONFLICT`; die vorhandenen Datensätze
bleiben unverändert. Eine ausdrückliche Replace-API ist ein separater
Architekturentscheid und für PASS im Phase-0.4.7-Kernumfang nicht notwendig.

## Passwortwechsel und ältere Backups

Ein Backup enthält das Envelope, das beim Exportzeitpunkt gültig war.
Ein späterer lokaler Passwortwechsel schreibt die bereits exportierte Datei
nicht um. Ein altes Backup wird weiterhin mit dem damaligen Passwort
validiert; ein neueres mit dem neuen Passwort. Der Passwortwechsel widerruft
keine Envelope-Kopien und rotiert den DEK nicht. Es gibt keinen Recovery-Key
und keine Passwortwiederherstellung. Ein authentifiziertes Backup ist kein
Frischebeweis; ein vollständiger lokaler Rollback bleibt ohne unabhängigen
Anker unerkennbar.

Das Importieren eines älteren Backups in einen leeren Namespace ist eine
explizite Wiederherstellungsaktion. Es schwächt `NormalRestore` für eine
bereits geöffnete Session nicht ab und übernimmt nicht automatisch den
aktuellen lokalen Namespace.

## Gezielte Sicherheitsprüfung

Die geänderten Grenzen wurden unabhängig geprüft: Binärformat-Parser,
Längen- und Integerbegrenzungen, Paket-HMAC und HKDF-Domain-Trennung,
KeyManager-Schlüsselbesitz, Passwortpfad, Commit-/Snapshot-Prüfung,
SQLCipher-Validierung, Import-CAS/Atomizität, Lock-Rennen, Unknown Outcomes,
Pufferbereinigung und Nichtüberschreiben bestehender Daten.

**Befund:** Keine ungelösten sicherheitskritischen Befunde im implementierten
Phase-0.4.7-Umfang. Die Prüffunktionen, tatsächliche Ergebnisse und
verbleibenden Grenzen sind in diesem Dokument und
[Phase047_TestReport.md](Phase047_TestReport.md) festgehalten. Die
unabhängige gezielte Security-Review fand keine Schwachstellen in den
geprüften Änderungen.

## Sicherheitsgrenzen und zurückgestellte Arbeit

- Eine Backup-Datei kann vollständig authentisch und trotzdem veraltet sein.
  Es gibt keinen externen Frischeanker und keinen vollständigen
  Anti-Rollback-Schutz.
- Der Import ist bewusst auf leere Namespaces beschränkt; bestehende Daten
  werden nicht überschrieben.
- Web Locks koordinieren kooperierende Tabs, nicht beliebigen bösartigen
  Same-Origin-Code.
- Tatsächliche Browser-Quota-Fehler, zusätzliche Prozessabbruchtests,
  Browser-übergreifende Matrizen und umfangreiche Lasttests sind nicht
  Bestandteil dieser privaten Entwicklungsphase.
- UI-Dateiverarbeitung, SpiderBasic-Integration, Cloud, automatische oder
  inkrementelle Backups, Recovery-Keys und DEK-Rotation bleiben ausgenommen.
- Keine Produktionsfreigabe.
