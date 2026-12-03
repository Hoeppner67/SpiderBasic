# Snapshot-Datei-Export

## Ziel

Der spaetere Export erzeugt eine bytegenaue Kopie des bestehenden
authentifizierten Snapshotformats und loest einen Browser-Download aus.
Das alte oder neue Snapshot-Gate darf nicht umgangen werden.

## Export-Gates

Vor dem Kandidatenexport muss gelten:

1. Keine aktive SQL-Transaktion oder offene Nutzungsoperation.
2. Keine gefaehrdenden SQL-Statements oder aktive Cursor.
3. Keine konkurrierende Schreiboperation.
4. Giltiger, exklusiver KeyManager-Schluesselzugriff.
5. Gueltige Datenbankidentitaet und Revision.
6. Geltige Autocommit- und Statement-Anzahlpruefung.
7. Keine authentifizierten oder unauthentifizierten WAL/SHM/Aux-Dateien.
8. Erfolgreiche Integritaetspruefung.
9. Erfolgreiche HMAC-Authentifizierung.

Der Export darf Revision oder Datenbestand nicht aendern.

## Ablauf

1. Export-Job anlegen und Lebenszyklus validieren.
2. Datenbank in bestmoeglichem Best-Practice-Zustand pruefen.
3. Verschluesselte Hauptdatei aus MEMFS lesen.
4. Keine Plaingtext-Hauptdatei und keine SQLite-Headerpruefung zulassen.
5. Export-Snapshot-Header mit bestaetigter Identitaet, Revision und neuer
   Kandidaten-Generation erzeugen.
6. HMAC ueber Header und verschluesselte Datenbank berechnen.
7. Authentifizierten Snapshot als `Uint8Array`/Blob bereitstellen.
8. Download starten und Objekte nach dem Start kontrolliert loesen.
9. Generation erst nach erfolgreicher persistenten Bestätigung bestaetigen;
   ein Exportkandidat darf keinen committed Snapshot-Zaehler vorziehen.

## Export vs. bestaetigte Generation

Eine Export-Generation ist die Generation des bestehenden Snapshot-Kandidaten.
Die Implementierung verwendet die vorhandene `session.snapshot()`-Operation.
Der Kandidat wird sitzungsbezogen bestaetigt, wie es die bestehende
Snapshot-Semantik vorsieht. Der Export verändert keine Datenrevision und
erzeugt keinen extern persistenten Head. IndexedDB-Persistenz und eine
persistent bestätigte Generation sind ausdrücklich nicht Teil dieser Phase.

## Browser-Download

Empfohlen wird `Blob` plus `URL.createObjectURL()` und ein temporarer
Anker-Download. Das Erzeugen des Download-Ereignisses beweist keine
dauerhafte Speicherung. Nach dem Download soll die Objekterzeugen
`URL.revokeObjectURL()` aufgerufen werden.
