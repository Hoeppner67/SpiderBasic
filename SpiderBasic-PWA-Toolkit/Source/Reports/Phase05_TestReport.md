# Phase 5 – SpiderBasic-PWA-Modul: Testbericht

Stand: 30.11.2026. **Bewertung: PARTIAL.** Modul- und Bridgeintegration, SpiderBasic-Kompilierung, Status-/Online-/Offlineereignisse sowie ein vollständiger Updatezyklus wurden verifiziert. Der Browser stellte kein Installationsprompt-Ereignis bereit; ein vollständiger Offline-Neustart wurde in dieser Phase nicht abschließend nachgewiesen.

## Implementierte Funktionen

* Das aktuelle Modul `PWA.sbi` (in Phase 5 noch mit anderer Dateiendung) mit Status-, Installations-, Offline-, Update-, Versions- und Fehler-APIs.
* Ereigniskonstanten zur Verwendung mit SpiderBasic-`BindEvent()`. Wegen eines Compiler-Namenskonflikts existiert kein `PWA::BindEvent()`-Wrapper.
* Builder-Bridge in `pwa-register.js` mit Statusabfrage, Installationsprompt, Netzwerkereignissen, Updateprüfung und bestätigter Updateübernahme.
* Workerprotokoll für Offline-Bereitschaft und eine Updateübernahme, die bei mehreren App-Fenstern im Scope abgelehnt wird.
* Optionales `app.version` in der Projektkonfiguration; Bridge und Worker geben die Version aus.
* Status-, Installations- und Updatebeispiele mit passenden Konfigurationsdateien.
* UTF-8-BOM in allen drei SpiderBasic-Beispielquellen; der Compiler-Regressionslauf erkennt fehlerhaft dekodierte Textzeichen im JavaScript.

## Geänderte und neu erstellte Dateien

* Moduldatei – öffentliche Modul-API 0.5.0; heute `PWA.sbi`.
* `Templates/phase1-register.js`, `Templates/phase1-worker.js` – Bridge und Workerkommunikation; Updateübernahme samt Rückmeldung nach Reload.
* Damalige Quellen `Builder/PWA-Builder.pb`, `Builder/PWA-Manager-UI.pb` – Version 0.5.0 und optionales `app.version`. Die Oberfläche liegt inzwischen in `Builder/PWA-Manager.pb`.
* `Dist/PWA-Builder.exe`, `Dist/PWA-Manager.exe` – Windows-x64-Releases.
* `Examples/Phase5/PWA_Status.sb`, `PWA_Install.sb`, `PWA_Update.sb` – SpiderBasic-Beispiele mit UTF-8-BOM.
* `Examples/Phase5/*.config.json` – Beispielkonfigurationen.
* `Tests/Phase5-Compile.ps1`, `Tests/Phase4-Core.ps1` – Beispielkompilierung und Versions-/UTF-8-Regressionsprüfungen.
* `Documentation/SpiderBasic-Module.md`, `Documentation/Phase05_TestReport.md`, README, Projektstatus, Architektur-, Konfigurations-, Kommandozeilen- und Managerdokumentation.

## Testergebnisse

| Prüfung | Ergebnis |
|---|---|
| SpiderBasic 4.00 x86: Kompilierung aller drei Phase-5-Beispiele | Bestanden; echte JavaScript-Ausgaben erzeugt |
| UTF-8/Umlaute in SpiderBasic-Beispielcode | Bestanden nach UTF-8-BOM; Browser zeigte Texte wie „Aktualisierung prüfen“ korrekt |
| Bridge- und Worker-Syntax (`node --check`) | Bestanden |
| PureBasic 6.41 x64: PWA-Builder-Kompilierung und `--version` | Bestanden; Ausgabe `PWA-Builder 0.5.0` |
| Phase-1-Smoke-Regression | Bestanden; Unicode-/Leerzeichenpfade, Wiederholung, Hashänderung, Fehlercodes und Wiederherstellung |
| Phase-3-Ressourcenerkennung | Bestanden; zwei getrennte SpiderBasic-Exporte und Konfigurationen, Prozess-Exit 0 |
| Phase-4-Core inkl. HTML-UTF-8-BOM | Bestanden |
| Browser: Bridge, Support und Offline-Ready | Bestanden auf einer real kompilierten SpiderBasic-App; `supported = true`, `offlineReady = true` |
| Browser: Online-/Offlineereignisse | Bestanden; Statusanzeige wechselte beim Umschalten des Browsernetzwerks auf 0 und zurück auf 1 |
| Browser: Updateprüfung ohne neue Version | Bestanden; `#Event_NoUpdate`/Meldung beobachtet |
| Browser: Update auf App-Version 1.0.3 | Bestanden; wartender Worker erkannt, Bestätigung ausgelöst, Seite neu geladen, `#Event_UpdateApplied` angezeigt und alter Cache entfernt |
| Browser: Installationsprompt | Nicht verfügbar; `CanInstall() = 0`, der Browser löste kein `beforeinstallprompt` aus |
| Browser: kompletter Offline-Neustart der Modulprobe | Offen; die automatisierte Reload-Aktion kehrte nicht zuverlässig zurück. Phase-4-Offline-Test ist separat bestanden, ersetzt diesen Phase-5-Nachweis aber nicht. |
| Installation auf Gerät, Mehrtab-Ablehnung und Storage-Einschränkungen | Offen |

