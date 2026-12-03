# Historische Schlüsselberechtigungen

Geprüft:

- ungültige Job-Identität
- falsche Operationsgeneration
- erneute Duplizierung
- regulärer Transfer eines temporären Kontexts
- kein öffentlicher `duplicate`

Temporäre Kontexte sind nicht reguläre Eigentümer und werden für
Exec/Query/Snapshot blockiert.
