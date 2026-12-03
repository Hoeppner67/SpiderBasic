# HistoricalRestore-Speicher

Der historische Job kann Snapshot-Puffer, historische temporäre Datenbank,
neue Zieldatenbank und WASM-Puffer gleichzeitig halten. Der Nachweis verwendet
synthetische Daten und keine vollständige Größenoptimierung.

Keine SQL-Dumps, Base64-, JSON-, persistenten Klartext- oder privaten DEK-
Zwischendateien werden verwendet. Die beobachtete Ausführung darf nicht als
Produktions-Speicherbudget interpretiert werden.
