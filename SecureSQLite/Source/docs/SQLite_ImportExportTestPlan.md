# Import-/Export-Testplan

Alle geplanten Tests verwenden synthetische Daten. Der Status unterscheidet
verbindlich geplante von ausgefuehrten Tests.

## Export

| Test | Status | Erwartung |
|---|---|---|
| Erfolgreicher Snapshot-Dateiexport | AUSGEFÜHRT in Node | `.sbsnap`, bytegenaue bekannte Nutzlast |
| Export bei aktiver Transaktion | AUSGEFÜHRT in Node | Bestehender Snapshot-Busy-Pfad geprüft |
| Export waehrend offenem Cursor | GEPLANT | Busy/Ablehnung |
| Export ohne gueltigen KeyContext | GEPLANT | Key-State-Ablehnung |
| Export mit Revision- oder Identitaetskonflikt | GEPLANT | Keine Erzeugung |
| Revision unveraendert | GEPLANT | Export erhoeht keine Datenrevision |
| Kandidaten-Generation getrennt | GEPLANT | Kein staerkes committed-Zaehlergebnis |
| Browser-Download-Abbruch | GEPLANT | Abbruchstatus und Cleanup |

## Import

| Test | Status | Erwartung |
|---|---|---|
| Import mit passendem DEK | AUSGEFÜHRT in Node/Edge | Daten/Identitaet/Revision erhalten |
| Falscher DEK | AUSGEFÜHRT in Node | HMAC-Fehler vor MEMFS-Import |
| Manipulierter Header/Daten/HMAC | AUSGEFÜHRT in Node | Format oder HMAC ablehnen |
| Abgeschnittene Datei/Zusaetzliche Bytes | AUSGEFÜHRT in Node | Format-Fehler |
| Zu grosse Datei | GEPLANT | Groessenfehler vor vollem Einlesen |
| Dateiwauswahl abgebrochen | GEPLANT | Cancel, keine Datenänderung |
| Falsche Datenbankidentitaet | GEPLANT | Vor Key-Transfer ablehnen |
| Widerspruechliche Revision | GEPLANT | Ablehnung |
| Veralteter Snapshot | GEPLANT | NormalRestore-Ablehnung |
| Nichtunterstuetztes Profil | GEPLANT | Profile-Fehler |
| Close/Release waehrend Import | GEPLANT | Keine spaete Reaktivierung |
| Speicherallokationsfehler | GEPLANT | Ressourcenfehler, bestehender Zustand erhalten |
| Gleichzeitige Import-/Export-Operation | AUSGEFÜHRT in Node | Serialisierung oder BUSY |

## Historische Wiederherstellung

| Test | Status | Erwartung |
|---|---|---|
| Neue Identitaet | GEPLANT | Zufaellige 128-Bit-Identitaet |
| Neuer DEK | GEPLANT | Zufaelliger 256-Bit-DEK |
| Revision 1 | GEPLANT | Neue Meta-Revision |
| Schema und Daten | GEPLANT | Tabelle, Index, View, Trigger, FK, Unicode, BLOB |
| Aktuelle Datenbank erhalten | GEPLANT | Keine Ueberschreibung |
| Keine persistente Klartextdatei | GEPLANT | MEMFS-/Persistent-Speicherpruefung |
| Keine externen Requests | GEPLANT | Browser-Netzwerk 0 |
