# SpiderBasic PWA Toolkit 1.0.0

[English](README.en.md)

Das Toolkit ergänzt einen SpiderBasic-Web-App-Export um ein Web-App-Manifest,
einen Service Worker und PWA-Installationsfunktionen. Der PWA Manager verwaltet
Projekte grafisch; der PWA Builder prüft die Konfiguration und erstellt die
PWA-Dateien. Das optionale Modul `PWA.sbi` stellt Status-, Installations- und
Updatefunktionen sowie Browserwarnungen vor ungespeicherten Änderungen und
explizites Neuladen für SpiderBasic-Anwendungen bereit.

## Systemvoraussetzungen

- SpiderBasic 4.00 für den Web-App-Export und die SpiderBasic-Beispiele.
- Windows x64 für die mitgelieferten ausführbaren Programme.
- PureBasic 6.41 x64 zum Kompilieren der PureBasic-Programme.

Der Builder ist nur für vertrauenswürdige lokale Entwicklungs- und
Exportverzeichnisse vorgesehen. Verwende ihn nicht in gemeinsam genutzten
oder nicht vertrauenswürdigen Verzeichnissen mit konkurrierenden Schreibzugriffen.

## Installation

1. Entpacke das Paket in ein eigenes Verzeichnis.
2. Prüfe die Dateien anhand von `SHA256SUMS.txt`.
3. Belasse `PWA-Manager.exe` und `PWA-Builder.exe` im selben Verzeichnis.

## Schnellstart

1. Exportiere deine SpiderBasic-Anwendung als Web-App.
2. Starte `PWA-Manager.exe` und erstelle eine Projektkonfiguration außerhalb
   des Exportverzeichnisses.
3. Trage Exportverzeichnis und HTML-Einstiegsdatei ein, prüfe Ressourcen und
   Icons und führe zunächst **Prüfen**, **Diagnose** und **Dry-Run** aus.
4. Erstelle die PWA-Dateien und stelle den Export über HTTPS oder einen lokalen
   HTTP-Server bereit.

Installation und Offline-Funktion hängen vom Browser und den tatsächlich
verfügbaren Ressourcen ab. Dynamisch geladene Dateien müssen gegebenenfalls
ausdrücklich in die Konfiguration aufgenommen werden.

## Dokumentation

Das [Offline-Handbuch](Documentation/index.html) enthält deutsch- und
englischsprachige Anleitungen, Referenzen und Beispiele. Die HTML-Dokumentation
kann direkt über `Documentation/index.html` geöffnet werden.

## Lizenz

Eigene Toolkit-Komponenten stehen unter der
[SpiderBasic Module License (SBML) 1.0](LICENSE). Die
[deutsche Übersetzung](LICENSE-DE.md) ist informativ. Kommerzielle eigene
Anwendungen sind erlaubt; der eigenständige Verkauf des Moduls oder Werkzeugs
erfordert eine vorherige ausdrückliche Genehmigung. Beachte außerdem die
[Drittanbieterhinweise](THIRD-PARTY-NOTICES.md).
