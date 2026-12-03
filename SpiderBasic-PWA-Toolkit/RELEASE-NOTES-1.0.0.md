# SpiderBasic PWA Toolkit 1.0.0 – Versionshinweise

## Veröffentlichungsstatus

Die Windows-x64-Anwender- und Source-Pakete wurden lokal erstellt und geprüft.
Sie wurden nicht online veröffentlicht. Die SHA-256-Werte beider Archive
stehen in der beiliegenden `SHA256SUMS.txt`.

## Paketinhalt

- **Anwenderpaket:** PWA-Modul, Builder- und Manager-Programme, Beispiele,
  zweisprachige Offline-Dokumentation, Lizenzen und Drittanbieterhinweise.
- **Source-Paket:** alle Dateien des Anwenderpakets sowie die ausgewählten
  PureBasic-Quellen, Build- und Dokumentationsskripte, Berichte und
  Reproduzierbarkeitsdateien.

Die WebUI- und SecureSQLite-Module, generierte Integrationstest-Exporte und
Entwicklungsabhängigkeiten sind nicht enthalten. Für das eigenständige
WebUI-Projekt gilt weiterhin WFUL 1.0; Lizenz und erforderliche
Namensnennungen bleiben erhalten.

## Prüfumfang

Erstellt mit PureBasic 6.41 x64 für Windows. Beide finalen Archive bestanden
die unabhängigen Paketprüfungen und Prüfsummenvalidierung. SpiderBasic-4.00-
Beispiele und PWA-Exporte wurden kompiliert. Ein Browser-Smoke-Test bestätigte
die Kontrolle durch den Service Worker, den Offline-Cache, die Blockierung
einer nicht zwischengespeicherten Anfrage im Offline-Modus und das erfolgreiche
Neuladen der zwischengespeicherten Anwendung.

## Einschränkungen

Der Builder darf nur in vertrauenswürdigen lokalen Entwicklungs- und
Exportverzeichnissen verwendet werden. SB-001 bleibt
**OPEN – RISK ACCEPTED WITH RESTRICTIONS**. Die tatsächliche Ausschöpfung des
Origin-Speicherlimits bleibt gemäß genehmigter Zurückstellung **NOT TESTED**;
der integrierte Unknown-Commit-Test bleibt gemäß genehmigter Zurückstellung
**BLOCKED / NOT TESTED**. Linux und macOS wurden nicht nativ getestet; für
diese Plattformen wird keine Kompatibilitätsgarantie gegeben.
