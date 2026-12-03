# Phase 1: Ergebnis und Testbericht

Stand: 30.11.2026. **Bewertung: PARTIAL.** Der grundlegende CLI-Build und ein begrenzter Offline-Browsertest funktionieren. Dynamische Ressourcen müssen manuell vollständig erfasst werden; Updates, Installation, Crash-Recovery und Schutz gegen gleichzeitige feindliche Dateisystemänderungen sind nicht umfassend geprüft.

## Lieferumfang

* [Builder/PWA-Builder.pb](../../Builder/PWA-Builder.pb): ein PureBasic-Quelltext mit getrennten Modulen für CLI, Konfiguration, Dateisystem, Manifest, Worker, HTML, Ressourcen-Hash und Diagnose.
* `Dist/PWA-Builder.exe`: damalige mit PureBasic 6.41 Windows x64 kompilierte Konsolenanwendung.
* [Registrierungsvorlage](../Templates/phase1-register.js) und [Worker-Vorlage](../Templates/phase1-worker.js), in die EXE eingebettet.
* [Beispielkonfiguration](../Tests/Fixtures/Examples/Phase1/pwa.config.json), [Kommandozeile](../../Documentation/de/guides/cli.html), [Konfiguration](../../Documentation/de/guides/configuration.html) und `Tests/Phase1-Smoke.ps1` im Quellpaket.
* [README](../README.md), [Architektur](Architecture.md) und [Projektstatus](../PROJECT_STATUS.md) aktualisiert; bestehender Python-Prototyp und SpiderBasic-Quellen bleiben unverändert.

## Durchgeführte Prüfungen

| Prüfung | Ergebnis |
|---|---|
| `pbcompiler --check` und `--console --output` mit PureBasic 6.41 x64 | Bestanden; EXE erstellt. |
| `--help`, `--version`, gültige Konfiguration, JSON-Manifest | Bestanden; Manifest mit Umlaut und zwei Icons unabhängig geparst. |
| Fehlende/ungültige Konfiguration, ungültige Option, fehlendes HTML/Icon, falsche Icongröße und falscher Typ | Bestanden; erwartete Codes 2 bzw. 3. |
| Unicode und Leerzeichen in Konfigurations- und Exportpfad | Bestanden mit kopiertem realem SpiderBasic-4.00-Export. |
| Wiederholter Build | HTML und Worker bytegleich; eine HTML-Markierung. |
| Geänderte Programmressource | SHA-256-basierte Cache-Version und Worker geändert. |
| Backup und Rollback | Original-HTML-Backup verglichen. Schreibfehler am letzten Commit-Schritt durch schreibgeschütztes `sw.js` erzwungen; vier vorherige Ausgaben bytegleich wiederhergestellt, Exit 4. |
| Pfadüberschreitung und bestehende Junction | Abgelehnt; Testdatei außerhalb des Ausgabeordners blieb unverändert. Kein Nachweis gegen gleichzeitiges Austauschen von Pfadkomponenten. |
| Generierte JavaScript-Syntax | `node --check` für Worker und Registrierung erfolgreich. Node wurde nur als Testwerkzeug verwendet. |
| Browser, Unterverzeichnis `/demo/` | VS-Code-integrierter Browser (Electron 43.8.10/Chromium 150): Worker aktiviert, 31 explizite/automatische Cache-Einträge; SpiderBasic-Brücke liefert online `42`, `Grüße ✓` und Ereignisse `17,18`. |
| Simulierter Offline-Neustart | Nach Kontrolle durch den Worker: Browser-Netzwerk offline geschaltet, nicht gecachte Testanfrage scheiterte mit `ERR_INTERNET_DISCONNECTED`, erneutes Laden der konkreten `index.html` lieferte dieselben Brückenergebnisse. Dies gilt nur für die getestete App und Ressourcenliste. |
| Nicht freigegebene URL | Ein 404-Fetch veränderte die Cache-Anzahl nicht. |

