# Phase 6 – Source-Verzeichnis und unabhängige Paketierung

> Historischer Zwischenbericht. Die endgültige Projektstruktur, Korrekturen der
> damaligen Inventarangaben und die aktuelle Paketprüfung stehen in
> [Source-Cleanup.md](Source-Cleanup.md).

Stand: 01.12.2026. Version 0.6.0 bleibt unverändert. Die Verzeichnisbereinigung
ändert keine produktive Anwendungslogik oder öffentliche Modulschnittstelle.

## Ergebnis

`Source/` ist die maßgebliche gepflegte Quelle für Programme, SpiderBasic-
Module, Anwenderdokumentation, Dokumentationsdaten, Vorlagen, Buildskripte,
Tests und benötigte Referenzen. `Development/` enthält Entwicklungsstandards,
Projektstatus, Phasen- und Testberichte sowie historische Archive. `Dist/`
enthält ausschließlich den neu erzeugten Release-Output. Die Dateien unter
dem alten Root-Verzeichnis `Builder/` sind vollständig archiviert. Das danach
leere Verzeichnis ließ sich wegen eines fremden offenen Handles nicht löschen;
es enthält keine aktive Quelle und kein Buildskript verwendet es.

Die frühere Root-Kopie `Builder/` war byteweise identisch mit
`Source/Builder/`. Sie wurde unter
`Development/Archive/Source-Copies/Builder-before-reorganization/` archiviert;
die drei Dateien wurden vor dem Verschieben einzeln per SHA-256 verglichen.
`Source/Builder/` ist die einzige aktive Kopie.

## Verschiebungen und Erhalt

* Produktiver Code, aktuelle Beispiele, Dokumentation, Dokumentationsquellen,
  Build- und Testskripte, Vorlagen, Module, Lizenzdateien und die gesicherte
  WebUI-1.0.1-Referenz liegen jetzt unter `Source/`.
* Historische Phase-1-, Phase-3-, Phase-4- und Phase-5-Beispiele liegen als
  Test-Fixtures unter `Source/Tests/Fixtures/Examples/`. Phase-0-Proben liegen
  unter `Source/Tests/Fixtures/Phase00/`. Ihre relativen Modul-Includes und
  Testskriptpfade wurden für die neue Tiefe aktualisiert.
* Historische Prototypdateien liegen unter
  `Development/Archive/LegacyPrototype/`.
* Die alte vollständige `Dist/`-Ausgabe einschließlich Releaseverzeichnissen
  und ausführbaren Kandidaten liegt unverändert unter
  `Development/Archive/Dist-History/Dist-before-source-reorg/`. Die dort
  enthaltenen acht Paket-Prüfsummenlisten wurden verifiziert. Das Archiv wird
  von keinem Buildskript als Quelle verwendet.
* Ein reproduzierbarer Python-Bytecode-Cache wurde nicht als Projektquelle
  behandelt. Paketstaging entfernt `__pycache__`-Verzeichnisse rekursiv;
  Quell- und Testdateien bleiben erhalten.

## Build und Tests

`Source/BUILDING.md` beschreibt die extern benötigten Entwicklungswerkzeuge
und den unabhängigen Build. Der Release-Build verwendet ausschließlich
`Source/` für Programme und Ressourcen; aus `Development/` werden nur die
explizit erlaubten aktuellen Nachweise in das Source-ZIP kopiert. Das reguläre
Anwenderpaket enthält keine Entwicklungsberichte, Tests oder Buildskripte.
Das Source-ZIP enthält keine historische `Dist/`-Ausgabe und ist nach dem
Entpacken für Kompilierung und Regressionstests verwendbar.

Verifiziert wurden:

* PowerShell-, Python- und JavaScript-Syntax für die Source-Skripte.
* Generierung der zweisprachigen Dokumentation aus Source-Eingaben;
  219 HTML-Seiten, 6.992 lokale Links, Suchindex, Sprachwechsel,
  Befehlsnavigation und reproduzierbare Ausgabe.
* Offline-Browserprüfung über `file://`: Navigation, Suche, Sprachwechsel,
  Kopieren, responsives Menü, Hell-/Dunkelmodus und sichere Basic-
  Syntaxhervorhebung.
* Worker-Regressionsprüfung einschließlich Runtime-Cache-Grenzen und
  simuliertem Cache-Storage-Fehler.
* Phase-1-Smoke- und Wiederholungstests, Phase-3-Ressourcenerkennung mit
  Bridge- und SQLite-Exporten, Phase-4-Core-Test sowie Kompilierung der drei
  SpiderBasic-Beispiele mit SpiderBasic 4.00.
* Frühere Phase-6-Laufzeit- und Update-Browserprüfungen sind im
  [Phase-6-Testbericht](Phase06_TestReport.md) dokumentiert. Die
  Verzeichnisänderung ersetzt diese technischen Abnahmen nicht.

Die aus der umgezogenen Quelle erstellten ZIPs wurden unabhängig entpackt und
geprüft. Builder, Manager und PureBasic-Modulprobe wurden erneut kompiliert;
alle enthaltenen SpiderBasic-Beispiele wurden kompiliert. Das Source-Build-
skript wurde außerdem aus einem entpackten Source-ZIP gestartet und erzeugte
erneut geprüfte Pakete. Die finalen SHA-256-Werte stehen in `Dist/SHA256SUMS.txt`.

Die PWA-Installation, vollständige interaktive Manager-GUI-Abnahme, echter
SpiderBasic-IDE-Aufruf, echte Speicherknappheit und Klärung der Drittrechte
bleiben offen. Die Bewertung bleibt **PARTIAL**.
