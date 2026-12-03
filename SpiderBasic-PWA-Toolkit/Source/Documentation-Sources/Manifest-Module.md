# PureBasic-Modul Manifest

Lizenz: [SBML 1.0](../LICENSE); [deutsche Übersetzung](../LICENSE-DE.md) informativ, [Drittanbieterhinweise](../THIRD-PARTY-NOTICES.md).

`Manifest` erzeugt aus dem geladenen `Configuration`-Zustand ein Web-App-Manifest. Es liegt in `Builder/PWA-Core.pbi` und benötigt PureBasic 6.41 x64 unter Windows. Die Konfiguration und Icons müssen vor dem Aufruf validiert werden.

## Create

`Manifest::Create()` erzeugt einen formatierten JSON-String einschließlich abschließendem Zeilenumbruch. Keine Parameter. Der String enthält unter anderem Namen, Scope, Start-URL, Farben und die konfigurierten PNG-Icons; `maskable512` wird nur bei gesetztem Pfad ergänzt. Die Prozedur schreibt keine Datei und registriert keinen Service Worker.

Keine öffentlichen Konstanten oder Ereignisse. Die Erstellung und Veröffentlichung zeigt `CLI::Run()` im [Core](../../Builder/PWA-Core.pbi). Die [ModuleProbe.pb](../../Demo/ModuleProbe.pb) ist ein kompilierbares Core-Beispiel; siehe auch [Konfiguration](../../Documentation/de/guides/configuration.html).