Der in Phase 0 erzeugte echte SpiderBasic-Export wurde für Unicodepfadtests kopiert. Ein direkter neuer SpiderBasic-CLI-Export in den Unicodezielpfad lieferte in diesem Versuch zwar Exit 0 und kopierte Bibliotheken, erzeugte dort aber keine HTML-/App-JS-Datei; für den Buildertest wurden die zuvor erzeugten Dateien kopiert. Ursache und allgemeine Reproduzierbarkeit wurden nicht weiter untersucht.

## Wiederholung der automatisierten Tests

Die Tests benötigen PowerShell, .NET-System.Drawing, die kompilierte EXE und einen **bereits exportierten** SpiderBasic-4.00-Test mit `index.html` und `app.js`. Das Skript kopiert diesen Export; es verändert ausschließlich den neu anzulegenden Testordner.

```powershell
& '.\Tests\Phase1-Smoke.ps1' `
  -ExportDirectory 'C:\Tests\SpiderBasicExport' `
  -WorkDirectory 'C:\Tests\PWA Prüfung'
```

Der `WorkDirectory`-Pfad darf noch nicht existieren. Browser- und Offlineprüfung sind nicht Teil dieses Skripts.

## Sicherheits- und Funktionsgrenzen

* Dateipfade werden auf bestehende Reparse-Points geprüft. Diese Prüfung und spätere Dateioperationen sind nicht handlebasiert atomar; gleichzeitiges Austauschen von Verzeichnissen kann ein Rennen erzeugen. Nur vertrauenswürdige lokale Exportordner ohne parallele Änderungen verwenden.
* Vor dem ersten Austausch werden alle bestehenden Zieldateien in einem neuen `.pwa-backup-<PID>-<Zahl>`-Ordner gesichert; vorbereitete Dateien liegen dort ebenfalls. Bei einem gemeldeten Commit-Fehler wird eine Wiederherstellung versucht und deren Fehlschlag gemeldet. Ein Prozess-/Stromausfall kann eine teilweise Veröffentlichung hinterlassen; automatische Crash-Recovery existiert nicht.
* `original-0` ist das ursprüngliche HTML, `original-1` das Manifest, `original-2` das Registrierungsskript und `original-3` der Worker, sofern die jeweilige Datei vorher existierte. Die Sicherung ist **nicht** Teil der Offline-Ressourcen und bleibt zur manuellen Wiederherstellung erhalten. Backups müssen vom Benutzer verwaltet und bei Veröffentlichung vom Webserver ausgeschlossen werden.
* Der Worker cached ausschließlich die festgelegten URLs, lädt sie ohne Credentials und lehnt Redirects ab. Es gibt keine automatische API- oder Laufzeit-Cacheaufnahme. Dateiliste und ihre Vollständigkeit liegen in der Verantwortung des Projekts.
* Alte Cache-Versionen werden nicht automatisch gelöscht. Kein `skipWaiting`, kein automatischer Reload, keine Mehrfensterkoordination oder Benutzeroberfläche zur Updatefreigabe. Browser können wartende Worker nach Schließen alter Clients normal aktivieren.
* Der Hash umfasst gepatchtes HTML, Manifest, Registrierung, Worker-Vorlage, Dateinamen und Inhalte der expliziten Ressourcen. Bei unveränderten Eingaben ist er stabil; durch SpiderBasic erzeugte Zeitwerte im HTML können nach erneutem Export trotz sonst identischer Ressourcen einen neuen Hash erzeugen.
* Installierbarkeit wurde nicht praktisch geprüft. Safari, Firefox, Chrome/Edge als eigenständige Produkte, SQLite-/WASM-Offlinebetrieb, fehlende Schreibrechte für das gesamte Ausgabeverzeichnis, umfassende Sicherheits- und Crash-Tests stehen aus.

## Empfehlungen für Phase 2

IDE-Toolaufruf in einem isolierten Projekt testen: Parameterquotierung, aktuelles Verzeichnis, erfolgreicher und fehlgeschlagener Export, synchrone Ausführung und Behandlung der Builder-Exit-Codes. Einen Weg zur zuverlässigen Erfassung dynamischer Ressourcen, update-/mehrfenstersichere Versionierung, handlebasierten Pfadschutz und wiederanlaufbare Veröffentlichung separat entwerfen und testen. Phase 2 wurde nicht begonnen.
