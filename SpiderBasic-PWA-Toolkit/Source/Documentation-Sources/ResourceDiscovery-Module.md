# PureBasic-Modul ResourceDiscovery

Lizenz: [SBML 1.0](../LICENSE); [deutsche Übersetzung](../LICENSE-DE.md) informativ, [Drittanbieterhinweise](../THIRD-PARTY-NOTICES.md).

`ResourceDiscovery` sammelt lokale Ressourcen und Diagnosehinweise für einen geladenen `Configuration`-Zustand. Es ist Teil von `Builder/PWA-Core.pbi` und benötigt PureBasic 6.41 x64 unter Windows. Statische Analyse führt kein JavaScript aus und kann dynamische Abhängigkeiten nicht vollständig erkennen.

## Collect

`ResourceDiscovery::Collect(HTML.s)` untersucht je nach Konfiguration die HTML-Zeichenfolge `HTML`, Ressourcen und konfigurierte Verzeichnisse. Diagnose- und Fehlendenlisten werden zu Beginn geleert; die Ressourcenliste kann ergänzt werden. Rückgabe `#True` bei abgeschlossenem Sammeln oder deaktivierter Erkennung, sonst `#False` mit Diagnose. Auch `#True` bedeutet nicht, dass alle Ressourcen vorhanden sind: anschließend `HasMissing()` prüfen.

## HasMissing

`ResourceDiscovery::HasMissing()` prüft, ob eine als fehlend gemeldete Ressource nicht durch den Asset-Plan abgedeckt ist. Keine Parameter. Rückgabe `#True`, wenn mindestens eine solche Ressource fehlt, sonst `#False`.

## ReportJSON

`ResourceDiscovery::ReportJSON()` gibt den aktuellen Bericht als formatierten JSON-String mit abschließendem Zeilenumbruch zurück. Er enthält unter anderem Ressourcen, Größen, Herkunft, fehlende Pfade, externe Hosts und Warnungen. Keine Parameter; der Aufruf selbst führt keine neue Suche aus.

Keine öffentlichen Konstanten oder Ereignisse. Für einen echten Ablauf siehe `CLI::Run()` im [Core](../../Builder/PWA-Core.pbi), für die nutzbare Diagnose [Builder](../../Documentation/de/guides/cli.html) und [Konfiguration](../../Documentation/de/guides/configuration.html). Die [ModuleProbe.pb](../../Demo/ModuleProbe.pb) ist ein kompilierbares Core-Beispiel.
