# SpiderBasic-4.00-Datenbankbibliothek: Bestandsaufnahme

Quelle der Soll-Schnittstelle: offizieller
[Befehlsindex](https://www.spiderbasic.com/documentation/database/index.html)
und die dort verlinkten Einzelseiten. Die Liste enthält 30 Befehle; die
Vorschläge `DatabaseColumnType` und `PreviousDatabaseRow` stehen nicht im
Index und wären Erweiterungen. `#Database`, Spalten und Parameterindizes sind
Ganzzahlen; Spalten- und Parameterindizes beginnen bei 0. `Request$`,
`ColumnName$`, `Filename$` und `Value$` sind Zeichenketten.

Die Tabelle beschreibt zuerst die dokumentierte native Schnittstelle, nicht
die Implementierung von `SQLite::`. Für jeden Befehlsnamen führt der Link zur
offiziellen Einzeldokumentation. `void` bedeutet laut Dokumentation kein
Rückgabewert. Nicht dokumentiertes Fehlerverhalten darf nicht als getestet
angenommen werden. Bei ungültigen Objekten können Debug-Prüfungen oder
JavaScript-Ausnahmen auftreten; die Dokumentation garantiert keine
einheitliche Behandlung. Nur ausdrücklich bezeichnete Browserbeobachtungen
unten sind tatsächlich ausgeführt worden.

| Nativer Befehl und Syntax | Rückgabe, Seiteneffekt und Grenzen |
|---|---|
| [OpenDatabase](https://www.spiderbasic.com/documentation/database/opendatabase.html)(#Database [, *DatabaseBuffer]) | Erfolg ungleich 0, bei `#PB_Any` erzeugte Kennung, sonst 0; ohne Puffer neue In-Memory-Datenbank, mit Puffer aus SQLite-Inhalt; Fehler über `DatabaseError()`. |
| [CloseDatabase](https://www.spiderbasic.com/documentation/database/closedatabase.html)(#Database) | void; schließt Datenbank und laufende Transaktionen; dokumentiert auch `#PB_All`. |
| [IsDatabase](https://www.spiderbasic.com/documentation/database/isdatabase.html)(#Database) | 1 für gültige initialisierte Datenbank, sonst 0; laut Dokumentation für beliebige Werte verwendbar. |
| [DatabaseID](https://www.spiderbasic.com/documentation/database/databaseid.html)(#Database) | Native interne Datenbankreferenz; nicht mit einer öffentlichen sicheren Kennung gleichzusetzen. |
| [DatabaseUpdate](https://www.spiderbasic.com/documentation/database/databaseupdate.html)(#Database, Request$) | Status; führt Änderungen ohne Ergebnisnavigation aus; Parameter werden danach gelöscht, Fehler über `DatabaseError()`. |
| [DatabaseQuery](https://www.spiderbasic.com/documentation/database/databasequery.html)(#Database, Request$ [, Flags]) | Status; startet eine Abfrage, Standard `#PB_Database_StaticCursor`, alternativ `#PB_Database_DynamicCursor`; Parameter werden danach gelöscht, anschließend `FinishDatabaseQuery()`. |
| [DatabaseError](https://www.spiderbasic.com/documentation/database/databaseerror.html)() | Text des letzten Datenbankfehlers; genaue Rücksetzregeln nicht dokumentiert. |
| [DatabaseColumns](https://www.spiderbasic.com/documentation/database/databasecolumns.html)(#Database) | Anzahl Spalten, laut Dokumentation nach erfolgreichem Zeilenschritt gültig. |
| [DatabaseColumnName](https://www.spiderbasic.com/documentation/database/databasecolumnname.html)(#Database, Column) | Spaltenname; laut Dokumentation nach erfolgreichem Zeilenschritt gültig. |
| [DatabaseColumnIndex](https://www.spiderbasic.com/documentation/database/databasecolumnindex.html)(#Database, ColumnName$) | Index des Namens; laut Dokumentation nach erfolgreichem Zeilenschritt gültig; Verhalten unbekannter Namen nicht spezifiziert. |
| [AffectedDatabaseRows](https://www.spiderbasic.com/documentation/database/affecteddatabaserows.html)(#Database) | Anzahl der durch das letzte Update betroffenen Zeilen. |
| [FirstDatabaseRow](https://www.spiderbasic.com/documentation/database/firstdatabaserow.html)(#Database) | Status; erste Zeile, laut Dokumentation dynamischer Cursor erforderlich. |
| [NextDatabaseRow](https://www.spiderbasic.com/documentation/database/nextdatabaserow.html)(#Database) | Status; nächste Zeile, 0 bei Ende. |
| [FinishDatabaseQuery](https://www.spiderbasic.com/documentation/database/finishdatabasequery.html)(#Database) | void; beendet die Abfrage und gibt ihre Ressourcen frei. |
| [CheckDatabaseNull](https://www.spiderbasic.com/documentation/database/checkdatabasenull.html)(#Database, Column) | Boolescher NULL-Test; nur bei aktueller Zeile. |
| [GetDatabaseString](https://www.spiderbasic.com/documentation/database/getdatabasestring.html)(#Database, Column) | Textwert; nur bei aktueller Zeile. |
| [GetDatabaseLong](https://www.spiderbasic.com/documentation/database/getdatabaselong.html)(#Database, Column) | Ganzzahl; nur bei aktueller Zeile. |
| [GetDatabaseQuad](https://www.spiderbasic.com/documentation/database/getdatabasequad.html)(#Database, Column) | `.q`-Ganzzahl; nur bei aktueller Zeile. |
| [GetDatabaseFloat](https://www.spiderbasic.com/documentation/database/getdatabasefloat.html)(#Database, Column) | `.f`-Gleitkommawert einfacher Genauigkeit; nur bei aktueller Zeile. |
| [GetDatabaseDouble](https://www.spiderbasic.com/documentation/database/getdatabasedouble.html)(#Database, Column) | `.d`-Gleitkommawert doppelter Genauigkeit; nur bei aktueller Zeile. |
| [GetDatabaseBlob](https://www.spiderbasic.com/documentation/database/getdatabaseblob.html)(#Database, Column) | Neuer Speicherpuffer oder 0; Aufrufer muss ihn freigeben; nur bei aktueller Zeile. |
| [SetDatabaseString](https://www.spiderbasic.com/documentation/database/setdatabasestring.html)(#Database, StatementIndex, Value$) | void; Text für nächsten Update-/Query-Aufruf binden. |
| [SetDatabaseLong](https://www.spiderbasic.com/documentation/database/setdatabaselong.html)(#Database, StatementIndex, Value) | void; Ganzzahl für nächsten Aufruf binden. |
| [SetDatabaseQuad](https://www.spiderbasic.com/documentation/database/setdatabasequad.html)(#Database, StatementIndex, Value.q) | void; Quad für nächsten Aufruf binden. |
| [SetDatabaseFloat](https://www.spiderbasic.com/documentation/database/setdatabasefloat.html)(#Database, StatementIndex, Value.f) | void; Float für nächsten Aufruf binden. |
| [SetDatabaseDouble](https://www.spiderbasic.com/documentation/database/setdatabasedouble.html)(#Database, StatementIndex, Value.d) | void; Double für nächsten Aufruf binden. |
| [SetDatabaseNull](https://www.spiderbasic.com/documentation/database/setdatabasenull.html)(#Database, StatementIndex) | void; NULL für nächsten Aufruf binden. |
| [SetDatabaseBlob](https://www.spiderbasic.com/documentation/database/setdatabaseblob.html)(#Database, StatementIndex, *Buffer, BufferLength) | void; binären Speicherpuffer binden. |
| [ExportDatabase](https://www.spiderbasic.com/documentation/database/exportdatabase.html)(#Database, Filename$) | void; startet Download; für das Modul in Phase 0.4.3 ausdrücklich ausgeschlossen. |
| [ExportDatabaseMemory](https://www.spiderbasic.com/documentation/database/exportdatabasememory.html)(#Database) | Neuer Speicherpuffer oder 0; Aufrufer muss ihn freigeben; für das Modul in Phase 0.4.3 ausdrücklich ausgeschlossen. |

## Tatsächlich beobachtet und Quelltextbefund

Der kompilierte native Referenztest aus Phase 0.4.2 lief in Headless Edge:
Öffnen, Unicode, Bindungsindizes 0/1, COMMIT/ROLLBACK und SQL-Fehler wurden
geprüft. `IsDatabase(0)` blieb nach `CloseDatabase(0)` 1. Zwei INSERTs ohne
gültig neu gesetzte Parameter erzeugten zwei Zeilen mit NULL-Werten. Diese
Beobachtungen betreffen die getestete Version und den getesteten Ablauf, nicht
automatisch alle Randfälle. Der erweiterte Headless-Edge-Lauf prüfte zusätzlich
`DatabaseID`, `#PB_Any`, Öffnen aus einem künstlichen Speicherpuffer,
Spaltenmetadaten, betroffene Zeilen, NULL, Quad, Float, Double, BLOB sowie
`ExportDatabaseMemory`. 19 Prüfungen bestanden; drei schlugen fehl:
`FirstDatabaseRow` lieferte nach Rücksetzen weiterhin den vorherigen Wert 2,
`IsDatabase(0)` blieb nach Close 1, und eine mit `#PB_Any` geöffnete
Datenbank war nach `CloseDatabase(#PB_All)` weiterhin beschreibbar.
Ein separater, kompiliert in Headless Edge ausgeführter
[`ExportDatabase`-Test](../tests/phase043-native-export-edge-result.json)
lud eine künstliche SQLite-Datei in ein eigenes temporäres Browserprofil;
Dateikopf und Testwert 42 wurden anschließend in Node geprüft. Damit wurde
jeder der 30 Befehle zumindest in einem Browserablauf ausgeführt. Dies deckt
nicht das Fehlerverhalten und sämtliche Grenzfälle jedes Befehls ab.

Im tatsächlich vom installierten Compiler generierten JavaScript ruft
`spider_CloseDatabase` `db.close()`, entfernt aber den Eintrag nicht aus
`spider.database.objects`; dies ist ein naheliegender technischer Grund für
den beobachteten `IsDatabase`-Wert. Negative Parameterindizes werden im
nicht-debuggenerierten Code als Array-Eigenschaft gesetzt; daraus folgt
allein noch kein allgemeiner Kompatibilitätsnachweis. Der generierte
`FirstDatabaseRow` setzt das Statement zurück und ruft `step()` auf, während
`NextDatabaseRow` zusätzlich `result` befüllt. `CloseDatabase` behandelt
`#PB_All` im untersuchten generierten Code nicht gesondert. Dies sind
plausible Ursachen für die jeweils beobachteten Abweichungen, keine Beweise
für alle möglichen Fälle. Der beobachtete Quelltext ersetzt keine
Browserprüfung.
