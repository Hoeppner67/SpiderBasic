# KeyManager.duplicate - Sicherheitsprüfung

Die ursprüngliche allgemeine Duplizierung wurde durch
`duplicateForHistoricalRestore` ersetzt. Die Funktion benötigt:

- einen vorhandenen regulären Quellschlüssel,
- eine interne Job-Identität,
- eine Quell-Operationsgeneration,
- einen neuen internen Zielbezug.

Der erzeugte Kontext ist `historicalScoped`, nicht regulär übertragen,
kann keine Anwendungssnapshot-, Exec- oder Query-Operationen ausführen und
überträgt keinen öffentlichen Roh-DEK. `transfer()` verweigert historische
Kontexte. Release löscht den temporären Schlüsselkontext.
