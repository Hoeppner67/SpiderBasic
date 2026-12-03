# Phase 0.4.4.M - Speicher und Ressourcen

## Ergebnis

Die Baseline wurde mit dem unveränderten Kandidaten durchgeführt.
Edge führte alle sechs Größenstufen von 64 KiB bis 64 MiB erfolgreich aus
für Snapshot-Erzeugung und Blob-Bereitstellung.

WASM Linear Memory wuchs auf:

- 16 MiB Nutzdaten: 51.970.048 Byte
- 32 MiB: 102.301.696 Byte
- 64 MiB: 202.964.992 Byte

## Entscheidung

Keine sicherheitskritische Pufferarchitektur wurde reduziert. Die 64-MiB-
Browsermatrix zeigt Snapshot/Blob-Fähigkeit, nicht automatisch vollständige
Import-/HistoricalRestore-/Gerätekompatibilität.
