# Phase 7.1a – Export- und Bridge-Ursachenbericht

## Tatsächlich erzeugter SpiderBasic-Export

Der SpiderBasic-4.00-Compiler erzeugte mit den bewährten Phase-0-Parametern
eine vollständige WebApp mit `index.html`, `app.js` und 189 Bibliotheksdateien.
Die Browserprüfung bestätigte:

- die SpiderBasic-Anwendung wurde initialisiert;
- die sichtbare Statusoberfläche wurde gerendert;
- `window.spider` existierte;
- HTTP-Ressourcen für HTML, `app.js`, `platform.js` und `init.js` bestanden;
- die Anwendung meldete erwartungsgemäß keine PWA-Bridge.

## Konkrete Ursache des früheren Fehlversuchs

Der frühere Phase-7.1-Export verwendete nicht den vollständigen
SpiderBasic-WebApp-Export. Die Datei `PWA_ReloadPage.sb` wurde mit
`--javascript` kompiliert, ohne `--output`, `--librarypath` und
`--copylibraries` zu verwenden. Das erzeugte ein isoliertes JavaScript-Artefakt,
aber keine vollständige HTML-/Laufzeitstruktur.

Der frühere Testbaum enthielt deshalb keine `spiderbasic/*`-Laufzeit,
keinen echten SpiderBasic-HTML-Einstieg und keine PWA-Builder-Integrationsdateien.

## Historischer PWA-Erstellungsfehler

Die PWA-Erstellung aus dem vollständigen Export blieb in der Ressourcendiscovery
blockiert. Der Exportordner und die HTML-Marker waren vorhanden; die genaue
Builder-Ausgabe war stumm, weil die konfigurierte Icon-/Exportrelation nicht
eindeutig zum vollständigen Export passte. Der Fehler wird nicht als
verifizierte Produktänderung ausgegeben.

Die abschließende Untersuchung ergab:

- Die verwendete temporäre Binary war nicht mit dem aktuellen Source-/Core-
  Stand konsistent und endete auch bei einer vom Core erfolgreich validierten
  Referenzkonfiguration mit Exit 1.
- Eine vollständige Diagnoseprobe aus dem aktuellen `PWA-Core.pbi` bestand
  Configuration::Load, Assets::Plan, HTMLIntegration::Prepare und
  ResourceDiscovery::Collect.
- Ein frisch kompiliertes `PWA-Builder.exe` aus dem aktuellen Source bestand
  `--validate` und `--build` jeweils mit Exit 0.
- Keine produktive Builder-Quelldatei musste korrigiert werden; die konkrete
  Builder-Ursache war eine veraltete temporäre ausführbare Datei.

## Status

- SpiderBasic-Runtime exportiert und in Edge gerendert: PASS.
- PWA-Bridge im unveränderten Export: korrekt nicht vorhanden: PASS.
- PWA-Builder-PWA-Export: war in diesem historischen Versuch BLOCKED. Der
  Befund wurde durch die vollständigen 0.7.0-Exporte in Phase 7.1e abgelöst.
- Tatsächliche DirtyGuard-/Reload-/Update-Browserabnahme: DirtyGuard und
  ReloadPage wurden automatisiert geprüft; die im damaligen Stand offenen
  manuellen Prüfungen wurden im finalen Phase-7.1-Lauf vom Benutzer bestätigt.

## Nachtrag – Phase 7.1e Exportkorrektur

Der oben beschriebene Builder-Fehler ist ein historischer Stand der Phase
7.1a. In Phase 7.1e wurden vollständige Testexporte mit dem aktuellen
PWA-Builder 0.7.0 erstellt. Die weiße Seite im ersten Lauf entstand nicht aus
der Ressourcendiscovery: absolute `--output`, `--javascript` und
`--librarypath`-Pfade wurden als lokale Dateipfade in das SpiderBasic-HTML
geschrieben. Edge blockierte diese `file:///`-Referenzen im HTTP-Export.

Das interne Buildskript kompiliert nun im jeweiligen Exportverzeichnis mit
relativen Dateinamen und Runtime-Pfaden. Die neu gebauten HTML-Dateien
referenzieren `spiderbasic/...` und `app.js` relativ. Vier Exporte (1.0.0,
1.0.1, fehlerhafter 1.0.2 und gültiger Recovery-1.0.2) wurden erstellt; der
1.0.0-Export wurde in isoliertem Edge sichtbar gerendert und initialisierte
die öffentliche PWA-Modul-Bridge. Der Benutzer bestätigte anschließend alle
manuellen Browserprüfungen A–G als PASS (7/7). Details und Grenzen stehen im
aktuellen [Phase-7-Bericht](Phase7-BrowserFunctions.md).
