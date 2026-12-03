# sqlite3_backup-Bridge-Sicherheitsprüfung

Die C-Bridge exportiert drei eng begrenzte Operationen:

- Markierung einer historischen Quelle,
- Vorbereitung eines neuen HistoricalRestore-Ziels,
- kontrollierte Kopie mit anschließender Metadatenbindung.

Die Kopie verlangt unterschiedliche Quell-/Zielhandles, getrennte Dateipfade,
Autocommit, keine aktiven Statements, eine markierte Quelle und ein markiertes
Ziel. Zielmetadaten werden während einer privilegierten Operation auf die neue
Identität und Revision 1 gesetzt.
