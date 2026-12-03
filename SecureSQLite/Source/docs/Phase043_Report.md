# Phase 0.4.3: Ergebnis und offene Nachweise

Das isolierte `SQLite::`-Modul enthält 35 öffentliche Funktionen, die alle in
der kompilierten SpiderBasic-Testsuite mindestens einmal aufgerufen wurden.
Die [native Bestandsaufnahme](./SQLite_NativeInventory.md) erfasst alle 30
offiziellen Befehle und jeweils mindestens einen Browserablauf. Die
[Kompatibilitätsmatrix](./SQLite_API_Compatibility.md) ordnet 25 native
Befehle B, fünf D und zehn Erweiterungen C zu; A wurde nicht vergeben.
Nicht alle nativen Fehler- und Grenzfälle wurden geprüft.

In Headless Edge 158.0.4370.33 bestand die zentrale kompilierte Suite mit
134/134 Prüfungen. Die fünf Einzelgruppen bestanden ebenfalls. Zwei
absichtlich blockierte Ressourcen ergaben im IDE-nahen Lauf kontrollierte
Fehler und werden nicht als erfolgreiche Initialisierung gezählt.
[Gesamtlauf](../tests/phase043-edge-result.json),
[IDE-naher Lauf](../tests/phase043-ide-edge-result.json).
Der Nutzer bestätigte anschließend den interaktiven F5-Lauf der endgültigen
Suite mit 134/134 Prüfungen und 543 ms; eine Browserkennung enthielt der
Bericht nicht. Eine [Zusammenfassung](../tests/phase043-ide-manual.txt) hält
die übermittelten Ergebnisse fest. Anschließend bestand auch der IDE-nahe
Headless-Edge-Lauf des endgültigen Builds erneut.

Die erweiterte native Referenz meldete 19 bestandene und drei fehlgeschlagene
Prüfungen: `FirstDatabaseRow` lieferte einen veralteten Wert,
`IsDatabase(0)` blieb nach `CloseDatabase(0)` 1 und eine automatisch
vergebene Datenbank blieb nach `CloseDatabase(#PB_All)` beschreibbar.
Der separate native Downloadtest bestätigte eine künstliche SQLite-Datei;
dies implementiert keinen öffentlichen Export im Modul.

Die Regressionen bestanden mit 12/12 Node-Tests und 18/18 Phase-0.4.1-
Kernprüfungen in tatsächlichem Headless Edge. Die Phase-0.4.2-Bridge und
Gesamtanwendung bestanden erneut. Die native Referenzfehler und absichtlich
blockierte Initialisierung bleiben in den Berichten ausdrücklich
`FAILED`. In den automatisierten Browserläufen wurden keine externen
HTTP-Anfragen beobachtet.

Die [Abnahmematrix](./Phase043_AcceptanceMatrix.md) weist die einzelnen
Nachweise und Grenzen aus. Leistungsmessungen und deren Grenzen stehen in
[Benchmarks.md](./Benchmarks.md).

## Einschränkungen und Empfehlung

Das Modul ist eine Evaluation, **keine Produktionsfreigabe**. BLOB-Puffer,
`DatabaseID`, Export und ExportMemory sind nicht implementiert. Quad-Werte
außerhalb des sicheren JavaScript-Number-Bereichs werden abgelehnt.
Ergebnisse werden vollständig materialisiert. SQL ist nicht auf read-only
beschränkt; Schlüssel-PRAGMAs und Dateizugriffe sind keine abgesicherte
Schnittstellengrenze. SQLCipher 4.9.0, SQLite 3.49.2 und OpenSSL 3.3.2
bleiben veraltet. Persistenz, WAL-/Snapshot-Konsistenz, Passwortverwaltung
und Recovery sind offen.

Vor Phase 0.4.4 empfiehlt sich eine separate Festlegung und Prüfung der
Export-, Sicherheits- und Konsistenzgrenzen. Phase 0.4.4 wurde nicht begonnen.
