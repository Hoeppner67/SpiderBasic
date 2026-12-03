# SQLite Snapshot-Dateiformat

## Wiederverwendbarkeit

Das bestehende Format ist als exportierbares Dateiformat geeignet. Es kann
unveraendert verwendet werden, sofern die Dateiendung und MIME-Angabe
explizit vom Snapshot-Profil unterschieden werden.

Aktuelles on-disk-Format:

| Feld | Groesse |
|---|---:|
| Magic `SBSNAUTH` | 8 Byte |
| Formatversion | 2 Byte |
| Algorithmus-ID | 2 Byte |
| Flags/Profil | 4 Byte |
| Datenbankidentitaet | 16 Byte |
| Snapshot-Generation | 8 Byte big-endian |
| Datenrevision | 8 Byte big-endian |
| Verschluesselte Datenbanklaenge | 8 Byte big-endian |
| Verschluesselte SQLCipher-Datenbank | variabel |
| HMAC-SHA-256-Tag | 32 Byte |

Der Header ist 56 Byte gross. Die Gesamtgroesse ist maximal 72 MiB
verschluesselte Datenbank plus 56 Byte Header und 32 Byte HMAC:
75.497.560 Byte. Der Parser verlangt genau passende Laengenangaben und erlaubt
keine angehaengten Bytes.

## Dateinamen

Empfehlung:

- Erweiterung: `.sbsnap`
- MIME: `application/vnd.securitylibrary.sbsnapshot`
- Alternativer generischer MIME-Download: `application/octet-stream`
- Standarddateiname: `SecurityLibrary-Snapshot-YYYYMMDD-HHmmss.sbsnap`

Der Dateiname ist untrusted und darf keine Sicherheitsentscheidung beeinflussen.

## Formatversion und Profile

- Formatversion: `1`
- Algorithmus: HKDF-SHA-256 + HMAC-SHA-256
- Phase-4-Profil: Header-Flags `0`
- Phase-5-Profil: Header-Flags `1`
- Weitere Profile oder Reserved-Bits werden abgelehnt.

Historische Snapshot-Kompatibilitaet bleibt auf authentifizierte Profile
beschraenkt. Phase-5 darf kein stilles Phase-4-Migrationformat akzeptieren.

## Sicherheitsgrenzen

Das Format authentifiziert die verschluesselte Datenbank, Identitaet, Revision,
Generation und Profilkopie. Es beweist keine Benutzerautorisierung, kein
Geratealter und keine persistente Frische. Es darf daher nicht als Backup
bezeichnet werden, das ohne den passenden DEK wiederherstellbar ist.
