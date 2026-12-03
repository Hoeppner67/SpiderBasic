# PureBasic-Modul Configuration

Lizenz: [SBML 1.0](../LICENSE); [deutsche Übersetzung](../LICENSE-DE.md) informativ, [Drittanbieterhinweise](../THIRD-PARTY-NOTICES.md).

`Configuration` hält die Projektkonfiguration und Ressourcenlisten des Builders und Managers in gemeinsamem, veränderlichem Modulzustand. `Builder/PWA-Core.pbi` ist das gemeinsame Include; JavaScript-Vorlagen sind darin eingebettet. Für einen Build zuerst `Load()` erfolgreich ausführen. Für einen neuen Manager-Entwurf kann stattdessen `NewProject()` verwendet werden. Die Schnittstelle ist intern und nicht nebenläufig isoliert.

Die öffentlichen Felder enthalten unter anderem Exportpfad `Root`, HTML-Datei `Entry`, App- und Icon-Metadaten, Cache-Einstellungen, Listen für Ressourcen, Ausschlüsse, Verzeichnisse, erlaubte Runtime-Pfade, erzeugte Icons und Diagnose sowie `ConfigData`, `ConfigPath` und `ProjectDirectory`. Die Struktur `ManagedResource` enthält `Source`, `Target`, `Offline`, `Overwrite` und `ExtraJSON`. Diese Zustände gehören zusammen; sie nicht während eines Builds unabhängig verändern. Das Modul definiert keine eigenen öffentlichen Konstanten oder Ereignisse.

## Load

`Configuration::Load(Path.s, OutputOverride.s, HtmlOverride.s)` lädt die JSON-Datei unter `Path`, prüft Felder und lokale Ressourcen und ersetzt den Modulzustand. Die beiden Override-Strings überschreiben bei nicht leerem Wert Exportordner beziehungsweise HTML-Dateiname; ein leerer String verwendet die gespeicherte Angabe. Rückgabe `#True` bei Erfolg, sonst `#False` mit Diagnose. Bei Fehlschlag ist der Zustand nicht als vollständig geladen anzusehen.

## NewProject

`Configuration::NewProject(Path.s)` initialisiert ein neues Projekt im Speicher mit Standardwerten und dem vorgesehenen Konfigurationspfad `Path`. Rückgabe `#True` bei erfolgreicher Initialisierung, sonst `#False`. Es speichert die Datei nicht und stellt insbesondere noch keinen gültigen Export bereit.

## Save

`Configuration::Save(Path.s)` serialisiert den aktuellen Zustand nach `Path` und veröffentlicht ihn über eine temporäre Datei atomar. Neue Projekte erhalten `format = "spiderbasic-pwa-project"` und `formatVersion = 1`; der Standardname des Managers endet auf `.pwa.json`. Bestehende Legacy-Dateien mit `schemaVersion = 1` bleiben gültig, wenn sie die erforderlichen Projektfelder enthalten. Ein vorhandenes Ziel wird nur ersetzt, wenn es als PWA-Projekt erkannt wird; fremde, leere, beschädigte oder mehrdeutige JSON-Dateien werden abgelehnt und byteweise unverändert gelassen. Unbekannte JSON-Felder werden nach Möglichkeit erhalten. Rückgabe `#True` bei Erfolg, sonst `#False`; Fehlermeldungen über `Diagnostics`. Für einen gültigen PWA-Build muss die Konfiguration zusätzlich mit `Load()` geprüft werden.

## IsProjectFile

`Configuration::IsProjectFile(Path.s)` prüft, ob `Path` eine unterstützte neue oder Legacy-PWA-Projektdatei enthält. Rückgabe `#True` bei erkannter Projektdatei, sonst `#False`. Die Dateiendung allein ist kein Vertrauensmerkmal. Die Prüfung ist lesend und verändert die Datei nicht.

## IsHexColor

`Configuration::IsHexColor(Value.s)` prüft, ob `Value` genau einer RGB-Farbe in der Form `#RRGGBB` entspricht. Rückgabe `#True` oder `#False`; die Hex-Ziffern sind unabhängig von der Großschreibung.

## CopyJSONValue

