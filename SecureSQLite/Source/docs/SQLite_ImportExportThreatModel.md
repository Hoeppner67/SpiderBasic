# Import-/Export-Bedrohungsmodell

## Assets

- 256-Bit-DEK und KeyManager-Eigentum
- Datenbankidentitaet
- Datenrevision und Snapshot-Generation
- Verschluesselte SQLCipher-Datenbank
- HMAC-Schluesselableitung und Snapshot-Tag
- MEMFS-Dateien und Lebenszykluszustand

## Angreifer und Grenzen

Der Import-/Export-Angreifer kann Dateien ersetzen, manipulieren,
abschneiden, erweitern oder replayen. Er besitzt keinen DEK. Kompromittiertes
Same-Origin-JavaScript oder geaendertes WASM-Modul bleibt ausserhalb der
Authorizer-Garantie. Ein Download kann lokal gespeichert oder manipuliert werden.

## Bedrohungen

| Bedrohung | Kontrolle |
|---|---|
| Manipulierter Header/Daten/HMAC | Strict-Parser plus HMAC vor WASM-Import |
| Falsche Identitaet | Authentifizierte externe und interne Vergleichsoperation |
| Veraltete Revision | NormalRestore verwirft bekannte aeltere Revision |
| Veraltete Generation | Generation darf Revision nicht legitimieren |
| Unklarer Same-Revision-Zustand | Genaues bekanntes Ciphertext-Bild erforderlich |
| Vollstaendiger lokaler Replay | Nicht erkennbar ohne externen Frischeanker; bekanntes Restrisiko |
| Verlust des DEK | Snapshot nicht eigenstaendig wiederherstellbar |
| Zu grosse Datei | Vor Einlesen Groessengrenze pruefen |
| Veraltetes async Resultat | Job- und Operation-Generation plus Lebenszyklus-Gates |
| Close/Release waehrend Job | Job muss Job-Gate vor Key-/Dateizugriff pruefen |
| Speicher- bzw. Allocationsfehler | Fail-closed, zwischengespeicherte Daten sichere Loeschversuche |
| Gleichzeitiger Export/Import | Operationen serialisieren oder explizit busy ablehnen |
| Mehrere Exportjobs | Der isolierte Export erlaubt nur einen aktiven/vorbereiteten Job |
| Close/Release vor Download-Auslösung | Lifecycle prüft Datenbank- und Operationsgeneration |
| Ausgewählte untrusted Datei | Header-/Größenprüfung vor voller Verarbeitung, HMAC vor MEMFS |
| Manipulierter HMAC | Bestehende Authentifizierung lehnt und bestehender Datenbestand bleibt |

## Nicht garantierte Eigenschaften

Keine garantierte Speicherloeschung, kein Schutz gegen kompromittiertes
Same-Origin-JavaScript, keine nachgewiesene Offline-Anti-Rollback-Eigenschaft,
keine produktive Persistenz und kein Schutz vor Verlust eines DEK oder aller
lokalen Vergleichsdaten.
