# PureBasic-Modul PWA_Manager

Lizenz: [SBML 1.0](../LICENSE); [deutsche Übersetzung](../LICENSE-DE.md) informativ, [Drittanbieterhinweise](../THIRD-PARTY-NOTICES.md).

`PWA_Manager` implementiert die grafische Oberfläche des PWA-Managers in `Builder/PWA-Manager.pb`. Die Hauptdatei bindet den gemeinsamen Core ein. Die mitgelieferten ausführbaren Programme sind für Windows x64 erstellt; native Builds für andere Betriebssysteme sind nicht verifiziert. Für Builder-Aktionen muss das passende Builder-Programm im selben Verzeichnis liegen.

## Run

`PWA_Manager::Run()` öffnet die Oberfläche und verarbeitet ihre Ereignisschleife bis zum Schließen. Keine Parameter. Die Prozedur gibt nach dem Ende `0` zurück; einzelne Bedienungsfehler werden in der Oberfläche beziehungsweise Diagnose angezeigt und nicht als einzelner `Run()`-Rückgabewert gesammelt.

Es gibt keine öffentlichen Modulkonstanten oder Modulereignisse. Das vollständige kompilierbare Beispiel ist [PWA-Manager.pb](../../Builder/PWA-Manager.pb); siehe [Bedienung](../../Documentation/de/guides/manager.html) und [Kompilierung](../../Documentation/de/guides/compilation.html).
