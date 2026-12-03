# Phase 0.4.2 – Bericht

## Ergebnis

Die minimale Anbindung wurde isoliert erstellt und mit SpiderBasic 4.00
kompiliert. Im automatisierten Headless Edge 158.0.4370.33 bestanden der
isolierte Bridge-Test (10/10) und die SQLCipher-Anwendung einschließlich
Initialisierung, Unicode, Parameterbindung, Transaktionen und Fehlerfällen.
Bei absichtlich blockiertem Adapterimport meldete die kompilierte Anwendung
einen Initialisierungsfehler. Der normale und der absichtliche Fehlerlauf
sind getrennt im [Edge-Ergebnis](../tests/phase042-edge-result.json) erfasst.

Ein am 25.11.2026 vom Nutzer übermittelter weiterer Bericht meldet ebenfalls
10/10 bestandene Bridge-Prüfungen sowie bestandene Initialisierung,
Minimaltest, Parameterbindung, Transaktionen und Fehlerbehandlung. Er nennt
SQLite 3.49.2 und SQLCipher 4.9.0 community. Der Bericht enthält keine
Browserkennung oder Angaben zur Ausführungsart und wird daher nicht als
separater manueller Edge-Nachweis gewertet.

Die native Referenz wurde kompiliert und ausgeführt: fünf Prüfungen bestanden,
eine schlug fehl (ursprünglicher Phase-0.4.2-Lauf). Nach `CloseDatabase(0)`
meldete `IsDatabase(0)` weiterhin 1.
Außerdem akzeptierte die native Referenz einen wiederholten INSERT ohne
erneute Parameter und einen INSERT nach Setzen von Index -1; beide erzeugten
Zeilen mit zwei NULL-Werten. Der Adapter lehnt fehlende Parameter und negative
Indizes explizit ab. Diese Beobachtungen werden nicht als erfolgreiche native
Close-Prüfung dargestellt.
Siehe [API-Vergleich](./SQLite_API_Compatibility.md).
Im erweiterten Phase-0.4.3-Lauf enthält derselbe
[Edge-Bericht](../tests/phase042-edge-result.json) 19 bestandene und drei
fehlgeschlagene native Prüfungen, einschließlich der weiterhin fehlerhaften
Close-Prüfung.

`npm test` bestand mit sechs Tests, darunter die vorherigen SQLCipher-
Regressionen und zwei Adaptertests. Der Browserlauf beobachtete keine
externen HTTP-Anfragen. Phase-0.4.1-Node-Tests sind nicht mit tatsächlichen
SpiderBasic- oder Edge-Ergebnissen gleichzusetzen.

Für den IDE-Start erstellt der Build lokale Ressourcen im Quellordner. Der
beobachtete IDE-Webserver liefert `.mjs` als `text/plain`; deshalb werden
lokale `.js`-Kopien mit angepassten Importpfaden erzeugt, ohne die
Vendor-Quelldateien zu verändern. Ein ohne HTML-Einfügung kompiliertes
Gesamtprogramm bestand über diesen IDE-Webserver in Headless Edge 158:
Bridge 10/10 und alle sechs Initialisierungs-/SQL-Prüfungen. Drei separat
blockierte Ressourcen führten zu den erwarteten expliziten Fehlern. Es wurden
keine externen HTTP-Anfragen beobachtet. Details stehen im
[IDE-nahen Edge-Ergebnis](../tests/phase042-ide-edge-result.json). Anschließend
übermittelte der Nutzer den [F5-Gesamtbericht](../tests/phase042-ide-manual.txt):
Bridge 10/10 und alle sechs Initialisierungs-/SQL-Prüfungen bestanden. Eine
Browserkennung enthält der Bericht nicht; er wird nicht als separater
manueller Edge-Nachweis gewertet.

Die 28 einzelnen Abnahmepunkte stehen in
[Phase042_AcceptanceMatrix.md](./Phase042_AcceptanceMatrix.md). Ein
interaktiver manueller Edge-Lauf der Gesamtanwendung sowie vollständige native
API-Parität sind weiterhin nicht nachgewiesen. Ein vom Nutzer gemeldeter
IDE-Direktstart des isolierten Bridge-Tests schlug bei B-01 fehl, da der
Bridge-Namensraum fehlte; weitere Prüfungen wurden dabei nicht ausgeführt.
Nach Anpassung des isolierten Tests meldete der Nutzer im erneuten
IDE-Direktlauf 10/10 bestandene Bridge-Prüfungen. Der Bericht enthält keine
Browserkennung.
Die native Close-Abweichung bleibt offen; bestehende Komponenten wurden nicht
geändert. Phase 0.4.3 wurde später vom Nutzer separat freigegeben.

## Sicherheitsgrenzen

SQLCipher 4.9.0, SQLite 3.49.2 und OpenSSL 3.3.2 bleiben veraltet. Die
Anbindung ist ausschließlich eine technische Evaluation mit künstlichen
Daten; es gibt **keine Produktionsfreigabe**. Insbesondere fehlen Persistenz,
Passwort-/Recovery-Verwaltung und ein gesicherter WAL-/Snapshot-Prozess.
Der Testschlüssel ist nicht persistent und verbleibt in JavaScript.
