# PureBasic-Modul HTMLIntegration

Lizenz: [SBML 1.0](../LICENSE); [deutsche Übersetzung](../LICENSE-DE.md) informativ, [Drittanbieterhinweise](../THIRD-PARTY-NOTICES.md).

`HTMLIntegration` bereitet den PWA-Verweisblock in einer exportierten SpiderBasic-HTML-Datei vor. Es gehört zu `Builder/PWA-Core.pbi` für PureBasic 6.41 x64 unter Windows und setzt eine erfolgreich geladene `Configuration` mit `Root`, `Entry`, Farben und optionalen Iconpfaden voraus.

## Prepare

`HTMLIntegration::Prepare(*Text.String)` liest die konfigurierte Einstiegsdatei in die gültige `String`-Struktur an `*Text`, prüft die SpiderBasic-Merkmale und erzeugt beziehungsweise ersetzt den markierten Toolkit-Block im Feld `s`. Das Original wird durch diese Funktion nicht geschrieben. Rückgabe `#True` bei erfolgreicher Vorbereitung, sonst `#False` mit Diagnose; bei Fehler ist der Ausgabepuffer nicht als gültiges Ergebnis zu verwenden.

Genau ein `<head>` wird verlangt; `<base>` und beschädigte oder doppelte Toolkit-Markierungen werden abgelehnt. Die Funktion ist synchron und definiert keine öffentlichen Konstanten oder Ereignisse. Der Aufruf und die tatsächliche, gesicherte Veröffentlichung erfolgen in `CLI::Run()` im [Core](../../Builder/PWA-Core.pbi). Siehe [Builder-Anleitung](../../Documentation/de/guides/cli.html) und [ModuleProbe.pb](../../Demo/ModuleProbe.pb).
