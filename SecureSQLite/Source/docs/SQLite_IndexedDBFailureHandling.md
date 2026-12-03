# Fehlerbehandlung

Die Engine verwendet strukturelle Storage-Fehlercodes. Quota-Fehler werden als
`STORAGE_QUOTA_EXCEEDED`, CAS-Konflikte als `STORAGE_CONFLICT`, Transaktions-
Abbrüche als `STORAGE_TRANSACTION_ABORTED` und nicht entscheidbare
Commit-Auflösung als `STORAGE_COMMIT_UNKNOWN` gemeldet.

Ein simulierter Quota-Fehler wurde im Browser injiziert; nach neuer Verbindung
blieb der vorherige Head persistent erhalten. Echte Quota-Erschöpfung wurde
nicht ausgelöst und ist BLOCKED. Commit-Auflösung klassifiziert fehlende
Operation, bereinigte Historie, inkonsistenten Datensatz und einen
zurückgesetzten Head als `Commit_Unknown`. Unknown darf nicht automatisch
wiederholt werden; der Aufrufer muss dieselbe Op-ID behalten und explizit
auflösen oder Unsicherheit melden.

Nach Fehlerabbruch wurden persistent gespeicherte Stores stets über eine neue
Engine/Verbindung geprüft. Siehe `SQLite_IndexedDBTransactionFaultMatrix.md`
und `SQLite_IndexedDBCommitResolutionValidation.md`.
