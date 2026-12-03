# IndexedDB Storage Engine

Die isolierte Engine liegt unter `src/phase0452/indexeddb-storage-engine.mjs`.
Sie verwaltet fünf Stores (datasets, snapshots, commits, key packages und
recovery-key packages), Initialisierung, Head, Snapshots, Commit-Historie,
Retention und Lifecycle. Sie enthält keine HMAC-/SQLCipher-Integration und
keinen DEK.

`initializeDataset` und `commitSnapshot` validieren und kopieren den
`Uint8Array`-Inhalt vor dem ersten `await`, damit Caller-Mutationen während
asynchroner Arbeit nicht persistierte Bytes verändern. Commit und CAS laufen
gemeinsam mit Snapshot, Commit-Datensatz, Head und Snapshot-Retention in einer
IndexedDB readwrite-Transaktion mit strict durability. Die Auflösung prüft
Commit-Datensatz, Snapshot und aktuellen Head; fehlende oder inkonsistente
Historie wird nicht als `NotCommitted` interpretiert.

Test-Fault-Hooks liegen getrennt in
`src/phase0452/internal-test-hooks.mjs` und sind nicht Teil eines öffentlichen
SpiderBasic-Moduls. Diese Engine bleibt ein isolierter Prototyp: das
`authenticated`-Argument ist ein Caller-Assertion, keine kryptografische
Prüfung; Anbindung an SQLCipher/HMAC, produktive Schlüsselverwaltung und ein
externer Anti-Rollback-Anker fehlen.

Praktische Evidenz und Statusdetails:
`SQLite_IndexedDBTransactionFaultMatrix.md`,
`SQLite_IndexedDBCommitResolutionValidation.md`,
`SQLite_IndexedDBConcurrencyValidation.md`,
`SQLite_IndexedDBBinaryOwnershipValidation.md`, und
`Phase0452b_AcceptanceMatrix.md`. Edge, echter Browserneustart,
Prozessabbruch und echte Quota sind nicht validiert.
