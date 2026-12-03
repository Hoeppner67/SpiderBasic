# PureBasic-Modul ServiceWorker

Lizenz: [SBML 1.0](../LICENSE); [deutsche Übersetzung](../LICENSE-DE.md) informativ, [Drittanbieterhinweise](../THIRD-PARTY-NOTICES.md).

`ServiceWorker` rendert die in `Builder/PWA-Core.pbi` eingebetteten JavaScript-Vorlagen. Zum Kompilieren oder Ausführen werden keine externen Vorlagendateien benötigt. Runtime- und Versionswerte stammen aus dem geladenen `Configuration`-Zustand.

## Bootstrap

`ServiceWorker::Bootstrap()` ersetzt in der Registrierungsvorlage den Platzhalter für die Anwendungsversion und liefert das JavaScript als String. Keine Parameter; es wird keine Datei geschrieben und kein Browser gestartet.

## Template

`ServiceWorker::Template()` liefert die eingebettete Service-Worker-Vorlage als UTF-8-String mit ihren ursprünglichen Platzhaltern. Keine Parameter.

## Worker

`ServiceWorker::Worker(Version.s, Files.s)` ersetzt die Vorlagenplatzhalter und liefert den Worker als String. `Version` ist der vom Builder berechnete Cache-Hash; `Files` muss eine gültige JSON-Array-Darstellung der Precache-Dateien sein, üblicherweise `ResourceHash::FileListJSON()`. Die Eingaben werden nicht allgemein als beliebiger JavaScript-Text validiert; nur vertrauenswürdige Builder-Ergebnisse verwenden. Ausschlüsse, Runtime-Cache-Grenzen, Allowlist und Navigationsfallback stammen aus `Configuration`.

Das Modul definiert keine öffentlichen Konstanten oder Ereignisse und führt keine asynchronen Browseraktionen selbst aus. Siehe [ResourceHash](ResourceHash-Module.md), [Konfiguration](../../Documentation/de/guides/configuration.html), [Builder](../../Documentation/de/guides/cli.html) und die kompilierbare [ModuleProbe.pb](../../Demo/ModuleProbe.pb).
