# Tatsächlicher Datei-Roundtrip

Microsoft Edge 158.0.4370.45 führte den vollständigen Ablauf aus:

1. Datenbank erzeugen.
2. Snapshot herunterladen.
3. `.sbsnap`-Datei über `input[type=file]` bereitstellen.
4. HMAC und NormalRestore prüfen.
5. SQLCipher-Datenbank öffnen.
6. Unicode, BLOB, Fremdschlüssel und Integrity prüfen.

Ergebnisse:

- Download/Import-Datei: 20.568 Byte.
- SHA-256: `b3a1e73b63d7fb41346529548b53308af033f60ea6f2fc83d03f7846f7e34ead`.
- Datenrevision: 7.
- Externe Requests: 0.
- Unicode/BLOB/FK/Integrity: PASS.