`Configuration::CopyJSONValue(Source.i, Destination.i)` kopiert rekursiv einen vorhandenen PureBasic-JSON-Wert in einen vorhandenen Zielwert. Beide Parameter sind JSON-Value-Handles, keine Dateinamen oder JSON-Dokument-IDs. Rückgabe `#True` bei unterstütztem Wert, sonst `#False`; das Ziel kann bei Fehlschlag bereits teilweise verändert sein.

## AddResource

`Configuration::AddResource(Path.s)` registriert den relativen Exportpfad `Path` mit Ursprung `manual`. Die Datei muss vorhanden und sicher oder als Ausgabe geplant sein. Rückgabe `#True` bei Registrierung oder bereits vorhandenem Eintrag, sonst `#False` und Diagnose.

## AddResourceFrom

`Configuration::AddResourceFrom(Path.s, Source.s, MissingAllowed.i)` registriert `Path` mit dem Herkunftstext `Source`. Bei `MissingAllowed = #True` wird eine fehlende Datei in `MissingResources()` vermerkt; dies bedeutet nicht, dass die App offline vollständig ist. Statische beziehungsweise Verzeichnisfunde berücksichtigen Ausschlüsse. Rückgabe `#True` bei erfolgreicher Behandlung, sonst `#False` und Diagnose.

## AddExcluded

`Configuration::AddExcluded(Path.s)` registriert einen relativen Ausschluss; ein abschließender Schrägstrich kennzeichnet ein Verzeichnis. Rückgabe `#True` bei erfolgreicher Registrierung oder vorhandenem Eintrag, sonst `#False`.

## IsGeneratedIcon

`Configuration::IsGeneratedIcon(Key.s)` prüft den Variantenschlüssel `Key` gegen `GeneratedIcons()`, unabhängig von der Großschreibung. Rückgabe `#True` oder `#False`; der Aufruf erzeugt kein Icon.

## FindManaged

`Configuration::FindManaged(Path.s)` sucht den Zielpfad `Path` unabhängig von der Großschreibung in `Managed()`. Rückgabe ist der Listenindex oder `-1`, wenn kein Eintrag gefunden wurde. Der Listenzeiger kann verändert werden.

## ManagedSource

`Configuration::ManagedSource(Path.s)` liefert den Quellpfad zum verwalteten Ziel `Path` oder `""`, wenn kein passender Quellpfad gespeichert ist. Ein leerer Wert kann auch eine bereits im Export vorhandene Ressource kennzeichnen.

## ManagedSize

`Configuration::ManagedSize(Path.s)` liefert die `FileSize()`-Größe der zu `Path` gehörenden Quelldatei oder, ohne Quelle, der Exportdatei. Negative `FileSize()`-Ergebnisse sind keine gültige Byteanzahl.

## IsExcluded

`Configuration::IsExcluded(Path.s)` prüft den relativen Pfad gegen Datei- und Verzeichnisausschlüsse sowie verwaltete Ressourcen mit `Offline = #False`. Rückgabe `#True` oder `#False`.

## ExcludedJSON

`Configuration::ExcludedJSON()` liefert ein JSON-Array ausgeschlossener relativer URLs einschließlich nicht offline verwalteter Ressourcen. Keine Parameter; Rückgabe ist ein String, kein JSON-Handle.

## RuntimeAllowlistJSON

`Configuration::RuntimeAllowlistJSON()` liefert die aktuelle Runtime-Allowlist als JSON-Array relativer URLs. Keine Parameter; Rückgabe ist ein String.

## CacheSettingsJSON

`Configuration::CacheSettingsJSON()` liefert Runtime-Aktivierung, Grenzen, Allowlist und Navigationsfallback als JSON-Objektstring. Die Allowlist ist darin als serialisierter String enthalten.

## Beispiel und weitere Informationen

Die kompilierbare [ModuleProbe.pb](../../Demo/ModuleProbe.pb) prüft `IsHexColor()`. Weitere vollständige Aufrufabläufe stehen im [Builder](../../Builder/PWA-Builder.pb) und [Manager](../../Builder/PWA-Manager.pb). Siehe [Konfigurationsformat](../../Documentation/de/guides/configuration.html) und [Buildanleitung](../../Documentation/de/guides/compilation.html).
