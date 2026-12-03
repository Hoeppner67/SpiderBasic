# Architektur: SpiderBasic PWA Toolkit

Stand: Phase 6, Version 0.6.0, 30.11.2026. Die Teilphasen, Testergebnisse und offenen Abnahmen dokumentiert der [Phase-6-Testbericht](Phase06_TestReport.md).

## Laufzeit- und Build-Architektur

```text
SpiderBasic-Export + projektbezogene pwa.config.json
                         |
                         v
        PWA-Manager (native PureBasic-GUI)    PWA-Builder (CLI)
          Projekt / Icons / Ressourcen           |
                     \                            /
                      gemeinsame Builder-Module
                       Konfiguration -> Ressourcenplan
                        -> Validierung -> Staging/Backup
                                  |
                   +--------------+------------------+
                   v              v                  v
          manifest.webmanifest  pwa-register.js      sw.js
                                  |
                         SpiderBasic-PWA-Bridge
                                  |
                    PWA.sbi API <-> SpiderBasic-App
```

Manager und Builder werden aus demselben PureBasic-Kern kompiliert. `PWA-Manager.pb` aktiviert den GUI-Einstieg; der gemeinsame Builder bleibt als eigenständige CLI nutzbar. Module sind in PureBasic-Quelldateien organisiert; Worker- und Registrierungs-JavaScript-Vorlagen werden in die EXE eingebettet. Zur Laufzeit bestehen keine Abhängigkeiten auf Python oder Node.js. Die Werkzeuge verändern keine SpiderBasic-Installation oder globalen IDE-Einstellungen.

`PWA.sbi` bindet sich an `window.SpiderBasicPWABridge`, die der Builder in `pwa-register.js` erzeugt. Das Modul registriert keinen zweiten Worker. SpiderBasic-Anwendungen verwenden das native `BindEvent()` mit den Ereigniskonstanten des Moduls; ein Modulwrapper mit demselben Namen kann wegen des nativen SpiderBasic-Befehls nicht deklariert werden.

Der Manager speichert projektbezogene Konfigurationen atomar und erhält nicht bekannte JSON-Felder. Icons werden mit den PureBasic-Bildfunktionen in ein temporäres Staging erzeugt. Verwaltete externe Dateien werden ebenfalls erst außerhalb des Exports vorbereitet und beim Build in relative Exportziele übertragen. Bei Buildfehlern wird der erkannte Commit zurückgerollt.

## Ressourcenplan und Diagnose

Der Ressourcenplan kombiniert:

1. HTML-Einstiegsdatei, Manifest, Bootstrap und Icons,
2. explizite `resources` aus der Projektkonfiguration,
3. statische lokale Referenzen aus HTML, CSS und JavaScript,
4. Dateien aus ausdrücklich konfigurierten rekursiven Verzeichnissen.

Einträge werden normalisiert, dedupliziert und gegen `exclude` geprüft. Reparse-Points werden übersprungen; rekursive Erkennung ist auf 10000 Dateien und 64 Verzeichnisebenen begrenzt. Bekannte SpiderBasic-`?t=<Ziffern>`-Parameter werden nur für den lokalen Dateizugriff normalisiert. Externe Ressourcen werden als Host protokolliert und nicht gecacht. `--diagnose` und `--dry-run` ermöglichen Prüfungen ohne Exportänderung.

Die Erkennung führt keinen Anwendungscode aus. Dynamisch zusammengesetzte URLs, bedingte Featurepfade und zur Laufzeit geladene Module können fehlen. Direkte fehlende HTML-Verweise blockieren Diagnose und Build; nicht auflösbare optionale CSS-/JavaScript-Referenzen bleiben Warnungen. Ein erfolgreicher Build beweist daher nicht die universelle Offline-Vollständigkeit.

## Service Worker und Cache

Der Precache wird aus dem Ressourcenplan gebildet. Die Cache-Version hängt von den relevanten lokalen Ressourcen und generierten Ausgaben ab; Änderungen an ausgeschlossenen Ressourcen ändern sie nicht. Worker-Caches sind versions- und Scope-isoliert. Ein Installationsfehler entfernt den unvollständigen neuen Cache und verhindert dessen Aktivierung. Normale Builds übernehmen Updates nicht automatisch. Nach ausdrücklicher Nutzeraktion kann `PWA::ApplyUpdate()` den wartenden Worker aktivieren: Der Worker lehnt ab, wenn mehrere Fenster im Scope geöffnet sind, und die einzelne bestätigende Seite lädt nach erfolgreichem Controllerwechsel neu. Bei Aktivierung wird nur der veraltete Cache derselben App-/Scope-Familie bereinigt.

Optionaler Navigations-Fallback liefert für Navigationen innerhalb des Scopes die gecachte Einstiegsdatei. Der begrenzte Runtime-Cache ist standardmäßig deaktiviert und benötigt eine explizite Allowlist. Er speichert nur geeignete same-origin GET-Antworten mit `credentials: "omit"`, öffentlichem Cache-Control, gültiger Inhaltslänge und innerhalb der konfigurierten Entry-/Byte-Limits. Authentifizierte, variable Query-, ausgeschlossene und nicht öffentliche Antworten werden nicht aufgenommen. Ausführliche Regeln und Messergebnisse stehen in der [Konfigurationsanleitung](../../Documentation/de/guides/configuration.html) und [Phase03_TestReport.md](Phase03_TestReport.md).

## Dateioperationen und Grenzen

Vor dem Build werden Konfiguration, Ressourcen, Icons und HTML validiert. Bestehende Ausgaben werden gesichert und bei erkannten Schreibfehlern zurückgerollt. Eine vollständige Crash-Recovery bei Prozessabbruch oder Stromausfall sowie ein handlebasierter Schutz gegen konkurrierende Dateisystemänderungen sind nicht implementiert. Die derzeitigen Sicherungs-/Rollback-Garantien gelten für die geprüften, gemeldeten Fehlerpfade und dürfen nicht als allgemeine transaktionale Atomizität verstanden werden.

## IDE und offene Abnahme

Die manuelle Manager-/CLI-Nutzung ist der vorgesehene Ablauf. Ein erfolgreicher Aufruf des Managers aus der tatsächlich installierten SpiderBasic-IDE wurde nicht nachgewiesen. Automatisches Postprocessing gilt deshalb weiterhin nicht als abgenommen. Die vollständige GUI-Abnahme war ebenfalls nicht möglich; die getesteten und offenen Punkte stehen im [Phase-4-Testbericht](Phase04_TestReport.md). Siehe außerdem die [IDE-Integration](../../Documentation/de/guides/ide.html).

Push und Hintergrundsynchronisation sind nicht implementiert. Die Updateübernahme unterstützt absichtlich nur einen zustimmenden Tab; umfassende Mehrfensterkoordination ist nicht vorgesehen.
