# Phase 0.4.3: Abnahmematrix

Status bezieht sich auf die konkrete Evaluation, nicht auf Produktionsreife.
Siehe [Abschlussbericht](./Phase043_Report.md) und die verlinkten Rohdaten.

| Nr. | Anforderung | Status | Nachweis / Grenze |
|---:|---|---|---|
| 1 | Native API-Bestandsaufnahme | bestanden | 30 dokumentierte Befehle und je mindestens ein Browserablauf; Fehlerverhalten und Grenzfälle nicht vollständig geprüft |
| 2 | Kompatibilitätsmatrix | bestanden | Alle 30 nativen Befehle und zehn Erweiterungen klassifiziert; keine vollständige native Parität behauptet |
| 3 | Verkürzte Funktionsnamen | bestanden | 35 Modulnamen ohne die ausgeschlossenen Langnamen kompiliert |
| 4 | SpiderBasic-Kompilierung | bestanden | Compiler 4.00, Suite, Einzelgruppen, native Referenz und Benchmark |
| 5 | Asynchrone Initialisierung | bestanden | Suite I-00–I-06 und blockierte Imports; erneuter Versuch nach Fehler wird explizit abgelehnt |
| 6 | Synchrone SQL-Operationen | bestanden | Kompilierter Browserlauf |
| 7 | Mehrere Datenbankkennungen | bestanden | feste und automatische Kennungen, parallele Datenbanken |
| 8 | Datenbankverwaltung | bestanden | Duplikate, Wiederverwendung und `#PB_All`; Puffer bewusst abgelehnt |
| 9 | Kontrolliertes Schließen | bestanden | aktive Abfrage und Transaktion getestet; kein Persistenznachweis |
| 10 | IsOpen nach Close | bestanden | Meldet 0; native Abweichung separat dokumentiert |
| 11 | SQL-Anweisungen | bestanden | CREATE/ALTER/DROP/INSERT/UPDATE/DELETE/UPSERT und Fremdschlüssel |
| 12 | SQL-Abfragen | bestanden | SELECT, JOIN, CTE, PRAGMA, RETURNING; Query ist nicht read-only |
| 13 | Datensatznavigation | bestanden | First/Next/Previous, leeres Ergebnis und unabhängige Cursor; materialisiert |
| 14 | Spalteninformationen | bestanden | Anzahl, Alias, Name, Index und tatsächliche Speicherklasse; doppelte Namen |
| 15 | Unicode | bestanden | Umlaut/Emoji in kompiliertem SpiderBasic |
| 16 | Ganzzahlen | bestanden | negative Longs und sichere Quad-Werte |
| 17 | Gleitkomma | bestanden | Float- und Double-Parameter/Getter, REAL-Speicherklasse |
| 18 | NULL | bestanden | Bindung und CheckNull, von 0/Leertext unterschieden |
| 19 | Keine unbemerkten 64-Bit-Verluste | bestanden | Modul lehnt außerhalb des sicheren Number-Bereichs ab; vorherige Rundung außerhalb des Moduls nicht rekonstruierbar |
| 20 | Echte Parameterbindung | bestanden | SQLite-Bindungs-API, nummerierte und benannte Parameter |
| 21 | Ungültige Parameter | bestanden | negative, fehlende und überzählige Parameter mit Fehler |
| 22 | Transaktionen | bestanden | BEGIN/COMMIT/ROLLBACK, Savepoints und Engine-Autocommit-Abfrage |
| 23 | Fehlerbehandlung | bestanden | Fehlertexte und numerische Kategorien; keine vollständige SQL-Sandbox |
| 24 | Native Vergleichstests | bestanden | 19 bestanden, drei native Prüfungen fehlgeschlagen; künstlicher Export separat geprüft |
| 25 | Tatsächliche Edge-Ausführung | bestanden | Headless Edge 158; kein neuer interaktiver Edge-Nachweis behauptet |
| 26 | F5-kompatible Testsuite | bestanden | IDE-naher Headless-Edge-Lauf und vom Nutzer übermittelter interaktiver F5-Bericht: 134/134 |
| 27 | Lokale Ressourcen | bestanden | keine externen HTTP-Anfragen in den automatisierten Läufen; IDE-MIME-Anpassung |
| 28 | Regressionen | bestanden | Node 12/12, Phase-0.4.1-Edge 18/18 und Phase-0.4.2-Gesamtprogramm; bekannte native Abweichungen bleiben Fehler |
| 29 | API-Dokumentation | bestanden | 35 öffentliche Funktionen mit Syntax, Beispielen, Rückgaben, Fehlerregeln und Einstufung |
| 30 | Einschränkungen | bestanden | Puffer/Export, Quad-Bereich, SQL-Sicherheitsgrenze und Versionsrisiken dokumentiert |
