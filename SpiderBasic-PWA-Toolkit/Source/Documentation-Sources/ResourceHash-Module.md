# PureBasic-Modul ResourceHash

Lizenz: [SBML 1.0](../LICENSE); [deutsche Übersetzung](../LICENSE-DE.md) informativ, [Drittanbieterhinweise](../THIRD-PARTY-NOTICES.md).

`ResourceHash` bestimmt Ressourcenliste und SHA-256-Version des Precaches. Es gehört zu `Builder/PWA-Core.pbi`, benötigt PureBasic 6.41 x64 unter Windows und arbeitet auf dem validierten Zustand von `Configuration` und gegebenenfalls dem vorbereiteten `Assets`-Plan.

## FileListJSON

`ResourceHash::FileListJSON()` liefert ein JSON-Array als String mit relativen URLs für Einstieg, Manifest, Registrierung und nicht ausgeschlossene Ressourcen. Keine Parameter. Die Liste allein beweist weder Lesbarkeit noch Offline-Fähigkeit.

## Calculate

`ResourceHash::Calculate(HTML.s, Manifest.s, Bootstrap.s, WorkerTemplate.s)` berechnet einen kleingeschriebenen SHA-256-String aus den angegebenen Texten, Ressourceninhalten, Listen und Cache-Einstellungen. Alle vier Parameter sind Inhalte, keine Dateinamen. Geplante Assets werden aus ihrer vorbereiteten Quelle gehasht. Rückgabe ist der Hash oder `""`, wenn eine Ressource nicht gehasht werden kann; Details über `Diagnostics`. Die Funktion schreibt keine Dateien.

Keine öffentlichen Konstanten oder Ereignisse. Die vollständige Reihenfolge zeigt `CLI::Run()` im [Core](../../Builder/PWA-Core.pbi); siehe [ServiceWorker](ServiceWorker-Module.md), [Builder](../../Documentation/de/guides/cli.html) und [ModuleProbe.pb](../../Demo/ModuleProbe.pb).
