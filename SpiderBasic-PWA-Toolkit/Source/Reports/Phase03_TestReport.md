# Phase 3 – Testbericht

Stand: 30.11.2026. **Bewertung: PASS für den in Phase 3 festgelegten Umfang.** Ressourcenerkennung, begrenztes Runtime-Caching, Updateverhalten und Offline-Ausführung wurden mit zwei realen SpiderBasic-4.00-Probe-Apps geprüft. Das ist kein Nachweis für beliebige dynamische Anwendungen oder andere Browser. Der Phase-2-Aufruf aus der installierten SpiderBasic-IDE bleibt PARTIAL/offen. Phase 4 wurde nicht begonnen.

## Implementierte Funktionen

* Statische Referenzerkennung für HTML, CSS und JavaScript, explizite Ressourcen und optionale rekursive Verzeichnisse.
* Ausschlüsse, Reparse-Point-Schutz, Ressourcen-/Tiefenlimits und Diagnosebericht mit Pfaden, Quellen, Größen, fehlenden HTML-Ressourcen, externen Hosts und Warnungen.
* CLI-Modi `--diagnose`, `--report`, `--dry-run`, `--validate`, `--build` und `--version`.
* Cache-Versionierung nach relevanten lokalen Ressourcen; ausgeschlossene Dateien beeinflussen den Hash nicht.
* Scope-isolierte Worker-Caches, Abbruch unvollständiger Installationen, optionaler Navigations-Fallback und kontrollierter Runtime-Cache.
* Runtime-Cache standardmäßig aus; bei Aktivierung sind eine explizite Allowlist und öffentliche, same-origin Antworten mit `credentials: "omit"`, gültigem `Content-Length`, ohne `Vary` und innerhalb der Entry-/Byte-Limits erforderlich.
* Rückwärtskompatible Konfiguration; vollständige Phase-3-Beispielkonfiguration unter [Examples/Phase3/pwa.config.json](../Tests/Fixtures/Examples/Phase3/pwa.config.json).

## Geänderte und erstellte Dateien

* [Builder/PWA-Builder.pb](../../Builder/PWA-Builder.pb) – CLI, Diagnose, Konfiguration, Ressourcenerkennung, Hash- und Ausgabebehandlung.
* [Templates/phase1-worker.js](../Templates/phase1-worker.js) – Update-, Scope-, Navigations- und Runtime-Cache-Regeln.
* `Dist/PWA-Builder.exe` – damalige kompilierte Windows-x64-Version 0.3.0.
* `Tests/Phase3-ResourceDiscovery.ps1` im Quellpaket – Regression mit zwei getrennten Exporten und Konfigurationen.
* [Konfiguration](../../Documentation/de/guides/configuration.html), [Kommandozeile](../../Documentation/de/guides/cli.html), [Architecture.md](Architecture.md), [README.md](../README.md) und [PROJECT_STATUS.md](../PROJECT_STATUS.md) – Phase-3-Dokumentation und Status.
* [Phase02_TestReport.md](Phase02_TestReport.md) – falsches Berichtsdatum auf 30.11.2026 korrigiert.

## Testaufbau

Die Browserprüfung verwendete zwei echte SpiderBasic-4.00-Exporte: BridgeProbe mit den Brückenausgaben `42` und `Grüße ✓` sowie SQLiteProbe, die `spiderbasic/sql.min.js` lädt. Die Proben liefen unter derselben lokalen Origin, aber in getrennten Unicode-/Leerzeichen- und Projektpfaden sowie getrennten Worker-Scopes und Konfigurationen.

Der Phase-3-Regressionstest kopierte die unveränderten Exporte in einen neuen Arbeitsordner, ergänzte dort Test-Icons und eine lokale Bridge-Testdatei und baute die PWA-Kopien. Das Original wurde nicht geändert. Die Browserseiten, die konkret geladen wurden, waren `Exports\Bridge App Grüße\index.html` und `Exports\SQLite App\index.html` im vom Test erzeugten Arbeitsordner.

Bei SQLite erzeugte ein direkter SpiderBasic-Exportversuch in den Unicode-Ausgabepfad keine `index.html`. Für den Browserlauf wurden die von SpiderBasic erzeugten Dateien daher zunächst unter einem ASCII-Pfad erstellt und anschließend in den Unicode-Testexport kopiert. Der Builder- und Browserlauf mit Unicode-/Leerzeichenpfaden gelang; die Ursache der SpiderBasic-Ausgabeabweichung wurde nicht weiter untersucht.

## Testergebnisse

