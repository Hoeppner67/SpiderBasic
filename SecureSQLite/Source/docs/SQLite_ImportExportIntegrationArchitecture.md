# Konsolidierte Import-/Export-Architektur

Der Kandidat `dist/phase0443_5/sqlcipher.mjs` konsolidiert KeyManager,
Snapshot-Erzeugung/Authentifizierung, Export, Import, NormalRestore,
HistoricalRestore und die gemeinsame Dateioperations-Sperre.

Der Export erzeugt ausschließlich den bestehenden `.sbsnap`-Container.
Der Import führt Header-/Größenprüfung, HMAC und NormalRestore aus.
HistoricalRestore prüft den Snapshot HMAC, öffnet eine temporäre historische
Quelle und kopiert über die kontrollierte C-Backup-Operation in eine neue
Datenbank.
