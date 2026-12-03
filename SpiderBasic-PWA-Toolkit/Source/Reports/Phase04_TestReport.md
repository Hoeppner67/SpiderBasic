# Phase 4 – PWA-Manager-Testbericht

Stand: 30.11.2026. **Bewertung: PARTIAL.** Der gemeinsame PureBasic-Core, die neue Icon- und Ressourcenverarbeitung, beide Windows-x64-Releases, die CLI-Regressionen und ein Browser-Offline-Test wurden geprüft. Der Manager konnte eine Projektkonfiguration öffnen und speichern; die vollständige interaktive GUI-Abnahme und ein tatsächlicher Aufruf aus der SpiderBasic-IDE sind offen. Ein PASS wird deshalb nicht vergeben.

## Implementierte Funktionen

* Native PureBasic-GUI 0.4.0 mit Projekt-, Icon-, Ressourcen-, Offline- und Diagnosebereichen.
* Projektbezogenes Öffnen/Speichern mit atomarem Austausch; unbekannte JSON-Felder bleiben auch in verwalteten Ressourcen erhalten.
* Icon-Erzeugung für 192, 512, Maskable-512, Apple-Touch-180, Favicon-32 und Favicon-16 aus einer PNG-Quelle.
* Verwaltete externe Projektressourcen mit relativen Exportzielen, Offline-Auswahl, Zielkonflikt-/Overwrite-Regeln und Staging/Rollback.
* Manager und CLI verwenden denselben Builder-Kern. Die CLI bleibt eigenständig verfügbar; Dry-Run-Argumente werden getrennt von `--build` übergeben.
* Sicheres Auflösen nicht vorhandener, verschachtelter Ressourcenziele über den nächstgelegenen vorhandenen Ordner; Reparse-Points bleiben ausgeschlossen.
* Die generierte HTML-Einstiegsdatei beginnt mit einem UTF-8-BOM, damit Browser UTF-8 auch ohne HTTP-Charset-Header erkennen. Der Reader entfernt einen vorhandenen BOM beim Einlesen, sodass wiederholte Builds keine zusätzlichen BOMs anhängen.

## Geänderte und neu erstellte Dateien

* `Builder/PWA-Builder.pb` – Konfiguration, unbekannte verwaltete Felder, Icon-Generator, verwaltete Ressourcen, Staging/Rollback und sichere verschachtelte Zielpfade.
* `Builder/PWA-Manager.pb` – Manager-Einstieg mit gemeinsamem Builder-Kern.
* Damals `Builder/PWA-Manager-UI.pb` – native Projekt-, Icon-, Ressourcen-, Offline- und Diagnoseoberfläche; im aktuellen Stand in `Builder/PWA-Manager.pb` integriert.
* `Dist/PWA-Builder.exe`, `Dist/PWA-Manager.exe` – kompilierte Windows-x64-Releases 0.4.0.
* `Tests/Phase4-Core.ps1` – Regression für Icon-Varianten, verwaltete Dateien und UTF-8-BOM der HTML-Einstiegsdatei.
* `Examples/Phase4/pwa.config.json` – vollständige Phase-4-Beispielkonfiguration.
* [Manager-Anleitung](../../Documentation/de/guides/manager.html), [Konfiguration](../../Documentation/de/guides/configuration.html), [Kommandozeile](../../Documentation/de/guides/cli.html), [IDE-Integration](../../Documentation/de/guides/ide.html), [Architecture.md](Architecture.md), [README.md](../README.md) und [PROJECT_STATUS.md](../PROJECT_STATUS.md) – Bedienung, Pfadregeln, Einrichtung und Status.

## IDE-Funktionen und Betriebsarten

| Bereich | Ergebnis |
|---|---|
| Externe Tools, Platzhalter und Tool-Menüs | SpiderBasic-Dokumentation aus Phase 2 bleibt die Quelle; lokale Expansion/Ausgabe nicht praktisch bestätigt |
| Exportpfad-/HTML-Platzhalter | Nicht nachgewiesen; Projektkonfiguration enthält den festen relativen oder absoluten Exportpfad |
| Automatischer Aufruf nach Web-App-Export | Nicht eingerichtet und nicht abgenommen |
| CLI-Aufruf | Praktisch getestet |
| Manager starten, Projektdatei öffnen und speichern | Praktisch ausgeführt; unbekanntes verschachteltes JSON-Feld blieb erhalten |
| GUI-gestützter Diagnose-/Buildablauf | Nicht abschließend bestätigt; UI-Automatisierung wurde durch Eingaben am Zielfenster unterbrochen |

