# Final konsolidierte Snapshot-Architektur

Der normale Kandidat ist `dist/phase0443_5/sqlcipher.mjs`.
Sicherheitskomponenten:

- SecureRandom/KeyManager
- Rohschlüsselbrücke
- C-Authorizer
- Statement-/Transaktionsverwaltung
- Datenidentität und Datenrevision
- Snapshot-Serializer/Authenticator
- NormalRestore/HistoricalRestore
- Export-/Import-Jobmanagement
- sqlite3_backup-Historical-C-Brücke
