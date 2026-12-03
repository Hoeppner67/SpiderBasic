# PureBasic-Modul Diagnostics

Lizenz: [SBML 1.0](../LICENSE); [deutsche Übersetzung](../LICENSE-DE.md) informativ, [Drittanbieterhinweise](../THIRD-PARTY-NOTICES.md).

`Diagnostics` stellt den internen Programmen in `Builder/PWA-Core.pbi` Fehler- und Informationsausgaben zur Verfügung. Es ist Bestandteil des Windows-x64-Builds mit PureBasic 6.41; eine separate Initialisierung ist nicht erforderlich.

## Error

`Diagnostics::Error(Message.s)` speichert `Message` in `Diagnostics::LastMessage` und versucht, den mit `Fehler: ` eingeleiteten Text als UTF-8 auf den Standardfehlerkanal zu schreiben. Die Prozedur hat keinen dokumentierten nutzbaren Rückgabewert. Bei fehlgeschlagener Pufferallokation bleibt die Meldung in `LastMessage`, kann aber nicht ausgegeben werden.

## Info

`Diagnostics::Info(Message.s)` gibt `Message` mit `PrintN()` als Informationsmeldung aus. Die Prozedur hat keinen dokumentierten nutzbaren Rückgabewert und verändert `LastMessage` nicht.

Das Modul definiert keine eigenen öffentlichen Ereignisse oder Konstanten. Kompilierbare Anwendungen sind [PWA-Builder.pb](../../Builder/PWA-Builder.pb) und [PWA-Manager.pb](../../Builder/PWA-Manager.pb). Siehe auch [Builder-Fehlercodes](../../Documentation/de/guides/cli.html) und [Kompilierung](../../Documentation/de/guides/compilation.html).
