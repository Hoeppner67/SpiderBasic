# SpiderBasic-Integration: Phase 0.4.2

Nur für künstliche Testdaten: der verwendete SQLCipher-/SQLite-/OpenSSL-Build
ist veraltet und nicht für den Produktiveinsatz freigegeben.

## Build und manueller Start

Voraussetzungen: Windows, SpiderBasic 4.00 am üblichen Installationspfad,
Node.js 20 oder neuer und Microsoft Edge. Im Evaluationsverzeichnis:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\Start-Phase042.ps1
```

Das Skript führt `scripts\Build-Phase042.ps1` aus, startet anschließend den
lokalen HTTP-Server auf `127.0.0.1:41731` und öffnet die kompilierte
`dist/phase042/SQLite_MinimalTest.html` in Edge. PowerShell geöffnet lassen;
mit Ctrl+C wird der Server beendet. Ist der Port bereits belegt, meldet der
Server einen Fehler; keinen fremden Server beenden.

„Alle Tests“ führt zunächst die kompilierte isolierte Bridge-Anwendung in
einem lokalen eingebetteten Frame aus und startet bei Erfolg Initialisierung
und SQL-Tests. Einzelne Prüfungen lassen sich über die Schaltflächen starten;
der Bericht kann kopiert werden. Nicht ausgeführte Prüfungen erscheinen nicht
als bestanden. Die native Referenz ist zusätzlich unter
`http://127.0.0.1:41731/dist/phase042/SQLite_NativeReference.html` erreichbar.
Ihre beobachtete Close-Abweichung wird ausdrücklich als Fehler ausgegeben.

