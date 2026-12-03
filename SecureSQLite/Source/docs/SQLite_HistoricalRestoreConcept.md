# Historische Wiederherstellung

## Ziel

HistoricalRestore erzeugt eine neue eigenstaendige logische Datenbank. Der
aktuelle neuere Datenbestand bleibt unveraendert. Die historische Datenbank
erhaelt:

- zufaellige 128-Bit-Datenbankidentitaet,
- zufaelligen 256-Bit-DEK,
- Datenrevision 1,
- eigene Snapshot-Generationsfolge.

## Vorbedingung

Der Snapshot muss nach dem HMAC- und Formatcheck mit dem vorhandenen DEK
vollstaendig validiert sein. Danach werden SQLCipher-Integritaet, interne
Metadaten und Profilidentitaet geprueft.

## Empfohlener Transferpfad

Der garantierteste Kandidat fuer die spaetere Implementierung ist eine
kontrollierte native SQLite-Backup-Operation zwischen zwei geoeffneten
SQLCipher-Verbindungen. Dazu muessen `_sqlite3_backup_init/step/finish`,
`sqlite3_key_v2` beziehungsweise ein gepruefter Rohschluessel-Wrapper und
die Zieldatenbankparameter in der WASM-Bridge exportiert werden.

Der Ziel-DEK muss fuer den Ziel-Ciphertext auf die neue Datenbank angewandt
werden. Es darf nicht nur derselbe verschluesselte Blockbestand kopiert
werden, weil Identitaet und neue Schluesselbeziehung konsistent sein muessen.
Die tatsächliche SQLCipher-Semantik von Backup und attached exports muss
vor Implementierung mit dem gepinnten 4.20.0-/3.54.1-Build nachgewiesen
werden.

Phase 0.4.4.3.4 hat diesen Pfad praktisch nachgewiesen. Der isolierte Kandidat
exportiert `_sqlite3_backup_init/step/finish` und eine eng begrenzte
`phase0443_4_copy_database`-Operation. Das Ziel behält seinen eigenen DEK;
die historischen Metadaten werden in derselben privilegierten Operation auf
die neue Identität und Revision 1 gesetzt.

## Alternative Erzeugung

Eine SQLCipher-zielverschluesselte Datenbank kann aus kontrollierten
SQL-Inhalten neu aufgebaut werden, wenn backup APIs nicht sicher verfuegbar
sind. Dazu sind Schema, Tabellen, Indizes, Views, Trigger, Foreign Keys,
Unicode, BLOB, Defaultwerte und Metadaten explizit zu uebertragen.

Diese Variante darf keine persistente Klartextdatei erzeugen. Temporary
SQL/Rows koennen dennoch im WASM-Heap liegen und werden als best effort
behandelt.

## Privilegierte Operation

Die Metadatentabelle bleibt durch den C-Authorizer geschuetzt. Eine historische
Wiederherstellung darf den Authorizer nicht global deaktivieren. Erlaubt sind
nur kurze eng begrenzte privilegierte C-Operationen, die entweder:

- eine neue Datenbank und Metadatenatomisch initialisieren,
- oder eine kontrollierte Datenuebertragung abschliessen.

Die Operation muss state-bound, modulgebunden und von normalen SQL-Aufrufen
getrennt sein.
