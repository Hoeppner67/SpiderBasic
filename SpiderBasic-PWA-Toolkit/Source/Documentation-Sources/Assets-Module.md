# PureBasic-Modul Assets

Lizenz: [SBML 1.0](../LICENSE); [deutsche Übersetzung](../LICENSE-DE.md) informativ, [Drittanbieterhinweise](../THIRD-PARTY-NOTICES.md).

`Assets` plant und veröffentlicht verwaltete Dateien und generierte Icons für einen gültig geladenen `Configuration`-Zustand. Es gehört zu `Builder/PWA-Core.pbi` und benötigt PureBasic 6.41 x64 unter Windows. Die Ausgabeplanung verwendet temporäre Dateien und berücksichtigt Überschreibungsfreigaben. Der Ablauf ist nicht gegen alle Prozessabstürze oder parallele Dateisystemänderungen atomar abgesichert.

## Plan

`Assets::Plan()` erstellt den temporären Ressourcenplan und erzeugt gegebenenfalls Icons. Keine Parameter. Rückgabe `#True` bei Erfolg, sonst `#False` und Diagnose. Vorherigen Plan räumt die Prozedur ab; ein erfolgreicher Plan veröffentlicht noch keine Dateien.

## Apply

`Assets::Apply()` stellt die geplanten Ausgaben im Export bereit und sichert vorhandene Ziele temporär. Keine Parameter. Rückgabe `#True` bei Erfolg, sonst `#False` nach einem Wiederherstellungsversuch; Fehler sind über `Diagnostics` sichtbar. Die Übernahme umfasst nur verwaltete Assets, nicht alle PWA-Ausgaben.

## Rollback

`Assets::Rollback()` versucht, bereits bereitgestellte Assets aus Sicherungen wiederherzustellen beziehungsweise neu angelegte Dateien zu entfernen. Keine Parameter. Rückgabe `#True`, wenn die Wiederherstellung erfolgreich war, andernfalls `#False` und Diagnose. Fehlerhafte Wiederherstellung muss ausdrücklich behandelt werden.

## Commit

`Assets::Commit()` beendet den erfolgreichen Asset-Ablauf und entfernt temporäre Dateien mittels `Cleanup()`. Keine Parameter. Rückgabe entspricht dem Bereinigungsergebnis; `#False` bedeutet, dass mindestens eine temporäre Datei oder das temporäre Verzeichnis nicht entfernt werden konnte.

## IsPlanned

`Assets::IsPlanned(Path.s)` prüft, ob der relative Zielpfad `Path` im aktuellen Plan enthalten ist. Rückgabe `#True` oder `#False`; ein geplanter Eintrag muss noch nicht veröffentlicht sein.

## SourceFor

`Assets::SourceFor(Path.s)` liefert für `Path` den temporären Quellpfad des Plans oder den gespeicherten verwalteten Quellpfad. Rückgabe `""`, wenn keine Quelle gefunden wurde.

## SizeFor

`Assets::SizeFor(Path.s)` liefert als `.q` die `FileSize()`-Größe der geplanten Quelle oder der vorhandenen Exportdatei. Negative Werte sind keine gültige Byteanzahl.

## Cleanup

`Assets::Cleanup()` entfernt vorbereitete temporäre Dateien und leert den Plan. Keine Parameter. Rückgabe `#True` bei erfolgreicher Bereinigung, sonst `#False`. Nicht als Ersatz für `Rollback()` nach bereits erfolgter Übernahme verwenden.

Das Modul hat keine öffentlichen Konstanten oder Ereignisse. Den vollständigen Ablauf zeigt `CLI::Run()` im [Core](../../Builder/PWA-Core.pbi); siehe [Konfiguration](../../Documentation/de/guides/configuration.html), [Builder](../../Documentation/de/guides/cli.html) und die kompilierbare [ModuleProbe.pb](../../Demo/ModuleProbe.pb).