Die Browserprüfung lief über localhost mit einem exportierten SpiderBasic-Build und den durch den Builder erzeugten Manifest-, Bridge- und Workerdateien. Für die Textprüfung wurde das Beispiel mit dem echten SpiderBasic-Compiler erzeugt; der Builder verarbeitete den Exportpfad mit Leerzeichen und Umlaut. Die Browserprüfung beweist keine vollständige Offline-Verfügbarkeit dynamischer Module oder externer Funktionen.

## Bekannte Einschränkungen und offene Fehler

* `CanInstall()` hängt vom browsergesteuerten `beforeinstallprompt` ab. Browser ohne dieses Ereignis benötigen gegebenenfalls die manuelle Installationsfunktion ihres Menüs.
* `IsInstalled()` beschreibt nur den aktuellen Standalone-Kontext; `0` beweist nicht, dass die PWA auf dem Gerät nicht installiert ist.
* `IsOfflineReady()` prüft alle verpflichtenden Precache-Ressourcen des aktiven Workers, nicht beliebige dynamisch oder extern geladene App-Funktionen.
* Updateübernahme ist absichtlich auf ein einzelnes zustimmendes Fenster pro Scope begrenzt. Vor Übernahme muss die Anwendung nicht persistierte Daten speichern.
* Die Browser-Automatisierung bestätigte Online-/Offlineereignisse, nicht aber den kompletten Offline-Neustart in Phase 5.
* Kein Push, Background Sync, automatische Icon-Erzeugung aus dem Modul oder allgemeine Mehrfensterkoordination.

## Fehlerbereinigung und Optimierung nach Phase 5

Nach der Codeanalyse von Builder, Manager, Bridge, Worker und Modul wurden folgende Punkte behoben (Version bleibt 0.5.0):

* **Bridge:** `cacheVersion` war doppelt definiert (Getter von Methode überdeckt); wartende Updates wurden pro Seitenlaufzeit nur einmal gemeldet, weil alle Worker dieselbe Script-URL haben (erneute Prüfung blieb bei „wird geprüft …“); doppeltes `updateAvailable`-Ereignis; `ApplyUpdate()` konnte ohne `controllerchange` dauerhaft „in Arbeit“ bleiben (jetzt Timeout-Fehler); Initialisierungsfehler wurden durch einen alten Fehlertext unterdrückt; `IsSupported()` löschte den letzten Fehler.
* **Worker:** Navigationen auf gecachte Dateien erhalten nicht mehr pauschal die Einstiegsdatei; fehlt eine vorab gecachte Datei, wird das Netzwerk statt eines 503 verwendet; robustere Runtime-Cache-Größenrechnung.
* **Builder:** Icon-Prüfung gibt Bildhandles frei; Farbprüfung zentralisiert; Wiederherstellung verwalteter Dateien löscht das Ziel nicht mehr vor dem atomaren Ersetzen; Icon-Pfade werden nicht mehr versehentlich in `resources` gespeichert; Meldung fehlender Ressourcen ist auf 20 Zeilen begrenzt (verhindert volle Pipes) und nennt nur tatsächlich fehlende Dateien; Toolkit-Skripte werden über eine gemeinsame Kopfzeilenprüfung erkannt; statische Analyse berechnet Textlängen nur einmal.
* **Manager:** neues Projekt wird erst nach Befüllen des Formulars gespeichert; geänderte Exportverzeichnisse werden gespeichert; fehlgeschlagenes Öffnen stellt das vorherige Projekt wieder her und zeigt die Ursache; Rückfrage bei ungespeicherten Änderungen (Neu/Öffnen/zuletzt verwendet/Beenden, mit Abbrechen); erweiterte Eingabevalidierung (Farben, Icon-Pfade, Rand, Runtime-Cache, Scope, Start-URL); Mehrfachauswahl von Dateien und Verzeichnisimport (Slash, Dateilimit, einmaliges Aktualisieren); Änderung eines Ressourcenziels setzt die Überschreibfreigabe zurück; Fenster ist während eines Builds gesperrt; Prozess-Handles und Vorschaubild werden freigegeben.

Prüfung: Phase-1-, Phase-3-, Phase-4- und Phase-5-Kompilierungstests bestanden; beide Releases neu kompiliert; Browsertest mit zwei aufeinanderfolgenden Updates, Übernahme und Neustart ohne Server (Offline) bestanden. Die GUI wurde nur gestartet, ein Projekt geladen und geschlossen; die übrigen Manager-Abläufe sind nicht interaktiv abgenommen. Nicht geändert: nicht bereinigte `.pwa-backup-*`-Ordner im Export (bewusst als Wiederherstellungsmöglichkeit) und Komma-getrennte Listenfelder, die Pfade mit Komma nicht darstellen können.

## Empfehlungen für Phase 6

1. Den Offline-Neustart sowie Mehrtab-Ablehnung mit einem reproduzierbaren Browserlauf abnehmen.
2. Installationsabläufe in einem Browser testen, der `beforeinstallprompt` tatsächlich auslöst; manuelle Installationspfade dokumentieren.
3. Für repräsentative Anwendungen dynamische Ressourcen und tatsächlich benötigte Offline-Funktionspfade ergänzen.
4. Phase 6 wurde nicht begonnen.
