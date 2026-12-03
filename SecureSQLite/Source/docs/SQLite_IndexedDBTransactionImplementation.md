# IndexedDB-Transaktionsimplementierung

Initialisierung und Commit verwenden Readwrite-Transaktionen. Erfolg wird erst
bei `transaction.oncomplete` gemeldet. Abbruch und Konflikt werden getrennt
behandelt.
