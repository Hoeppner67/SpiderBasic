# HistoricalRestore-Lebenszyklus

Zustände:

- Started
- ReadingFile
- Authenticating
- AwaitingConfirmation
- OpeningHistoricalSource
- CreatingTarget
- CopyingDatabase
- InitializingMetadata
- VerifyingTarget
- RegisteringTarget
- Completed
- Cancelled
- Failed
- Stale
- Released

Die gemeinsame Dateioperations-Sperre bleibt aktiv. Die Bestätigung ist an
die ausgewählte Datei und den Job gebunden. Close/Release invalidiert
veraltete Operationen.
