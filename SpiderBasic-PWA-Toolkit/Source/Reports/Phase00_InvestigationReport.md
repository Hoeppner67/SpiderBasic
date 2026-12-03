# Phase 0: Untersuchungsbericht

Stand: 30.11.2026. Nur Bestandsaufnahme und isolierte Proben; keine produktive Implementierung.

## 1. Ergebnis und Grenzen

SpiderBasic 4.00 ist installiert; zwei kleine Web-Apps wurden exportiert und in der integrierten Browserumgebung ausgeführt. Eine externe JavaScript-Brücke funktioniert in dieser Probe auch mit der Compileroption `--optimizejs`. SQLite wurde im Browser in einer In-Memory-Datenbank erfolgreich ausgeführt. Diese Ergebnisse beweisen weder PWA-Funktion noch Offline-Betrieb.

Die Phase-0-Prüfung war bei Abschluss des Berichts **noch nicht vollständig**: Nach Hinweis auf den Installationspfad wurde PureBasic 6.41 x64 gefunden und praktisch geprüft. Ein tatsächlicher SpiderBasic-IDE-Postprocessing-Aufruf konnte dagegen nicht durchgeführt werden. Insbesondere automatische Ausführung, Fehlercodes und Verhalten bei fehlgeschlagenem Export sind praktisch offen. Auch die vollständige Offline-Abhängigkeitsmenge und ein SQLite-/WASM-Offline-Test sind nicht nachgewiesen. Phase 1 wurde anschließend ausdrücklich beauftragt; die verbliebenen Einschränkungen stehen im [Phase-1-Testbericht](Phase01_TestReport.md).

## 2. Bestehende Implementierung

Geprüft wurden der damalige Prototyp `PWA.sbi` (heute `PWA-Legacy.sbi`), `Demo.sb`, `pwa-bootstrap.js`, `service-worker.template.js`, `build-pwa.py` und [README.md](../README.md). Der historische Prototyp liegt nur im Entwicklungsbaum, nicht im regulären Release.

| Befund | Auswirkung |
|---|---|
| Damals inkludierte `Demo.sb` `PWA.pbi`; vorhanden war nur der Prototyp `PWA.sbi`. `sbcompiler Demo.sb --check` meldete die fehlende Datei. | Historischer Befund: Die Demo war nicht kompilierbar. Sie referenziert inzwischen den erhaltenen Prototyp `PWA-Legacy.sbi`. Der damalige isolierte Syntaxcheck des Prototyps war kein Laufzeitnachweis. |
| `build-pwa.py` verwendet Python und erfasst rekursiv Dateien anhand breiter Endungslisten. | Nicht die gewünschte eigenständige PureBasic-Lösung; Daten, Exporte oder Geheimnisse mit passenden Endungen können versehentlich in den öffentlichen Cache gelangen. |
| Das Skript schreibt Bootstrap und Manifest bereits vor Prüfung des HTML-Heads und schreibt das HTML vor Fertigstellung des Workers. | Bei einem Fehler kann ein teilweise veränderter Export zurückbleiben. Symbolabmessungen werden nicht geprüft. |
| Der Ressourcenlauf prüft weder endgültige Dateiziele noch Reparse-Points/Junctions; HTML-Eintrag und weitere Dateien können über Links auf andere Ziele zeigen. | Der Schutz außerhalb des Ausgabeordners ist nicht nachgewiesen; Verzeichnisschutz muss neu entworfen und getestet werden. |
| Der Worker vergleicht vollständige URLs mit der Dateiliste. Der reale Export verwendet etwa `app.js?t=...` und `main.js?t=...`. | Die nicht mit Query-String aufgeführten Requests treffen die Allowlist nicht; Offline-Start kann scheitern. |
| `apply()` sendet `skipWaiting`; bei `controllerchange` lädt der auslösende Tab neu. Der neue Worker ruft `clients.claim()` auf und löscht alte App-Caches. | Andere offene Tabs können mit neuem Worker und entfernten Ressourcen ihrer alten Version weiterlaufen. Mehrfenster- und Versionskonsistenz sind nicht gewährleistet. |
| Bootstrap-Initialisierung registriert Listener vor Abschluss der asynchronen Registrierung. Bei erneutem Versuch nach Fehlschlag werden Listener erneut registriert. | Doppelte Ereignisse sind möglich; Wiederholbarkeit ist nicht robust. |
| `PWA::Init`, Installations- und Update-Methoden melden den Start, nicht den asynchronen Erfolg; die Queue verarbeitet mehrere Ereignisse. | Das Start-/Ergebnisprinzip und die nichtblockierende Queue sind als Ideen brauchbar, aber API, Fehlerzustände und Wiederholungen müssen neu abgesichert werden. |
| `IsInstalled()` prüft nur den aktuellen Darstellungsmodus; `IsOnline()` nutzt den Browserstatus. | Diese Einschränkungen sind richtig und sollten dokumentiert bleiben. |

