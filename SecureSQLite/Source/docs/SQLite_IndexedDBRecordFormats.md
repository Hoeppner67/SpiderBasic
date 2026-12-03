# IndexedDB-Datensatzformate

Snapshot-Datensätze speichern den unveränderten `.sbsnap`-Inhalt als
`Uint8Array`. Die Machbarkeitsprobe bestätigte bytegenauen Roundtrip und
CAS-Head-Aktualisierung.

Datensätze außerhalb des authentifizierten Snapshot sind verwaltungsdaten
und werden beim Laden nicht als kryptografische Vertrauensquelle behandelt.
