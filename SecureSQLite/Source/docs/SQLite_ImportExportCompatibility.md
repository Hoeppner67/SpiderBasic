# Import-/Export-Kompatibilität

Phase .5, .3.2, .3.3 und .3.4 verwenden unverändert das `.sbsnap`-Format:

- Magic `SBSNAUTH`
- Version 1
- Profil 1
- Header 56 Byte
- HMAC 32 Byte
- Overhead 88 Byte
- maximale Datei 75.497.560 Byte

Der neue Kandidat unterstützt das bestehende Export-/Importformat und
HistoricalRestore. Keine Formatmigration oder Profilumwandlung erfolgt.