`node --check pwa-bootstrap.js` war erfolgreich. JavaScript-Syntax ist keine funktionale oder sicherheitstechnische Abnahme. Eine Übernahme von Code ist erst nach gezielter Korrektur und Tests sinnvoll.

## 3. Werkzeuge und Quellen

* `C:\Program Files (x86)\SpiderBasic\Compilers\sbcompiler.exe --version`: **SpiderBasic 4.00 (Windows - x86)**; der Versionsaufruf selbst lieferte Exit-Code 1, erfolgreiche Exporte Code 0. Die IDE-Fensterüberschrift zeigte ebenfalls 4.00 (x86).
* Nach einem Hinweis auf `C:\Users\Thors\AppData\Local\Programs\PureBasic` wurde dort `Compilers\pbcompiler.exe` gefunden: **PureBasic 6.41 (Windows - x64)**. Der Versionsaufruf selbst lieferte Exit-Code 1, der erfolgreiche Probe-Build Exit-Code 0. Die anfängliche Suche hatte diesen Benutzerinstallationspfad nicht umfasst.
* Java 27.0.1.1 war vorhanden; die Optimierungsoption wurde bei einer Probe erfolgreich aufgerufen. Node wurde nur für einen lokalen Testserver und die Syntaxprüfung verwendet, nicht als geplante Toolkit-Laufzeit. Der Browsertest lief in der integrierten VS-Code-Browserumgebung mit Electron 43.8.10/Chromium 150; das ist kein Test von Chrome, Edge oder Safari als eigenständige Produkte.
* Die folgenden angegebenen Seiten waren am 30.11.2026 abrufbar: [SpiderBasic-Dokumentation](https://www.spiderbasic.com/documentation/), [Compiler](https://www.spiderbasic.com/documentation/reference/ide_compiler.html), [CLI](https://www.spiderbasic.com/documentation/reference/cli_compiler.html), [Create App](https://www.spiderbasic.com/documentation/reference/ide_createapp.html), [External Tools](https://www.spiderbasic.com/documentation/reference/ide_externaltools.html), [Module](https://www.spiderbasic.com/documentation/reference/module.html), [Inline-JavaScript](https://www.spiderbasic.com/documentation/reference/inlinedjs.html), [PureBasic](https://www.purebasic.com/documentation/) und [MDN PWA](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps). Abrufbarkeit belegt nicht, dass die Online-Seiten exakt dem lokalen Build entsprechen; etwa die External-Tools-Seite enthält übertragene „Create Executable“-Bezeichnungen.
* [PureBasic JSON](https://www.purebasic.com/documentation/json/index.html) dokumentiert u. a. `LoadJSON`, `JSONType` und Fehlermeldungen; [File](https://www.purebasic.com/documentation/file/index.html), [FileSystem](https://www.purebasic.com/documentation/filesystem/index.html), [Cipher](https://www.purebasic.com/documentation/cipher/index.html) und [Image](https://www.purebasic.com/documentation/image/index.html) bieten relevante Datei-, SHA-2- und Bildfunktionen. Ein begrenzter Funktionstest mit 6.41 ist unten dokumentiert; die Sicherheit gegen Junction-Rennen wurde nicht getestet. Für belastbare Windows-Dateioperationen können zusätzlich dokumentierte Windows-APIs nötig sein.

### PureBasic-Praxistest

`Tests/Phase00/PureBasicProbe.pb` wurde damals mit `pbcompiler --console --output` als eigenständige Windows-x64-EXE kompiliert und ausgeführt. In einem neuen Testverzeichnis mit Leerzeichen und Umlaut bestand die Probe: gültiges JSON und Zahlentyp, ungültiges JSON mit Fehlertext, Dateioperationen einschließlich fehlendem Elternverzeichnis, UTF-8-Roundtrip, SHA-256 des Inhalts `abc` gegen den bekannten Referenzwert sowie PNG-Erzeugung, Laden und Maße `192 × 192`. Die tatsächlich geschriebenen UTF-8-Bytes und PNG-Maße wurden zusätzlich unabhängig mit .NET geprüft. Erfolg: Exit 0; fehlendes Argument und bereits vorhandene Testdateien: jeweils Exit 2. Der Test verweigert das Überschreiben seiner Ausgabedateien. Für aktuelle Kompilierungen gilt zusätzlich `/XP`; siehe [Phase-6-Testbericht](Phase06_TestReport.md).

Dies belegt grundlegende Eignung, nicht JSON-Schemavalidierung, alle Fehlerkanäle, fehlende Schreibrechte, Dateisystemrennen oder eine vollständige Builder-Implementierung. Die EXE wurde auf dem Entwicklungsrechner ausgeführt; ein Test auf einem separaten Rechner ohne PureBasic ist offen.

## 4. Reale Web-App-Ausgabe

Die Probequellen liegen im Quellpaket unter `Tests/Phase00`. Mit den dokumentierten Compileroptionen `--output`, `--javascript`, `--librarypath`, `--copylibraries` und `--commented` entstanden für jede Probe `index.html`, `app.js` und ein lokaler Bibliotheksordner `spiderbasic`. Der Kopiervorgang enthielt 189 Dateien; deren vollständige Aufnahme in den App-Cache wäre weder notwendig noch sicher.

Das erzeugte HTML referenzierte `platform.js`, `init.js`, `dojo/dojo.js`, `main.js?t=<Zeitwert>`, CSS und `app.js?t=<Zeitwert>`; beim Fensterbeispiel zusätzlich `xdate.min.js`. `dojoConfig.baseUrl` zeigte auf `spiderbasic/`. Bei der Browserausführung wurden darüber hinaus Dojo-Sprachdateien, weitere JavaScript-Module, JSON und Bilder dynamisch angefordert. Die konkrete Liste hängt von Sprache, Funktionen und Laufzeitpfaden ab; eine einmalige Netzwerkmessung ist keine vollständige Abhängigkeitsanalyse.

Die SQLite-Probe erzeugte im Browser `42` aus einer SQL-Abfrage. Sie lud unter anderem `spiderbasic/sql.min.js` dynamisch; die installierte Datei ist 2.167.211 Bytes groß. In den untersuchten installierten Bibliotheken wurde keine separate `.wasm`-Datei gefunden. Daraus folgt **nicht**, dass andere Versionen oder Anwendungen keine WASM-Dateien benötigen. Eine Offline-Prüfung der SQLite-Probe wurde nicht durchgeführt.

Die zeitabhängigen Query-Parameter sind eine konkrete Gefahr sowohl für Cache-Matching als auch für reproduzierbare Versions-Hashes. Weder ein pauschales Ignorieren aller Query-Parameter noch eine pauschale Veränderung generierter URLs ist ohne enges, getestetes Regelwerk zulässig.

## 5. Modul-/JavaScript-Probe

`BridgeProbe.sb` verwendet ein Modul mit den dokumentierten lokalen `v_`-Namen und `bridge.js` als externen Namensraum. Das Skript wurde testweise im generierten HTML vor der App eingebunden. Ergebnis im Browser: Zahl `21 → 42`, String `Grüße → Grüße ✓`, Promise-Ereignisse `17,18` in Reihenfolge über einen SpiderBasic-Timer. Gleiches Ergebnis mit `--optimizejs`; in beiden Fällen keine gemeldeten Browser-Page-Errors. Der Test beweist nicht allgemeine Callback-Kompatibilität, erneute Initialisierung oder weitere Browser.

Ein erster Versuch mit einem UTF-8-Quelltext ohne BOM zeigte `GrÃ¼ÃŸe`; die aktuelle Probe erzeugt die Zeichen deshalb über `Chr()` und testet den Brückentransport unabhängig von der Quelldatei-Erkennung. UTF-8-Quelldateien und IDE-Speicherformat müssen separat geklärt werden. Die anfängliche Prozedur `Next` war ein reserviertes Schlüsselwort und wurde in `NextEvent` umbenannt.

Bei parallelen Compilerstarts traten `Error: java optimizer` und `Cannot create output file 'app.js'` auf; die anschließenden sequenziellen Kompilierungen waren erfolgreich. Eine gemeinsame temporäre Ressource ist eine mögliche Ursache, aber nicht bewiesen. Proben deshalb vorerst sequenziell ausführen.

## 6. IDE-Integration

Die offizielle Create-App-Seite beschreibt für **Web app** `Commandline` und `Arguments` als Nachbearbeitungsprogramm nach erfolgreicher App-Erstellung. Die External-Tools-Seite dokumentiert u. a. `%PATH`, `%FILE`, `%PROJECT`, `%HOME`, `%EXECUTABLE`, Compile-/Executable-Trigger und „Wait until tool quits“. `%EXECUTABLE` wird dort für erstellte Executables beschrieben; seine Bedeutung für den Web-App-Ausgabeordner darf nicht unterstellt werden. Ein Platzhalter für das Web-Ausgabeverzeichnis oder die Auswirkungen eines Tool-Exit-Codes auf die IDE sind nicht belegt.

Die vorhandene IDE 4.00 wurde beobachtet; das Öffnen des Compiler-/Tools-Menüs scheiterte auch in Phase 2 an der verfügbaren UI-Automatisierung. Es wurde kein bestehendes Benutzerprojekt verändert oder exportiert und kein Postprocessor konfiguriert. Damit sind reale Felder, Parameterquotierung, Arbeitsverzeichnis, Synchronicität, Erfolg-/Fehlerauslösung und Exit-Code-Verhalten weiterhin offen. Der dokumentierte Create-App-Postprocessor bleibt ein Kandidat, nicht eine praktisch bestätigte Integration. Details und Anleitung stehen im [Phase-2-Bericht](Phase02_TestReport.md).

## 7. Reproduzierbarkeit der Proben

Die Quellen der Browserproben im Quellpaket sind `BridgeProbe.sb`, `bridge.js` und `SQLiteProbe.sb`. Exportziel muss ein neues, leeres Testverzeichnis sein. Beispiel in PowerShell, nach Anpassung von `$out`:

```powershell
$compiler = 'C:\Program Files (x86)\SpiderBasic\Compilers\sbcompiler.exe'
$out = 'C:\Temp\SpiderBasicPhase00'
New-Item -ItemType Directory -Path $out -Force | Out-Null
& $compiler 'Tests\Phase00\BridgeProbe.sb' --output "$out\index.html" --javascript 'app.js' --librarypath 'spiderbasic' --copylibraries "$out\spiderbasic" --commented
```

Für den Brückentest `bridge.js` aus `Tests\Phase00` in das Testausgabeverzeichnis kopieren und im **generierten** `index.html` unmittelbar nach `<head>` `<script src="bridge.js"></script>` einfügen. Über einen lokalen HTTP-Server die konkrete Datei `index.html` laden; im Browser sind `document.documentElement.dataset.phase00Sync` und `dataset.phase00Events` zu prüfen. Erwartet: `[42,"Grüße ✓"]` und `17,18,`. Den Export getrennt mit `--optimizejs` statt `--commented` wiederholen.

Für SQLite dasselbe Verfahren mit `Tests\Phase00\SQLiteProbe.sb` in einem separaten Testverzeichnis durchführen, ohne Bootstrap-Einfügung. Die dort erzeugte `index.html` laden und `document.documentElement.dataset.phase00Sqlite` prüfen: `42`. Beide Tests benötigen lokal kopierte Bibliotheken; `file://` ist kein geeigneter PWA-Test.

PureBasic-Probe separat aus dem Projektstamm mit einem neuen, leeren Testverzeichnis ausführen:

```powershell
$compiler = 'C:\Users\Thors\AppData\Local\Programs\PureBasic\Compilers\pbcompiler.exe' # historischer Phase-0-Aufruf ohne /XP
$testDir = 'C:\Temp\PB Prüfung'
New-Item -ItemType Directory -Path $testDir
& $compiler 'Tests\Phase00\PureBasicProbe.pb' --console --output "$testDir\PureBasicProbe.exe"
& "$testDir\PureBasicProbe.exe" $testDir
```

Die EXE legt `probe.txt` und `probe.png` im angegebenen Verzeichnis an; bei einem erneuten Lauf muss ein anderes leeres Testverzeichnis verwendet werden. Ohne Argument oder bei vorhandenen Ausgabedateien liefert sie Exit 2.

## 8. Offene Voraussetzungen

1. PureBasic-Dateifehler, insbesondere fehlende Schreibrechte und separate Ausführung ohne installierte Entwicklungsumgebung, ergänzend prüfen.
2. Isoliertes SpiderBasic-Testprojekt in der IDE öffnen und sowohl erfolgreichen als auch fehlerhaften Create-App-Lauf mit protokollierendem Postprocessor prüfen; Projekt- und IDE-Einstellungen danach kontrolliert wiederherstellen.
3. Offline-Abhängigkeiten für mehrere Sprach-/Featurepfade und SQLite/WASM durch Netzwerkmitschnitt plus echte Offline-Neustarts bestimmen; Abhängigkeiten und Nutzerdaten trennen.
4. Sichere Windows-Pfadprüfung einschließlich Junctions, Symlinks und Rennen praktisch nachweisen; Mehrdatei-Commit/Rollback und Mehrfenster-Updateprotokoll prototypisieren.
5. Callback-Alternative, Installations-User-Activation, Speicherversprechen, Event-Überläufe und weitere Browser gezielt testen.

Die Architektur ist in [Architecture.md](Architecture.md) beschrieben; der prüfbare Status steht in der [Abnahmematrix](Phase00_AcceptanceMatrix.md).
