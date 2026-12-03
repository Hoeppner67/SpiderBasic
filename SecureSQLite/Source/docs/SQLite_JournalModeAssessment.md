# Journal-Modi und Auswahl

Grundlage: [Edge-Probe](../tests/phase0441-edge-result.json), `J01`,
SQLCipher-MEMFS, eine Verbindung je Datenbank, künstliche Daten. Jeder Modus
wurde gesetzt und durch `PRAGMA journal_mode` zurückgelesen. Anschließend
wurden ein INSERT bestätigt, ein weiteres zurückgerollt und die Hauptdatei
in einer unabhängigen SQLCipher-WASM-Instanz gelesen.

| Modus | Tatsächlich aktiv | Dateien nach COMMIT / während Transaktion | Hauptdatei nach ROLLBACK | Bewertung |
|---|---|---|---|---|
| DELETE | delete | Hauptdatei / Hauptdatei + Journal | erwarteter Datensatz | Bevorzugt |
| TRUNCATE | truncate | Hauptdatei + Journal / ebenso | erwarteter Datensatz | zusätzliche Journaldatei |
| PERSIST | persist | Hauptdatei + Journal / ebenso | erwarteter Datensatz | zusätzliche Journaldatei |
| MEMORY | memory | Hauptdatei / Hauptdatei | erwarteter Datensatz | flüchtiges Rollback-Journal; keine Robustheitsaussage bei Abbruch |
| WAL | wal | Hauptdatei + WAL + SHM / ebenso | `child` in Hauptdateikopie fehlt | Hauptdateikopie allein unvollständig |
| OFF | off | Hauptdatei / Hauptdatei | im einfachen Versuch erwarteter Datensatz | ausgeschlossen; keine verlässliche Rollback-/Crash-Sicherheit |

Während jeder untersuchten offenen Transaktion meldete
`sqlite3_get_autocommit()` 0. Die Datei während einer Transaktion wurde
**nicht** als gültiger Snapshot zugelassen. Bei `DELETE` war nach COMMIT und
ROLLBACK im Test kein Journal vorhanden. Diese Beobachtung ersetzt keine
Crash-, Speicherfehler-, Mehrverbindungs- oder Browserabbruchprüfung.
Gerade bei `OFF` belegt ein einfacher ROLLBACK nicht die Sicherheit
allgemeiner oder fehlgeschlagener Schreiboperationen.

**Entscheidung:** `DELETE` bei kontrollierter einzelner Verbindung und
ausgeschlossenen aktiven Transaktionen/Statements. Modus bei jeder Öffnung und
unmittelbar vor dem Kopieren prüfen; unzulässigen Modus nicht stillschweigend
wechseln. WAL wird nicht benötigt: bestätigte Daten können im WAL verbleiben,
eine einzelne Hauptdatei ist ohne kontrollierten Checkpoint nicht ausreichend.
Ein WAL-Verfahren müsste zusätzliche Dateien, Checkpoint, Leser und Fehler
gesondert behandeln und wurde nicht für die nächste Phase gewählt.

MEMFS ist flüchtig; SQLite-COMMIT bedeutet nicht IndexedDB-Dauerhaftigkeit.
Auch DELETE garantiert nicht, dass eine spätere asynchrone Speicherung
erfolgreich war. Siehe [Persistenzentwurf](./SQLite_SnapshotArchitecture.md)
und [SQLite-WAL-Dokumentation](https://www.sqlite.org/wal.html).
