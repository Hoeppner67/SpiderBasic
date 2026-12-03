# Sicherheitsinvarianten

| ID | Invariante | Durchsetzung | Nachweis |
|---|---|---|---|
| SI-01 | Kein DEK-Export | kein öffentliches Key-API | Node/SecurityReview |
| SI-04 | temporäre Schlüssel sind zweckgebunden | job-/generation-bound scope | `phase0443_5b-key-scope.test.mjs` |
| SI-15 | vollständige Snapshot-Authentifizierung | HKDF/HMAC | Snapshot-Auth-Tests |
| SI-16 | HMAC vor MEMFS | Import-Restore-Reihenfolge | Import-Tests |
| SI-18 | NormalRestore ohne Umgehung | getrennte Restore-Einstiege | NormalRestore-Tests |
| SI-19 | HistoricalRestore erzeugt neues Ziel | sqlite3_backup + neue identity/revision | Edge/Node |
| SI-26 | gemeinsame Dateioperations-Sperre | FileJobManager | 9/9 Matrix |
| SI-27 | veraltete Operationen abgelehnt | Operation-/Lifecycle-Generationen | Lifecycle-Tests |
| SI-30 | keine normalen Fault-Exports | build export list | Runtime Probe |
