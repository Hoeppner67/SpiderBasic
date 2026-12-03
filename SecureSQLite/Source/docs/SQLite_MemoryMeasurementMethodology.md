# Speicher-Messmethodik

Node nutzt `process.memoryUsage()` und `HEAPU8.byteLength`. Edge erfasst
Snapshot-/Blob-Laufzeit, WASM-HEAP-Größe, MEMFS-Dateien und externe Requests.
`performance.memory` ist nicht in allen Browsern verfügbar.

Heap-Differenzen werden nicht als Peak oder Gesamtspeicher interpretiert.
