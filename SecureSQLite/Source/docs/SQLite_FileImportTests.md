# Datei-Import - Tests

Ausgeführt:

- Gültiger lokaler Snapshot-Import: PASS.
- Manipulierter HMAC und Erhalt der originalen Daten: PASS.
- Zu kleine/gültig formatierte ungültige Datei: PASS.
- Gemeinsame Export-/Import-BUSY-Sperre: PASS.
- Abgeschnittene/zusätzliche Datei: PASS.
- Node-Gesamtsuite: 70/70 nach Importtest-Erweiterung.
- Tatsächlicher Edge-Download plus Dateiauswahl plus Import: PASS.
- Unicode, BLOB, Fremdschlüssel und Integrity: PASS.

Nicht ausgeführt:

- Vollständige Browser-Suite für alle 42 negativ testierten PDF-Varianten.
- Manueller Desktop-Dateispeicherungsvergleich.
