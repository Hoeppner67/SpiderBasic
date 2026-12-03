# Speicheroptimierungsbefund

Es wurden keine sicherheitskritischen Puffer entfernt. Die Baseline zeigt
ein lineares WASM-Wachstum nahe den Datenbank-/Snapshotgrößen. Eine sichere
Zero-Copy-Umstellung ist ohne garantierte Blob-/TypedArray-Eigenschaften nicht
tragfähig.
