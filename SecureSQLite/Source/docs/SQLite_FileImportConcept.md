# Snapshot-Datei-Import

## Ablauf

1. Benutzer startet Dateiwahl; Abbruch wird als eigener Jobstatus behandelt.
2. Dateigroesse pruefen, bevor der vollstaendige Inhalt eingelesen wird.
3. Datei mit `<input type=file accept=".sbsnap">` oder Dateiauswahl lesen.
4. Format-Magic, Version, Profil, Reserviert-Bits und Laengenangaben pruefen.
5. Gemaess `maxSnapshotLength` an 72 MiB plus Formatgrenzen begrenzen.
6. DEK-Kontext bestimmen und Datenbankidentitaet vorab abgleichen.
7. HMAC vor dem Schreiben in WASM/MEMFS verifizieren.
8. Restore-Policy und Lebenszyklus neuerlich anwenden.
9. Verschluesselte Datenbank kontrolliert in MEMFS schreiben.
10. SQLCipher oeffnen.
11. SQLCipher- und SQLite-Integritaet pruefen.
12. Innere Identitaet und Revision mit dem authentifizierten Header vergleichen.
13. Erst nach allen Checks KeyManager-Eigentum uebertragen.

Ein fehlgeschlagener Import darf keine bestehende Datenbankdatei, Identitaet,
Revision oder Key-Eigentumsaenderung hinterlassen.

Phase 0.4.4.3.3 implementiert diesen Ablauf mit
`SnapshotFileImporter`, gemeinsamer Dateioperations-Sperre und der bestehenden
`restoreSnapshot()`-HMAC-/Policy-Implementierung.

## Dateischnittstelle

Empfehlung fuer browseruebergreifende Grundunterstuetzung:

- HTML-Dateiauswahl als erforderliche Grundlage.
- `File.stream()` oder `File.arrayBuffer()` nur mit einem zusaetzlichen
  Groessen-/Speichercheck.
- `Blob` fuer Download.
- `URL.createObjectURL()/revokeObjectURL()`.
- `Uint8Array` fuer den kontrollierten Parser.
- File System Access API optional fuer explizites Schreiben.

Die Grundfunktionen sollen ohne sichere Festplatte oder Persistenz-API
arbeitfaehig sein. Der Browser-Download darf nicht als dauerhafte Sicherung
interpretiert werden.
