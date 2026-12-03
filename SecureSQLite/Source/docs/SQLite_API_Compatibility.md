# SQLite-API: Kompatibilität

## Aktueller Stand: Phase 0.4.3

Die [native Bestandsaufnahme](./SQLite_NativeInventory.md) enthält alle 30
offiziell indizierten Befehle. B bezeichnet weitgehende Kompatibilität mit
den genannten Einschränkungen, C eine Erweiterung und D eine nicht
implementierte Funktion. A wird vorsichtshalber nicht vergeben, da vollständige
Verhaltensparität nicht nachgewiesen wurde. Die tatsächlichen Browserproben
decken nicht jeden nativen Randfall ab.

| Native Befehle | Modulnamen | Stufe und Abweichung |
|---|---|---|
| OpenDatabase | Open | B: verschlüsselte temporäre DB, `#PB_Any`; Puffer ausdrücklich abgelehnt |
| CloseDatabase, IsDatabase | Close, IsOpen | B: Close liefert Status und unterstützt `#PB_All`; IsOpen meldet nach Close 0 |
| DatabaseID | ID | D: interne JavaScript-Objekte werden nicht herausgegeben |
| DatabaseUpdate, DatabaseQuery | Update, Query | B: echte Bindung, eine Anweisung; Query materialisiert vollständig und kann RETURNING/PRAGMAs mit Seiteneffekten ausführen |
| DatabaseError | Error | B: Fehlerrücksetzung nach Modulregeln, anders als beobachteter nativer Zustand |
| DatabaseColumns, DatabaseColumnName, DatabaseColumnIndex | Columns, ColumnName, ColumnIndex | B: aktuelle Zeile erforderlich; exakter Name, erster Treffer; fehlender Name meldet Fehler |
| AffectedDatabaseRows | AffectedRows | B: Zahl des letzten erfolgreichen Update |
| FirstDatabaseRow, NextDatabaseRow, FinishDatabaseQuery | FirstRow, NextRow, FinishQuery | B: beide Cursorflags materialisiert; FirstRow setzt tatsächlich die aktuelle Zeile; Finish liefert Status |
| CheckDatabaseNull | CheckNull | B: gültige aktuelle Zelle erforderlich, Fehler explizit |
| GetDatabaseString, GetDatabaseLong, GetDatabaseQuad, GetDatabaseFloat, GetDatabaseDouble | GetString, GetLong, GetQuad, GetFloat, GetDouble | B: strenge Typ- und Wertebereichsprüfungen, Quad nur im sicheren Number-Bereich |
| GetDatabaseBlob | GetBlob | D: keine native Speicherpuffer-Bridge |
| SetDatabaseString, SetDatabaseLong, SetDatabaseQuad, SetDatabaseFloat, SetDatabaseDouble, SetDatabaseNull | SetString, SetLong, SetQuad, SetFloat, SetDouble, SetNull | B: Setter liefern Status; vollständige Bindung erforderlich; Quad nur im sicheren Number-Bereich |
| SetDatabaseBlob | SetBlob | D: keine native Speicherpuffer-Bridge |
| ExportDatabase, ExportDatabaseMemory | Export, ExportMemory | D: ausdrücklich für eine spätere Phase ausgeschlossen |

Die zehn Erweiterungen `StartInitialize`, `IsReady`, `GetInitializeStatus`,
`PreviousRow`, `ColumnType`, `BeginTransaction`, `CommitTransaction`,
`RollbackTransaction`, `IsTransactionActive` und `ErrorCode` sind C.
Damit: A 0, B 25 native Befehle, C 10 Erweiterungen, D 5 native Befehle.
Die konkreten Funktionen und Fehlerrückgaben stehen in der
[API-Referenz](./SQLite_API_Reference.md).

