# WebUI 1.0.0 — Erste öffentliche Version

WebUI ist ein unabhängig entwickeltes, kostenlos nutzbares Erweiterungsmodul
mit verfügbarem Quellcode für SpiderBasic 4.00. Es erstellt responsive
Benutzeroberflächen auf Basis der nativen SpiderBasic-MobileUI-Funktionalität.
WebUI ist weder offizieller Bestandteil noch Teil der offiziellen
SpiderBasic-Distribution.

## Überblick

- Seiten, Navigationsleisten, Menüs, Container, Grids, Felder, Karten,
  Akkordeons und Tabs.
- Gemeinsame Zustands- und Elementverwaltung sowie responsives Layout.
- Native Steuerelemente und erweiterte Eingaben, Listen, Tabellen, Dialoge und
  Benachrichtigungen.
- Themes, Darstellungsmodi, CSS-Anpassungen sowie SVG-/Font-Symbolverwaltung.
- Kalender, Datumsauswahl, Stundenpläne, Diagramme und Diagrammstatistiken.
- Ausführbares Beispiel in `WebUI.sbi`, interaktive Komponentendemonstration
  und deutsche sowie englische Offline-HTML-Dokumentation.

## Voraussetzungen und Einstieg

- SpiderBasic 4.00 mit nativer MobileUI-Funktionalität.
- `WebUI.sbi` mit `XIncludeFile "WebUI.sbi"` in eine Anwendung einbinden.
- Für den interaktiven Katalog `Demo/Demo.sb` in der SpiderBasic-IDE öffnen.
  `Demo/icons/` neben der kompilierten HTML-Datei beibehalten.
- `Documentation/index.html` direkt im Browser öffnen und Deutsch oder Englisch
  wählen. Server und Internetverbindung sind nicht erforderlich.

## Lizenz und Kontakt

WebUI wird unter der WebUI Free Use License (WFUL), Version 1.0, bereitgestellt.
Private und kommerzielle Nutzung in Anwendungen, auch proprietären,
ist erlaubt. Für den eigenständigen kommerziellen Vertrieb des wiederverwendbaren
WebUI-Moduls benötigen Dritte die ausdrückliche Genehmigung des Rechteinhabers.
Die englische Lizenzfassung ist maßgeblich; die deutsche Fassung ist eine
Übersetzung.

Die vier Demo-Symbole stammen aus Tabler Icons v3.54.0 und sind separat unter
MIT lizenziert. Siehe `LICENSE`, `LICENSE.de.md` und
`THIRD_PARTY_NOTICES.md`.

Fehlerberichte, Vorschläge und Lizenzfragen:
[Thorsten.Hoeppner@mailbox.org](mailto:Thorsten.Hoeppner@mailbox.org). Es
besteht kein allgemeiner Anspruch auf Unterstützung, Fehlerbehebung oder
zukünftige Updates, soweit gesetzlich zulässig.

## Bekannte Einschränkungen

`FilePicker()` überlässt die Auswahl dem Browser und stellt den lokalen
Dateiinhalt nicht über die WebUI-API bereit. Responsives Styling verwendet
moderne CSS-Funktionen; nicht unterstützte Browserfunktionen können die
Darstellung oder Responsivität einschränken. Die Kompatibilität mit physischen
Geräten und Nicht-Chromium-Browsern hängt von der SpiderBasic-MobileUI-Laufzeit
ab.