Alternativ nur kompilieren:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\Build-Phase042.ps1
```

Der Build ruft den installierten `Compilers\sbcompiler.exe` für die
Testanwendungen von Phase 0.4.2 und 0.4.3 mit `/OUTPUT`, `/JAVASCRIPT` und
`/LIBRARYPATH libraries/javascript/` auf. Er kopiert die installierte
SpiderBasic-Laufzeit und die benötigten lokalen SQLCipher-Dateien nach
`dist\phase042`; das erzeugte HTML wird automatisiert bei jedem Build um die
Bridge-Skripte ergänzt. Es sind keine manuellen Änderungen an generierten
Dateien erforderlich.

## Start aus der SpiderBasic-IDE

1. Im Evaluationsverzeichnis den oben genannten Build ausführen. Er erstellt
   zusätzlich `examples\spiderbasic\phase042-assets`; nach Änderungen an den
   Bridge-, Adapter- oder Bridge-Testquellen den Build erneut ausführen.
2. `examples\spiderbasic\SQLite_MinimalTest.sb` in SpiderBasic 4.00 öffnen
   und mit F5 starten. Der IDE-Webserver muss den Quellordner und die
   SpiderBasic-Laufzeit bereitstellen.
3. Das Laden der lokalen Bridge abwarten und „Alle Tests“ auswählen. Die
   Schaltflächen bleiben während des Ladens deaktiviert. Fehlende Dateien
   und Zeitüberschreitungen werden im Bericht angezeigt.

Der beobachtete IDE-Webserver lieferte `.mjs` als `text/plain`. Der Build
erstellt daher im ignorierten Ressourcenordner `.js`-Kopien der Module und
passt ausschließlich deren lokale Importpfade an. Das eigentliche
SQLCipher-Modul wird byteidentisch kopiert; die Vendor-Quelldateien bleiben
unverändert. Der isolierte Bridge-Test wird dort gesondert kompiliert und
verwendet die IDE-Laufzeit unter `/spiderbasic/libraries/javascript/`.

Ein mit demselben Compiler ohne HTML-Einfügung erzeugter Gesamttest bestand
über den tatsächlich laufenden IDE-Webserver in Headless Edge. Ein
anschließend vom Nutzer übermittelter [F5-Gesamtbericht](../tests/phase042-ide-manual.txt)
bestätigt die Bridge mit 10/10 und alle sechs Initialisierungs-/SQL-Prüfungen;
eine Browserkennung enthält der Bericht nicht.
Der oben beschriebene Build-/Serverweg bleibt eine Alternative.

Für Phase 0.4.3 nach dem Build `SQLite_TestSuite.sb` statt
`SQLite_MinimalTest.sb` mit F5 starten und „Alle Tests ausführen“ auswählen.
Alternativ ist `dist/phase042/SQLite_TestSuite.html` über den lokalen
Testserver erreichbar. Einzelne Gruppen und `SQLite_Benchmark.sb` verwenden
dieselben lokalen Ressourcen. Der IDE-nahe automatisierte Lauf der neuen Suite
ist im [Ergebnis](../tests/phase043-ide-edge-result.json) dokumentiert. Der
Nutzer übermittelte zusätzlich einen interaktiven F5-Bericht mit 134/134
bestandenen Prüfungen; eine Browserkennung wurde nicht mitgeteilt.

## Architektur und Grenzen

Die Initialisierung ist asynchron (`StartInitialize`, Status 0/1/2/3);
`Open` und SQL-Aufrufe laufen danach synchron. Der Adapter erzeugt pro
temporärer Datenbank 32 Zufallsbytes mit Web Crypto und verwendet das
dokumentierte SQLCipher-Rohschlüsselformat. Schlüssel bleiben in JavaScript
und werden nicht protokolliert oder persistent gespeichert. Vor Erfolg prüft
der Adapter SQLCipher-Version und den Dateikopf einer geschriebenen Testdatei;
ein unverschlüsselter Rückfall ist nicht vorgesehen.

Die Speicherdatei liegt in MEMFS und wird beim Schließen entfernt. Dies ist
keine garantierte Speicherlöschung. Es gibt keine IndexedDB-Persistenz,
Passwortverwaltung, Recovery oder Exportfunktion; WAL-/Snapshot-Konsistenz
bleibt offen. `Error()` muss nach Werten wie 0 oder `""` zur Unterscheidung
eines Fehlers geprüft werden. Weitere Abweichungen stehen in
[SQLite_API_Compatibility.md](./SQLite_API_Compatibility.md).

## Ergänzende automatisierte Tests

`npm test` prüft Node-Regressionen, aber ersetzt keinen Browser. Der
optionale [Edge-Runner](../tests/phase042-edge.mjs) benötigt einen laufenden
lokalen Server und ist kein Ersatz für die manuelle Oberfläche:

```powershell
node .\tests\phase042-edge.mjs http://127.0.0.1:41731/dist/phase042/
```

Er verwendet ein eigenes temporäres Edge-Profil und prüft zusätzlich den
kontrollierten Initialisierungsfehler durch blockierten Adapterimport. Die
Ergebnisdatei enthält auch den erwarteten Fehlerlauf und die fehlgeschlagene
native Close-Prüfung; diese dürfen nicht als erfolgreiche Tests ausgegeben
werden.

Für den IDE-nahen automatisierten Test den Build ausführen und die IDE mit
ihrem lokalen Webserver geöffnet lassen. Die URL an den tatsächlich von der
IDE verwendeten Port anpassen:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\Test-Phase042IDE.ps1 -BaseUrl http://127.0.0.1:19080/
```

Das Skript kompiliert die Gesamtanwendung vorübergehend ohne HTML-Einfügung
im Quellordner, prüft den Gesamtlauf und drei blockierte Ressourcen in einem
eigenen Headless-Edge-Profil und entfernt die beiden temporären Probe-Dateien.
Der [IDE-nahe Ergebnisbericht](../tests/phase042-ide-edge-result.json) enthält
die erwarteten Fehlerfälle ausdrücklich als `FAILED`. Er ist vom separat
übermittelten interaktiven F5-Bericht zu unterscheiden.