Im erweiterten nativen Headless-Edge-Referenzlauf blieben neben der bereits
beobachteten Close-Abweichung auch der aktuelle Wert nach `FirstDatabaseRow`
bei 2 statt 1 und eine automatisch vergebene Datenbank nach
`CloseDatabase(#PB_All)` benutzbar. Diese drei Abweichungen sind tatsächliche
fehlgeschlagene native Referenzprüfungen; das Modul bildet sie nicht nach.
Die Native-Bibliothek behielt nach einem Fehler auch nach erfolgreichem
INSERT den alten Fehlertext. Der [Browserbericht](../tests/phase042-edge-result.json)
enthält die Beobachtungen.

## Historischer Stand: Phase 0.4.2

Der isolierte Namensraum `SQLite::` stellt die geforderten verkürzten Namen
bereit. Die native Referenz verwendet ausschließlich SpiderBasic-Befehle;
deren Verhalten wurde im tatsächlichen kompilierten Edge-Lauf verglichen.
Siehe [OpenDatabase](https://www.spiderbasic.com/documentation/database/opendatabase.html),
[DatabaseQuery](https://www.spiderbasic.com/documentation/database/databasequery.html),
[DatabaseUpdate](https://www.spiderbasic.com/documentation/database/databaseupdate.html)
und [SetDatabaseString](https://www.spiderbasic.com/documentation/database/setdatabasestring.html).

| Bereich | Native API / Beobachtung | Adapter |
|---|---|---|
| `Open` | `OpenDatabase(#Database [, *DatabaseBuffer])`, unterstützt laut Dokumentation `#PB_Any` und Puffer | explizite nichtnegative Kennung; Puffer und `#PB_Any` werden mit Fehler abgelehnt |
| `Close`, `IsOpen` | `CloseDatabase` hat laut Dokumentation keinen Rückgabewert; im Test blieb `IsDatabase(0)` nach Close **1** | `Close` liefert Erfolgsstatus; `IsOpen` meldet anschließend 0 |
| Parameter | `SetDatabaseString/Long`: Index ab 0, kein Rückgabewert; ein INSERT ohne Parameter und ein INSERT nach Index -1 lieferten jeweils 1 und erzeugten je eine Zeile mit zwei NULL-Werten | Setter liefern Status; negative Indizes werden abgelehnt und alle Platzhalter müssen bei jedem Aufruf erneut vollständig gesetzt sein |
| Update, Query | SQL und Kennung in derselben Reihenfolge; Query-Ergebnisse mit `NextDatabaseRow` | synchron, echte SQLite-Bindung; Query zunächst nur `SELECT` und `PRAGMA cipher_version` |
| Navigation | `NextDatabaseRow`, `FinishDatabaseQuery` | materialisierte Zeilen nach Spaltenindex; Finish liefert zusätzlichen Status |
| Werte | `GetDatabaseString/Long`, Index ab 0 | Text bzw. ganzzahliger 32-Bit-Wert; andere Typen und ungültige Spalten melden Fehler |
| Fehler | `DatabaseError()`; fehlende Tabelle lieferte eine Meldung | `Error()` unmittelbar nach dem betreffenden Aufruf lesen; 0 oder leere Zeichenkette allein können gültige Werte sein |
| Transaktionen | COMMIT und ROLLBACK in der nativen Referenz bestätigt | gleiche SQL-Aufrufe über `Update`; COMMIT und ROLLBACK in Edge bestätigt |

Der damalige Adapter erlaubte nur eine SQL-Anweisung pro Aufruf und verlangte
zusammenhängende Bindungsindizes. Abfragezeilen werden vollständig
materialisiert; gleichnamige Spalten bleiben über ihre Position zugänglich.
Cursorflags, `#PB_Any`, Puffer, BLOB-Bindungen und NULL-Setter waren damals
nicht implementiert. Die Getter liefern im Fehlerfall 0
beziehungsweise `""` und setzen `Error()`; für die Unterscheidung von gültigen
0-/Leerwerten muss `Error()` direkt danach geprüft werden.
