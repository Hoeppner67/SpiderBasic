# HistoricalRestore-Architektur

HistoricalRestore verwendet `sqlite3_backup` in einem isolierten C/WASM-Build.
Der historische Snapshot wird vor jeder Übernahme HMAC-authentifiziert und
danach in eine temporäre Datenbank mit dem aktuellen ursprünglichen DEK
geöffnet. Eine neue Ziel-Datenbank erhält einen neuen DEK und eine neue
128-Bit-Identität. Die C-Funktion `phase0443_4_copy_database` kopiert die
Anwendungsdatenbank mit `sqlite3_backup`, setzt die Zielmetadaten auf
Identität + Revision 1 und verifiziert das Ziel atomar.
