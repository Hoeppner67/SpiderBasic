# Phase 2: Ergebnis und Testbericht

Stand: 30.11.2026. **Bewertung: PARTIAL.** Projektbezogene Konfiguration und CLI-Overrides sind implementiert und mit zwei getrennten Exportkopien getestet. Ein echter Start aus der installierten SpiderBasic-IDE sowie ein erneuter IDE-Export mit anschließendem Builder-Aufruf wurden nicht nachgewiesen. Automatischer IDE-Betrieb und Browser-Offline-Regression sind daher nicht abgenommen.

## Implementierte Funktionen

* `app.description` und `app.backgroundColor` ergänzen das Manifest; beide Felder sind optional und bestehende Phase-1-Konfigurationen funktionieren weiter.
* Optionales Root-Feld `exclude` nimmt relative Pfade an, schließt diese aus der Cache-Allowlist und Hashberechnung aus und lässt den Service Worker normale Netzwerkverarbeitung verwenden. Bei einem Pfad in beiden Listen hat `exclude` Vorrang.
* `--output <export-dir>` und `--html <dateiname>` überschreiben die gespeicherten Werte nur für den aktuellen `--build`-/`--validate`-Aufruf. Die Konfigurationsdatei wird nicht verändert. Relative konfigurierte Exportpfade werden gegen das Verzeichnis der JSON-Datei aufgelöst.
* Jede Projektkonfiguration kann unabhängig vom Exportverzeichnis gespeichert werden. Es gibt keine automatische Suche nach alten oder mehrdeutigen Exporten.
* Das bereits vorhandene Sicherungs-/Rollback-Verfahren und die bisherigen Exit-Codes bleiben erhalten.
* [IDE-Einrichtung](../../Documentation/de/guides/ide.html) dokumentiert getrennt, was offizielle Online-Dokumentation beschreibt und was in der installierten IDE noch nicht praktisch verifiziert werden konnte.

## Geänderte Dateien

* [Builder/PWA-Builder.pb](../../Builder/PWA-Builder.pb), [Templates/phase1-worker.js](../Templates/phase1-worker.js), damalige `Dist/PWA-Builder.exe`
* `Tests/Phase1-Smoke.ps1` im Quellpaket, [Examples/Phase1/pwa.config.json](../Tests/Fixtures/Examples/Phase1/pwa.config.json)
* [Konfiguration](../../Documentation/de/guides/configuration.html), [Kommandozeile](../../Documentation/de/guides/cli.html), [IDE-Einrichtung](../../Documentation/de/guides/ide.html), [README.md](../README.md), [Architecture.md](Architecture.md), [PROJECT_STATUS.md](../PROJECT_STATUS.md), dieser Bericht

## IDE-Befunde

Offizielle Dokumentation beschreibt externe Tools mit Name, Command-line, Arguments, Working Directory, Menü-/Shortcut-Triggern und weiteren Compile-/Datei-Triggern. Sie listet `%PATH`, `%FILE`, `%PROJECT`, `%HOME` und `%EXECUTABLE`; letzteren beschreibt sie im Kontext erzeugter Executables, nicht als Web-App-Exportpfad. Die Create-App-Seite dokumentiert für „Web app“ ein Kommandozeilen-Nachbearbeitungsprogramm mit Argumenten nach erfolgreicher Erstellung. Es gibt dort keinen belegten Platzhalter für Exportverzeichnis oder HTML-Dateiname.

Die installierte SpiderBasic-4.00-IDE wurde beobachtet, aber die Tool-Menüs konnten mit der verfügbaren Automatisierung nicht zuverlässig geöffnet werden. Kein Builder-Aufruf erfolgte aus der IDE. Keine Tool-Einstellung, kein Exportdialog und keine globale SpiderBasic-Einstellung wurde verändert. Das tatsächliche Verhalten von Parameterübergabe/Quoting, Arbeitsverzeichnis, Synchronität, Prozessausgabe und Exit-Code ist offen.

## Prüfungen

