# Snapshot-Datei-Export - Lebenszyklus

## Zustände

- Started
- Preparing
- DownloadReady
- DownloadTriggered
- Cancelled
- Failed
- Stale
- Released

DownloadTriggered bedeutet nur, dass der Browser einen Download ausgelöst hat.
Er beweist keine dauerhafte Speicherung.

## Operation-Gates

Export-Jobs prüfen Modulgeneration, Datenbanklebenszyklus, KeyManager-Zustand,
aktive Operationen und Operationsgeneration vor Vorbereitung und Auslösung.
Close oder Release vor der Auslösung verwirft den Job. Ein bereits ausgelöster
Download kann durch die Anwendung nicht rückwirkend widerrufen werden.

## Concurrency

Pro Modulkontext ist maximal eine aktive oder vorbereitete Dateioperation
erlaubt. Weitere Jobs werden mit `ERR_FILE_OPERATION_BUSY` abgelehnt.