| Prüfung | Ergebnis |
|---|---|
| PureBasic 6.41 x64 Compile, Version `0.3.0` | Bestanden |
| Phase-1-Smoke-Regression gegen finale EXE | Bestanden |
| Phase-3-Ressourcenerkennung/CLI gegen finale EXE, zwei getrennte Projekte | Bestanden |
| JSON-Manifest und Diagnosebericht | Bestanden; JSON wurde eingelesen und ausgewertet |
| Unicode-/Leerzeichenpfade und getrennte Konfigurationen | Bestanden |
| Fehlende direkte HTML-Ressource | Exit-Code 3, Diagnoseeintrag korrekt, HTML unverändert |
| Ungültige Runtime-Cache-Grenze | Exit-Code 3 |
| `--dry-run` | Keine PWA-Ausgaben erstellt und HTML-Hash unverändert |
| Wiederholte Erstellung / Hash bei Ressourcenänderung | Bestanden; ausgeschlossenes Asset ändert Cache-Version nicht, relevantes Asset schon |
| Online BridgeProbe | `index.html` zeigte `[42,"Grüße ✓"]`; Bridge-Ereignisse `17,18` |
| Online SQLiteProbe | `index.html` zeigte `42`; `spiderbasic/sql.min.js` wurde geladen |
| Fehlgeschlagenes Worker-Update | Absichtlich fehlende Precache-Datei ließ alten Worker/Cache intakt; unvollständiger neuer Cache blieb nicht erhalten |
| Erfolgreiches Update und Scope-Isolation | Neuer Bridge-Worker aktiv; alter Bridge-Cache bereinigt; SQLite-Cache blieb erhalten |
| Offline-Start beider Apps | Lokaler App-Server beendet; beide `index.html`-Seiten neu geladen und aus dem Service-Worker-Cache ausgeführt |
| Navigation-Fallback | Bridge-Navigation zu `/offline-route` erhielt die gecachte Einstiegsdatei |
| Runtime-Cache im Browser | Eine öffentliche Allowlist-Antwort blieb offline verfügbar; bei `maxEntries=1` blieb genau ein Eintrag |
| Runtime-Grenzen | 65.537-Byte-Antwort bei 65.536-Byte-Limit, Standard-Credentials, ausgeschlossene Ressource und nicht freigegebene Ressource wurden nicht offline verfügbar |
| JavaScript-Syntax des erzeugten Workers | `node --check` für beide Worker bestanden |
| Tatsächlicher Aufruf aus SpiderBasic-IDE | Nicht durchgeführt; bleibt Phase-2-Einschränkung |

Der Offline-Browsernachweis beruhte darauf, dass der lokale Origin-Server beendet war; die Browseranforderungen schlugen mit `ERR_CONNECTION_REFUSED` fehl, während die gecachten Dateien weiterliefen. Die Prüfung deckt damit die verwendeten lokalen Apps ab, behauptet aber keine allgemeine Offline-Fähigkeit externer oder dynamischer Ressourcen.

## Bekannte Einschränkungen und offene Prüfungen

* Statische Analyse kann dynamisch gebildete JavaScript-URLs und bedingte SpiderBasic-/Dojo-/SQLite-Abhängigkeiten nicht vollständig nachweisen. Laufzeitpfade müssen für jede App gezielt getestet werden.
* `directories: ["spiderbasic"]` kann die ganze Runtime-Bibliothek precachen und damit die Cachegröße deutlich erhöhen; die benötigte Untermenge muss app-spezifisch optimiert werden.
* CSS-/JavaScript-Referenzen, die nicht als Pflichtressource ausgewertet werden können, erscheinen als Warnung. Direkte fehlende HTML-Verweise blockieren dagegen.
* Runtime-Caching speichert absichtlich keine privaten/unklaren Antworten und setzt passende HTTP-Header voraus.
* Keine Browsermatrix, andere Betriebssysteme, allgemeine Last-/Stressprüfungen oder IDE-Aufrufprüfung in dieser Phase.
* Keine allgemeine Crash-Recovery bei Prozessabbruch/Stromausfall und kein handlebasierter Schutz gegen konkurrierende Dateisystemänderungen.

## Empfehlungen für Phase 4

1. Vor einem Auftrag eine repräsentative SpiderBasic-App mit besonders dynamischen Ressourcen auswählen und die Erkennung daran ausrichten.
2. Eine reale IDE-Einrichtung bzw. den IDE-Aufruf erneut prüfen, falls SpiderBasic oder der verfügbare Tool-Mechanismus sich geändert hat.
3. Diagnosequalität für häufige Laufzeitmuster verbessern, ohne dynamische Vollständigkeit zu versprechen.
4. Cachegröße, Installations-/Update-UX und weitere Browser nur mit klarer App-Auswahl und eigenständigen Abnahmekriterien erweitern.

Phase 4 wurde nicht begonnen.