| Prüfung | Ergebnis |
|---|---|
| PureBasic 6.41 x64 Build von `PWA-Builder.pb` und aktualisierte EXE | Bestanden |
| Phase-1-Smoke-Tests mit real exportierter SpiderBasic-Bridge-Probe | Bestanden; JSON, Icons, Wiederholung, Ressourcenhash, Rollback und Fehlercodes |
| Zwei getrennte Exportkopien mit unterschiedlichen Konfigurationen | Bestanden; getrennte Manifestwerte und Worker |
| Vorrang `--output`/`--html` gegenüber absichtlich veralteten Konfigurationswerten | Bestanden |
| `description`, eigenes `backgroundColor` und `exclude` | Bestanden in generierten Dateien; falscher `exclude`-Typ wird abgelehnt, überschneidende Pfade werden nicht gecacht oder gehasht |
| Unicode-/Leerzeichenpfade | Bestanden; Smoke-Test mit temporärem Export- und Konfigurationspfad `SpiderBasic Prüfung Phase 2 …` sowie Unicode-App-Namen |
| IDE-Menüaufruf / echter Create-App-Postprocessor | Offen; nicht als bestanden gewertet |
| Wiederholter SpiderBasic-IDE-Export mit anschließendem Build | Offen |
| Browser online/offline nach Phase-2-Build | Online-Funktion bestanden (`42`, `Grüße ✓`, Ereignisse `17,18`); Offline-Neustart nach dem ersten Build fehlgeschlagen, weil weitere dynamische SpiderBasic-Ressourcen fehlten. Nach Aufnahme einiger beobachteter Dateien traten weitere fehlende Bibliotheken auf; kein vollständiger Offline-Start nachgewiesen. |
| Offline-Start anderer Apps, SQLite/WASM, weitere Browser | Offen |

Die Regression wurde über `Tests/Phase1-Smoke.ps1` gegen den vorhandenen SpiderBasic-4.00-Export `phase00-bridge` ausgeführt. Die Testdatei bleibt unverändert; Testkopien und generierte Dateien lagen in einem temporären Verzeichnis.

## Unterstützte Betriebsarten und Einrichtung

* **CLI/manuell nach Export:** unterstützt; `--build <Projektkonfiguration>` und optionale Overrides sind implementiert.
* **IDE-Menü:** dokumentationsbasierte Einrichtungsanleitung vorhanden, aber tatsächlicher Aufruf nicht getestet und damit nicht abgenommen.
* **Automatisch nach Web-App-Export:** nicht eingerichtet/unterstützt, bis Exportziel, Argumentübergabe, Ausführung nach Erfolg, Fehlerfall und Rückgabeverhalten der installierten IDE praktisch geprüft sind.

## Bekannte Einschränkungen und offene Fehler

* Die vollständige Offline-Ressourcenmenge bleibt manuell zu ermitteln. `exclude` ist nur eine explizite Skip-Liste, kein Ressourcenfinder.
* Eine Konfiguration benötigt weiterhin ein eindeutiges vorhandenes Exportverzeichnis und Icons. Automatische Suche/Erkennung von Exporten ist absichtlich nicht implementiert.
* CLI-Ausgabe und Exit-Codes sind definiert, aber deren Weitergabe oder Darstellung in der SpiderBasic-IDE ist nicht nachgewiesen.
* Phase-1-Einschränkungen bleiben bestehen: kein Crash-Recovery und kein handlebasierter Schutz gegen gleichzeitige Dateisystemänderungen; keine vollständige Installierbarkeits-, Update- oder Mehrfensterabnahme.
* Es wurden keine offenen reproduzierbaren Fehler im getesteten CLI-Pfad festgestellt. Die nicht ausgeführten IDE- und Browserprüfungen sind offene Abnahmen, nicht als fehlerfrei zu werten.

## Empfehlung für Phase 3

Vor einer weitergehenden Funktionserweiterung die IDE-Abnahmen für zwei echte SpiderBasic-Projekte durchführen: manueller Tool-Aufruf, erfolgreicher/fehlerhafter Create-App-Nachbearbeiter, konkrete Exportpfadübergabe, Wiederholung nach Export, sichtbare Meldungen und tatsächlicher Prozesscode. Danach den Browser-Offline-Test für genau die neu erstellte Web-App wiederholen. Phase 3 wurde nicht begonnen.
