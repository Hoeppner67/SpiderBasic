# Kontrollierter Snapshot-Datei-Import

Der Import liegt isoliert in `src/phase0443_3/snapshot-file-importer.mjs`.
Er verwendet die bestehende `SnapshotAuthenticator`-, KeyManager- und
`Phase0442a5Adapter.restoreSnapshot()`-Implementierung.

Die gemeinsame Dateioperations-Sperre wird durch `FileJobManager` verwaltet.
Export und Import teilen denselben Lock. Der DownloadTrigger gibt den Export-
Lock frei, während die Importoperation den Lock bis zum Abschluss hält.
