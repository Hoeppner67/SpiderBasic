# JavaScript-Bridge-Diagnose

## Tatsächlicher Ablauf

Der installierte SpiderBasic-Compiler 4.00 erzeugt HTML und JavaScript.
Der Build fügt das lokale klassische Bridge-Skript vor dem erzeugten
Anwendungsskript ein. SQLCipher wird erst nach Benutzeraktion über einen
dynamischen lokalen ES-Modulimport und die asynchrone WASM-Initialisierung
geladen. Die SpiderBasic-Prozeduren rufen den globalen Namensraum
`SQLCipherPhase042` über Inline-JavaScript auf.

Der isolierte Bridge-Test verwendet den unabhängigen Namensraum
`SQLCipherPhase042BridgeProbe` und keine SQLCipher-Aufrufe. In Edge 158
(Headless) wurden zehn Prüfungen einschließlich JavaScript-Ausnahme,
Modulaufruf sowie erfolgreichem und fehlgeschlagenem Promise mit
SpiderBasic-Timer bestanden. Die Soll-Ist-Vergleiche laufen in SpiderBasic.
Das Ergebnis ist im [Edge-Bericht](../tests/phase042-edge-result.json)
festgehalten. Der separate Test lief auch im integrierten VS-Code-Browser;
dieser ist kein Edge-Nachweis.

## IDE-Direktstart

Ein vom Nutzer am 25.11.2026 übermittelter Direktstart des isolierten
Bridge-Tests aus der IDE meldete B-01 **FEHLGESCHLAGEN**:
`SQLCipherPhase042BridgeProbe` war nicht vorhanden; weitere Prüfungen wurden
nicht ausgeführt. Der Bericht enthält keine Browserkennung. Beim regulären
Build wird das Bridge-Skript erst durch `Build-Phase042.ps1` in das erzeugte
HTML eingefügt; dieser Einbindungsschritt findet beim unveränderten
IDE-Compile/Run nicht statt.

Der IDE-Webserver lieferte die Bridge-Datei nach Verschieben in den
Quellordner mit HTTP 200. Der isolierte Test lädt sie nun bei Bedarf von
dort nach; die Testschaltfläche bleibt bis zum Ladeabschluss deaktiviert,
Ladefehler und Zeitüberschreitungen werden ausdrücklich angezeigt. Ein
Compilerlauf ohne HTML-Einfügung bestand anschließend 10/10 Bridge-Prüfungen
in Headless Edge; eine dort absichtlich blockierte Bridge-Datei ergab den
ausdrücklichen Fehler B-LOAD. Der Nutzer meldete nach erneutem IDE-Start
10/10 bestandene Bridge-Prüfungen, einschließlich Unicode und beider
Promise-Ergebnisse. Der übermittelte Bericht enthält keine Browserkennung.
Der Build bereitet jetzt auch die lokalen Ressourcen für die
SQLCipher-Gesamtanwendung vor. Deren ohne HTML-Einfügung kompiliertes
Programm bestand über den IDE-Webserver in Headless Edge; blockierte
Bridge-, Adapter- und Bridge-Test-Dateien meldeten jeweils einen Fehler.
Der Nutzer bestätigte anschließend den F5-Gesamtlauf mit einem
[Bericht](../tests/phase042-ide-manual.txt): Bridge 10/10 sowie
Initialisierungs- und SQL-Prüfungen bestanden. Der Bericht enthält keine
Browserkennung.

## Behebung während der Entwicklung

- Ein erstes ohne UTF-8-BOM kompiliertes Beispiel zeigte Mojibake wie
  `Ã¤` statt `ä`. Der Compiler interpretierte die betreffende Datei nicht
  als UTF-8. Die SpiderBasic-Quelldateien mit Unicode werden mit UTF-8-BOM
  gespeichert; der nachfolgende Lauf zeigte tatsächlich `äöü 😀`.
- Eine erste Promise-Probe schrieb versehentlich `v_successjob` statt der
  vom Compiler erzeugten globalen Variable `g_successjob`. Der Test meldete
  den fehlgeschlagenen Start. Nach Korrektur erreichte der Timer beide
  erwarteten Abschlüsse.

Der Compiler prüft Inline-JavaScript nicht auf Syntax oder gültige Namen.
Lokale Variablen und Parameter erscheinen hier als `v_...`, globale
Variablen im generierten Code als `g_...`. Die tatsächliche Ausgabe ist bei
Fehlersuche maßgeblich; siehe auch die
[SpiderBasic-Dokumentation](https://www.spiderbasic.com/documentation/reference/inlinedjs.html).
