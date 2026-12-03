# PureBasic-Modul CLI

Lizenz: [SBML 1.0](../LICENSE); [deutsche Übersetzung](../LICENSE-DE.md) informativ, [Drittanbieterhinweise](../THIRD-PARTY-NOTICES.md).

`CLI` verarbeitet die Kommandozeile und koordiniert Konfiguration, Ressourcen, Sicherung und PWA-Erstellung. Es gehört zu `Builder/PWA-Core.pbi`; die unterstützte Umgebung ist PureBasic 6.41 x64 unter Windows. Der Builder öffnet zunächst eine Konsole und ruft anschließend den Modul-Einstieg auf.

## Run

`CLI::Run()` liest die Prozessargumente, führt Hilfe, Version, Diagnose, Validierung oder Build aus und liefert den Prozess-Exit-Code. Keine Parameter. Rückgaben `0`, `2`, `3` und `4` sind in der [CLI-Anleitung](../../Documentation/de/guides/cli.html) erläutert. Die Ausgabe erfolgt über die Konsole beziehungsweise Diagnosen; die Funktion ist synchron.

Das Modul definiert keine öffentlichen Konstanten oder Ereignisse. Das direkt kompilierbare vollständige Beispiel ist [PWA-Builder.pb](../../Builder/PWA-Builder.pb); weitere Core-Aufrufe zeigt [ModuleProbe.pb](../../Demo/ModuleProbe.pb). Siehe [Buildanleitung](../../Documentation/de/guides/compilation.html).
