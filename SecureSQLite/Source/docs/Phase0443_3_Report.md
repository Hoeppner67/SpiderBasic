# Phase 0.4.4.3.3 - Kontrollierter verschlüsselter Datei-Import

## Implementierte Architektur

`src/phase0443_3/snapshot-file-importer.mjs` implementiert die Dateiauswahl,
Header-/Größenprüfung, vollständige Einlesung und Wiederverwendung der
bestehenden `restoreSnapshot()`-Funktion.

Der gemeinsame `FileJobManager` sperrt Export und Import innerhalb eines
Modulkontexts. Der DownloadTrigger gibt den Export-Lock frei; der Import hält
den Lock bis zum Abschluss.

## Tatsächlicher Browser-Roundtrip

Microsoft Edge 158.0.4370.45:

- Downloaded `.sbsnap`: 20.568 Byte
- SHA-256: `b3a1e73b63d7fb41346529548b53308af033f60ea6f2fc83d03f7846f7e34ead`
- Datenrevision: 7
- Importstatus: Completed
- Unicode: PASS
- BLOB: PASS
- Foreign-Key-Check: PASS
- Integrity-Check: PASS
- externe Requests: 0

Die tatsächlich heruntergeladene Datei wurde über `input[type=file]` als
Importquelle bereitgestellt.

## Fehleratomarität

Manipulierter HMAC wurde geprüft. Die bestehende Restore-Funktion lehnt vor
MEMFS-Übernahme ab. Der Import versucht bei Fehler den ursprünglichen Handle
kontrolliert wieder zu öffnen. Der ursprüngliche Datenbestand blieb in der
gezielten Regression erhalten.

## Revisionssemantik

Der Import ändert keine Datenrevision. Die authentifizierte Revision wird
über NormalRestore übernommen. Keine persistente Head-Generation wurde
implementiert.

## Performance

Node-Messungen für 64 KiB bis 64 MiB sind in
`tests/phase0443_3-performance-result.json` dokumentiert.

## Verbleibende Grenzen

- Kein Produktiv-IndexedDB-Head.
- Keine historischen/neuen Identitäten.
- Kein DEK-Export oder Passwort-/Recovery-Paket.
- Kein PBI-API-Import.
- HMAC-Unabhängigkeitsprüfung bleibt ohne DEK strukturell begrenzt.
