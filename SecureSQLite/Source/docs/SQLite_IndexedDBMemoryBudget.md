# IndexedDB-Arbeitsspeicherbudget

Die Persistenz-Operation darf zusätzlich zu SQLCipher/Snapshot mindestens
einen vollständigen Uint8Array-, Structured-Clone- und Transaktionspuffer
halten. Keine 64-MiB-Import-/Restore-Betriebsgrenze wird aus der Machbarkeit
abgeleitet.
