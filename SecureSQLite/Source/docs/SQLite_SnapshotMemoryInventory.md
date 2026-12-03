# Speicherrepräsentations-Inventar

| Operation | Repräsentationen |
|---|---|
| Geöffnete Datenbank | WASM MEMFS + SQLite + DEK |
| Snapshot | verschlüsselte Datei, Header, HMAC, Uint8Array |
| Export | Snapshot-Puffer, Blob, Object-URL |
| Import | File-ArrayBuffer, Snapshot-Puffer, MEMFS-Datei |
| NormalRestore | verifizierte Datei, temporäre Datenbank, übertragenes KeyReference |
| HistoricalRestore | Quelle, Ziel, Snapshot-Puffer, temporärer Schlüssel, zwei Handles |

Browserinterne Kopien bleiben nicht vollständig kontrollierbar.
