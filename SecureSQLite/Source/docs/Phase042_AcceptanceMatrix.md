# Phase 0.4.2 – Abnahmematrix

Nachweise: kompilierte SpiderBasic-Anwendungen in Headless Edge
158.0.4370.33, [Edge-Ergebnisse](../tests/phase042-edge-result.json) und
Node-Regressionen. Ein weiterer vom Nutzer übermittelter Bericht zeigt 10/10
Bridge-Prüfungen und alle aufgeführten SQL-Prüfungen als bestanden, enthält
aber keine Browserkennung oder Ausführungsart. Ein interaktiver manueller
Edge-Lauf der SQLCipher-Gesamtanwendung ist damit weiterhin nicht nachgewiesen.
Ein ohne HTML-Injektion kompiliertes Gesamtprogramm bestand
später in Headless Edge über den IDE-Webserver; die erwarteten Fehlerfälle
stehen getrennt im [IDE-nahen Ergebnis](../tests/phase042-ide-edge-result.json).
Der anschließend übermittelte [F5-Gesamtbericht](../tests/phase042-ide-manual.txt)
meldet die Bridge und alle Initialisierungs-/SQL-Prüfungen als bestanden;
eine Browserkennung enthält er nicht.
Der vom Nutzer getestete IDE-Direktstart der Bridge schlug bei B-01 fehl
(Namensraum nicht vorhanden); die übrigen Bridge-Prüfungen liefen dabei nicht.
Nach der Anpassung meldete der Nutzer 10/10 bestandene Bridge-Prüfungen im
erneuten IDE-Direktlauf.

| Nr. | Anforderung | Status | Nachweis / Einschränkung |
|---:|---|---|---|
| 1 | Bestehende Komponenten unverändert | bestanden | Änderungen im isolierten Evaluationsbereich |
| 2 | Lokale JavaScript-Einbindung | bestanden | lokaler Build und ausgeführte Anwendungen |
| 3 | Tatsächliche SpiderBasic-Kompilierung | bestanden | alle drei Anwendungen mit Compiler 4.00 |
| 4 | JavaScript-Namensraum erreichbar | bestanden | B-01 |
| 5 | Synchrone Zahlenübertragung | bestanden | B-02/B-03 |
| 6 | Unicode-Übertragung | bestanden | B-04 und SQL-Minimaltest |
| 7 | JavaScript-Aufruf aus Modul | bestanden | B-06 |
| 8 | Asynchrone Kommunikation | bestanden | B-07/B-09/B-10 |
| 9 | SpiderBasic-Timersteuerung | bestanden | B-08 |
| 10 | SQLCipher-Initialisierung | bestanden | I-01 |
| 11 | SQLCipher-Laufzeitversion | bestanden | 4.9.0 community im Minimaltest |
| 12 | Modulname SQLite | bestanden | kompiliertes `SQLite::`-Modul |
| 13 | Verkürzte Funktionsnamen | bestanden | Kompilierung und getestete Aufrufe |
| 14 | Verschlüsselte Testdatenbank | bestanden | Rohschlüssel, Dateikopfprüfung, SQL-Zugriff |
| 15 | SQL-Anweisungen | bestanden | CREATE/INSERT/UPDATE |
| 16 | SQL-Abfragen | bestanden | SELECT und Versionsabfragen |
| 17 | Datensatznavigation | bestanden | NextRow/FinishQuery |
| 18 | Text und Ganzzahlen | bestanden | Unicode, -42 und 42 |
| 19 | Echte Parameterbindung | bestanden | gebundene INSERTs und Fehlerfälle |
| 20 | COMMIT und ROLLBACK | bestanden | gespeicherter Wert 42 nach ROLLBACK |
| 21 | Fehlerbehandlung | bestanden | Fehlerfälle und separat blockierter Adapterimport; erwarteter Fehlerlauf ist kein Erfolgs-Init |
| 22 | Datenbank kontrolliert geschlossen | bestanden | Adapter-Close und IsOpen=0 |
| 23 | Native Referenz verglichen | bestanden | Vergleich durchgeführt; native Close-Prüfung **fehlgeschlagen**: IsDatabase blieb 1; späterer erweiterter Lauf zeigt zwei weitere Abweichungen |
| 24 | Tatsächliche Edge-Ausführung | bestanden | automatisierter Headless Edge; Browser des weiteren Nutzerberichts nicht angegeben |
| 25 | Keine externen Laufzeitressourcen | bestanden | lokal bereitgestellt; keine externen HTTP-Anfragen im beobachteten Lauf |
| 26 | Regressionstests | bestanden | `npm test`: 6/6 Node-Tests einschließlich Phase 0.4.1 |
| 27 | Reproduzierbarer Startweg | bestanden | Build-/Loopback-Start und IDE-Ressourcen dokumentiert; IDE-naher Gesamtlauf und vom Nutzer gemeldeter F5-Gesamtlauf bestanden |
| 28 | Abschlussbericht | bestanden | Bericht und Einschränkungen dokumentiert |

Der Vergleich in Punkt 23 bedeutet nicht, dass die native Referenz in allen
Prüfungen bestanden hat. Die fehlgeschlagene native Close-Prüfung und der
ausstehende manuelle Edge-Nachweis bleiben sichtbar.
