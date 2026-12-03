# PureBasic-Modul BuildLock

Lizenz: [SBML 1.0](../LICENSE); [deutsche Übersetzung](../LICENSE-DE.md) informativ, [Drittanbieterhinweise](../THIRD-PARTY-NOTICES.md).

`BuildLock` serialisiert Builds desselben Exportpfads mit einer Windows-Dateisperre beziehungsweise einer POSIX-Dateisperre im temporären Verzeichnis. Es liegt in `Builder/PWA-Core.pbi` und benötigt den gültigen, zuvor gesetzten `Configuration::Root`. POSIX-Builds wurden nicht unabhängig verifiziert. Die Sperre verhindert keine fremden Dateisystemänderungen, die sie nicht beachten.

## Acquire

`BuildLock::Acquire()` versucht, die zum Exportpfad gehörige Sperre exklusiv zu öffnen. Keine Parameter. Rückgabe `#True` bei Erfolg oder bereits durch dieses Modul gehaltenem Handle, sonst `#False` und Diagnose. Der Name der Sperrdatei enthält einen SHA-256-Hash des kleingeschriebenen Root-Pfads.

## Release

`BuildLock::Release()` schließt ein gehaltenes Handle und setzt den Modulzustand zurück. Keine Parameter. Rückgabe derzeit `#True`; der Rückgabewert prüft nicht separat das Ergebnis von `CloseHandle`. Auch nach Fehlern sollte der aufrufende Ablauf die Freigabe sicherstellen.

Keine öffentlichen Konstanten oder Ereignisse. Ein vollständiger Aufrufablauf steht in `CLI::Run()` im [Core](../../Builder/PWA-Core.pbi); [ModuleProbe.pb](../../Demo/ModuleProbe.pb) ist ein kompilierbares Core-Beispiel.
