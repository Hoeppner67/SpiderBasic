# PureBasic-Modul FileSystem

Lizenz: [SBML 1.0](../LICENSE); [deutsche Übersetzung](../LICENSE-DE.md) informativ, [Drittanbieterhinweise](../THIRD-PARTY-NOTICES.md).

`FileSystem` ist ein interner Baustein von Builder und Manager in `Builder/PWA-Core.pbi`. Es verwendet plattformabhängige Datei- und Pfadoperationen. Die veröffentlichten Programme sind für Windows x64 geprüft; POSIX-Implementierungen sind nicht unabhängig verifiziert. Beide [Hauptprogramme](../../Documentation/de/guides/compilation.html) binden den gemeinsamen Core ein. Eine separate Initialisierung dieses Moduls ist nicht vorgesehen.

## Absolute

`FileSystem::Absolute(Path.s)` löst `Path` in einen absoluten nativen Pfad auf. Unter Windows wird `GetFullPathName` verwendet; POSIX-Pfade werden lexikalisch normalisiert. Rückgabe ist der Pfad oder `""`, wenn die Auflösung fehlschlägt. Das Ergebnis belegt weder Existenz noch Sicherheit.

## SafePath

`FileSystem::SafePath(Path.s)` prüft vorhandene Pfadkomponenten und weist Reparse-Points beziehungsweise symbolische Links zurück. Rückgabe: `#True` bei bestandener Prüfung, sonst `#False`. Unter Windows werden UNC-Pfade nicht akzeptiert. Eine Prüfung ist keine atomare Garantie gegen nachfolgende Dateisystemänderungen.

## SafeTarget

`FileSystem::SafeTarget(Path.s)` prüft eine vorhandene Zieldatei mit `SafePath()` oder, falls die Zieldatei fehlt, deren nächstes vorhandenes übergeordnetes Verzeichnis. Ein existierendes Verzeichnis als Ziel wird abgelehnt. Rückgabe: `#True` bei bestandener Prüfung, sonst `#False`. Die Funktion garantiert nicht, dass späteres Schreiben erfolgreich ist.

## Relative

`FileSystem::Relative(Path.s)` normalisiert Pfade zu `/` und validiert einen relativen Ressourcenpfad. Unter anderem sind absolute Pfade, `.` und `..`, leere Komponenten und Sonderzeichen wie `:`, `?`, `#` und `%` nicht zulässig. Windows-Builds weisen zusätzlich reservierte Gerätenamen zurück. Rückgabe ist der normalisierte Pfad oder `""` bei ungültiger Eingabe; eine Datei muss dafür nicht existieren.

## ReplaceFile

`FileSystem::ReplaceFile(Source.s, Target.s, ReplaceExisting.i = #True)` veröffentlicht `Source` atomar als `Target`. Bei `ReplaceExisting = #False` darf ein inzwischen angelegtes Ziel nicht ersetzt werden. Unter Windows wird je nach Modus `MoveFileEx_()` verwendet; POSIX verwendet für neue Ziele eine Hardlink-Veröffentlichung und für bestehende Ziele `rename()`. Rückgabe: `#True` bei Erfolg, sonst `#False`. Quelle und Ziel müssen sich auf demselben Dateisystem befinden. Die Funktion prüft die Pfade nicht selbst.

## ReadUTF8

`FileSystem::ReadUTF8(Path.s, *Text.String)` liest eine vorhandene Datei bis maximal 16 MiB. `Path` muss die `SafePath()`-Prüfung bestehen; `*Text` zeigt auf eine gültige PureBasic-`String`-Struktur, deren Feld `s` das Ergebnis erhält. Ein UTF-8-BOM wird beim Lesen entfernt. Ungültiges UTF-8 und Nullbytes werden abgelehnt. Rückgabe: `#True` bei Erfolg, sonst `#False`. Bei Fehler ist kein neuer Ausgabewert garantiert.

## WriteUTF8

`FileSystem::WriteUTF8(Path.s, Text.s, WriteBOM.i = #False)` erstellt beziehungsweise überschreibt die Zieldatei mit `Text` in UTF-8. `WriteBOM = #True` schreibt einen UTF-8-BOM; der Standard ist `#False`. Rückgabe: `#True`, wenn Schreiben und abschließende Größenprüfung erfolgreich waren, sonst `#False`. Die Funktion führt selbst keine `SafeTarget()`-Prüfung und kein Rollback durch; Aufrufer müssen Zielprüfung und Wiederherstellung selbst organisieren. Ein Fehlschlag kann eine unvollständige Datei hinterlassen.

## WriteExclusiveUTF8

`FileSystem::WriteExclusiveUTF8(Path.s, Text.s, WriteBOM.i = #False)` erstellt `Path` ausschließlich neu und schreibt `Text` in UTF-8. Bestehende Ziele werden nicht ersetzt. Windows verwendet `CREATE_NEW` und reparse-point-ausgeschlossene Parameter; POSIX verwendet `O_EXCL` und `O_NOFOLLOW`. Rückgabe: `#True` nach erfolgreichem Schreiben und Größenprüfung, sonst `#False`. Bei einem Fehler wird eine im Aufruf erstellte neue Datei bereinigt.

## Verwendung und Grenzen

Die kompilierbaren Hauptprogramme [PWA-Builder.pb](../../Builder/PWA-Builder.pb) und [PWA-Manager.pb](../../Builder/PWA-Manager.pb) verwenden den Core. Für die Auflösung von Projekt- und Ressourcenpfaden siehe [Konfiguration](../../Documentation/de/guides/configuration.html), für Kompilierung und Voraussetzungen [Build-Release](../../Documentation/de/guides/compilation.html). Das Modul definiert keine eigenen öffentlichen Ereignisse oder Konstanten.