Der vorgesehene Ablauf ist daher ein manueller Manager- oder CLI-Aufruf nach dem SpiderBasic-Export. Die vollständige Einrichtungsanleitung und ihre nicht bestätigten IDE-Annahmen stehen in der [IDE-Integration](../../Documentation/de/guides/ide.html); die Manager-Bedienung steht in der [Manager-Anleitung](../../Documentation/de/guides/manager.html).

## Testergebnisse

| Prüfung | Ergebnis |
|---|---|
| PureBasic 6.41 x64 Syntaxprüfung von Builder und Manager | Bestanden |
| Windows-x64-Kompilierung beider Releases | Bestanden; Builder als Konsolenprogramm, Manager als GUI |
| Builder `--help` und `--version` | Bestanden |
| Phase-1-Smoke-Regression mit Unicode-/Leerzeichenpfaden, Fehlercodes, Wiederholung, Hashänderung und Rollback | Bestanden |
| Phase-3-Ressourcenerkennung mit zwei SpiderBasic-Probeexporten und getrennten Konfigurationen | Bestanden |
| Phase-4-Core-Test: sechs generierte PNG-Größen/Varianten und UTF-8-BOM der HTML-Einstiegsdatei | Bestanden; tatsächliche Bildabmessungen geprüft; wiederholter Build bleibt idempotent |
| Verwaltete Datei außerhalb des Exports, nicht vorhandener verschachtelter Zielordner und Offline-Precache | Bestanden |
| Projektbezogene Konfiguration im Manager öffnen/speichern | Bestanden; unbekannte verschachtelte Felder blieben erhalten |
| Browser-Offline-Test | Bestanden auf localhost mit einer kopierten Bridge-Probe: Worker aktiv/kontrollierend; HTML, SpiderBasic-Runtime und verwaltete Ressource wurden bei deaktiviertem Browsernetzwerk ausgeliefert |
| Vollständiger Ressourcen-/Icon-/Buildablauf ausschließlich über die Manager-GUI | Offen |
| Tatsächlicher Aufruf aus SpiderBasic 4.00 | Offen; nicht als bestanden gewertet |
| Automatischer Post-Export-Aufruf | Offen; nicht implementiert |

Der Browser-Test verwendete die generierte `SpiderBasic Export Grüße\index.html` im isolierten Phase-4-Testordner. Die Ressourcenerkennung wurde für diesen Test auf das `spiderbasic`-Verzeichnis gesetzt. Damit ist nur die geprüfte Probe abgedeckt, keine allgemeine Offline-Vollständigkeit.

## Bekannte Einschränkungen und offene Fehler

* Ein vollständiger manueller Test sämtlicher GUI-Reiter, insbesondere Icon-Auswahl, Ressourcenverwaltung und GUI-Build, steht aus.
* IDE-Platzhalter, Rückgabecodeverarbeitung, Anzeige der Tool-Ausgabe und ein Post-Export-Ereignis wurden nicht praktisch verifiziert.
* Dynamische URLs und bedingte SpiderBasic-Abhängigkeiten bleiben manuell zu prüfen; `spiderbasic` kann den Cache vergrößern.
* Kein allgemeines Crash-Recovery bei Prozessabbruch/Stromausfall und kein handlebasierter Schutz gegen konkurrierende Dateisystemänderungen.
* Es wurden nach den abschließenden CLI-/Core-Prüfungen keine offenen Fehler im geprüften Buildpfad festgestellt. Nicht geprüfte GUI-/IDE-Pfade sind offene Abnahmen, kein PASS.

## Empfehlungen für Phase 5

1. Mit dem Nutzer eine vollständige manuelle Abnahme der GUI durch Projektanlage, Konfigurationswechsel, Icons, Ressourcen, Diagnose, Dry-Run und Build durchführen.
2. Den Manager aus der tatsächlich installierten SpiderBasic-IDE mit Erfolg und absichtlich ungültiger Konfiguration aufrufen; erst danach eine IDE-Integration als bestanden bewerten.
3. Die Bedienbarkeit bei üblichen DPI-/Fenstergrößen prüfen und bei Bedarf Layout-Anpassungen vornehmen.
4. Anwendungsbezogene dynamische Ressourcen und Browser-Offline-Verhalten weiter validieren.

Phase 5 wurde nicht begonnen.
