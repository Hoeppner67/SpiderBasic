# PureBasic-Modul IconGenerator

Lizenz: [SBML 1.0](../LICENSE); [deutsche Übersetzung](../LICENSE-DE.md) informativ, [Drittanbieterhinweise](../THIRD-PARTY-NOTICES.md).

`IconGenerator` erzeugt PNG-Varianten und prüft PNG-Transparenzmerkmale. Es ist in `Builder/PWA-Core.pbi` enthalten und benötigt PureBasic 6.41 x64 unter Windows sowie die mit PureBasic gelieferten PNG- und Grafikfunktionen. `Configuration` stellt die Theme- und Hintergrundfarbe bereit; bei den entsprechenden Hintergrundmodi muss der Konfigurationszustand vorher gesetzt sein.

## Generate

`IconGenerator::Generate(Source.s, Destination.s, Size.i, MarginPercent.i, BackgroundMode.s, BackgroundColor.s, Maskable.i)` lädt das PNG `Source`, skaliert es proportional und speichert ein quadratisches PNG nach `Destination`. `Size` muss zwischen 16 und 512 liegen. Für `Maskable` bestimmt `MarginPercent` den Sicherheitsrand mit einem Minimum von 22 Prozent; bei nicht maskierbaren Icons setzt die Implementierung den Rand auf null.

`BackgroundMode` kann `theme`, `background`, `custom` oder `transparent` sein. `custom` verwendet `BackgroundColor` im Format `#RRGGBB`; die ersten beiden verwenden die entsprechenden `Configuration`-Farben. `transparent` ist bei maskierbaren Icons nicht transparent, sondern verwendet die konfigurierte Hintergrundfarbe. Rückgabe `#True`, wenn das PNG gespeichert wurde und nicht leer ist, sonst `#False`. Der Aufrufer muss Zielpfad und Überschreibungsfreigabe vorher prüfen.

## HasTransparency

`IconGenerator::HasTransparency(Path.s)` untersucht PNG-Header beziehungsweise `tRNS` bis zum ersten `IDAT`-Chunk. Rückgabe `#True`, wenn ein Alphakanal oder Transparenzchunk vorhanden ist, sonst `#False` – auch bei nicht lesbarer, zu kleiner, zu großer oder nicht als PNG erkannter Datei. Die Funktion beweist nicht, dass tatsächlich ein Pixel teilweise transparent ist.

Keine eigenen öffentlichen Konstanten oder Ereignisse. Der vollständige Einsatz erfolgt über [Assets](Assets-Module.md), die Bedienung über den [Manager](../../Documentation/de/guides/manager.html); der [Core](../../Builder/PWA-Core.pbi) und die [ModuleProbe.pb](../../Demo/ModuleProbe.pb) sind kompilierbare Beispiele.
