# Datei-Import - Lebenszyklus

Zustände:

- Started
- AwaitingFile
- ReadingHeader
- ReadingFile
- Authenticating
- CheckingRestorePolicy
- Restoring
- VerifyingDatabase
- Completed
- Cancelled
- Failed
- Stale
- Released

Ein Job prüft Modul-, Datenbank-, Schlüssel- und Operationsgeneration nach
jedem relevanten Übergang. Nach der Größen-/Headerprüfung wird die Quelle
geschlossen und die bestehende Restore-Funktion aufgerufen. Bei Fehler wird
der bestehende Datenbestand nach Möglichkeit wieder geöffnet.
