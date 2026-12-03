# Anforderungen für spätere IndexedDB-Persistenz

Später erforderlich:

- bestätigte Datenbankgeneration
- Compare-and-swap
- atomarer Multi-Generation-Commit
- Wiederanlauf nach Browser-Neustart
- persistenter vertrauenswürdiger Head
- TechnicalRecovery
- Password-/Recovery-Pakete

Ein Snapshot darf seine eigene Aktualität nicht beweisen.

Phase 0.4.5.1 definiert die kommende IndexedDB-Architektur als fünf gemeinsame
Object Stores mit atomarem Commit, CAS und Uint8Array-Snapshotdaten. Keine
Storage Engine ist implementiert.
