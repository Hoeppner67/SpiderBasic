# IndexedDB-Schema

Beide Machbarkeitstest und vorhandene Phase-A-Prototypen bestätigen die fünf
Stores als ausreichende Ausgangsstruktur.

Primärschlüssel:

- `datasets.key`: dataset-Id
- `snapshots.key`: zusammengesetzt `datasetId:snapshotGeneration`
- `commits.key`: zufällige Operations-Id
- `keyPackages.key`: dataset-Id plus Schlüsselpaketrevision
- `recoveryKeyPackages.key`: dataset-Id plus Paketrevision
