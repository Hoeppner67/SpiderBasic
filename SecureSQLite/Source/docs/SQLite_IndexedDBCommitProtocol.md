# IndexedDB-Commit-Protokoll

1. Head und Verwaltungsrevision innerhalb der Readwrite-Transaktion lesen.
2. Dataset- und Datenrevisionsbedingungen prüfen.
3. neuen Snapshot speichern.
4. Commit-Datensatz speichern.
5. Head aktualisieren.
6. vorherige Generation nur nach bestätigtem Commit zuordnen/bereinigen.
7. erst auf `transaction.oncomplete` als erfolgreich melden.
