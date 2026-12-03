# IndexedDB-Persistenzarchitektur

Phase 0.4.5.1 definiert ausschließlich die Persistenzarchitektur. Eine gemeinsame
IndexedDB-Datenbank mit fünf Object Stores wird empfohlen:

- `datasets`
- `snapshots`
- `commits`
- `keyPackages`
- `recoveryKeyPackages`

Alle bestätigungsrelevanten Stores werden gemeinsam in Readwrite-Transaktionen
aktualisiert. Ein Commit gilt erst nach `transaction.oncomplete`.
