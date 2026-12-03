# Phase 7 – Browserfunktionen und Schutz vor ungespeicherten Änderungen

Stand: 02.12.2026. Version: 0.7.0.

## Ergebnis

**Phase 7.1: PASS.** Implementierung und Kompilierung bestanden; der Benutzer
hat die abschließende manuelle Browserabnahme für alle sieben Prüfblöcke
bestätigt. Das ist keine allgemeine Veröffentlichungsfreigabe.

## Phase 7.2 – Manager- und IDE-Abnahme

**Status: PARTIAL.** Das interne Testprojekt mit SpiderBasic-Quelle,
0.7.0-Builder/Manager, vollständigem PWA-Export und manueller Anleitung A–G
ist vorbereitet. Reproduzierbare Build- und CLI-Prüfungen sowie die
Phase-1-Smoke- und Phase-6.5-SaveGuard-Regressionen bestanden. Die
automatisierte Dokumentationserzeugung lief erfolgreich.

Manager-GUI, SpiderBasic-IDE und Browser wurden in Phase 7.2 **NOT TESTED**.
Die Phase-7.1-Browserergebnisse 7/7 PASS werden nicht als Phase-7.2-Ergebnisse
übernommen. Es fand keine GUI-, Dialog- oder IDE-Automatisierung statt. Das
IDE-Prüfstück bleibt offen, solange keine separate disposable
IDE-Einstellungsumgebung autorisiert ist.

`Builder/PWA-Core.pbi` wurde eng begrenzt korrigiert: `build.htmlFile` darf
fehlen, wenn die vorhandene Autoerkennung genau eine HTML-Datei findet; ein
vorhandener nicht-String-Wert bleibt ungültig. Der korrespondierende
Phase-1-Smoke-Test besteht.

Details und manuelle Prüfschritte:
`Source/Reports/Phase72-Manager-IDE-TestReport.md` und
`Source/Reports/Phase72-Manual-Manager-IDE-Acceptance.md`. Version 0.7.0,
öffentliche Modulschnittstellen und der SB-001-Status bleiben unverändert.

## Neue öffentliche Befehle

- `PWA::SetDirtyGuard(State.i)` aktiviert oder deaktiviert den verwalteten `beforeunload`-Handler.
- `PWA::GetDirtyGuard()` liefert ausschließlich den verwalteten Zustand.
- `PWA::ReloadPage()` ruft `location.reload()` über die vorhandene Builder-Bridge auf.

## Geänderte Dateien

- `PWA.sbi`: neue Befehle, Modulversion 0.7.0, eigenständiges Modul-Demo unverändert nur bei MainFile.
- `Source/Templates/phase1-register.js`: stabiler Dirty-Guard-Handler und gemeinsame Reload-Bridge.
- `Builder/PWA-Core.pbi`: eingebettetes 0.7.0-Template und Builder-Version.
- `Builder/PWA-Manager.pb`: Fensters- und Statusversion 0.7.0.
- `Demo/PWA_DirtyGuard.sb`, `Demo/PWA_ReloadPage.sb`: neue eigenständige Beispiele.
- `Source/Scripts/Build-PWA-Reference.py`, `Source/Documentation-Sources/pwa-api.json`, `pwa-constants.json`: deutsche und englische Befehlsseiten.
- `Source/Tests/Phase7-BrowserFunctions.js`, `Phase5-Compile.ps1`: neue Browser- und Kompilierungsprüfungen.
- `README.md`, `README.en.md`: dokumentierte neue Modulfunktionen.

## Integration

Der Dirty Guard besitzt eine stabile Modulreferenz, wird nur bei aktivem Zustand registriert und entfernt bei Deaktivierung. Mehrfaches Aktivieren oder Deaktivieren ändert den Handler nicht zweimal. Die bestehende Update-Logik wird nicht verändert: Aktivierung, `controllerchange`, Session-Sentinel und kontrolliertes Reload bleiben getrennt. Der Reload hebt den Dirty Guard nicht auf.

## Prüfergebnisse

| Test-ID | Umgebung | Erwartung | Tatsächliches Ergebnis | Bewertung |
|---|---|---|---|---|
| P7-COMPILER-01 | PureBasic 6.41 x64 /XP | Builder und Manager kompilieren. | Builder meldet `PWA-Builder 0.7.0`; Manager kompiliert. | PASS |
| P7-SB-01 | SpiderBasic 4.00 | Alle fünf bestehenden/neuen Demos kompilieren. | Status, Install, Update, DirtyGuard und Reload bestanden. | PASS |
| P7-DOC-01 | Python-Dokumentationsgenerator | Deutsche/englische Seiten und Links sind konsistent. | 237 Seiten, 7.594 Links, Such-/Navigationsabdeckung bestanden. | PASS |
| P7-TEMPLATE-01 | Embedded-Template-Test | Bridge-JavaScript entspricht der kanonischen Datei. | Bytevergleich bestand. | PASS |
| P7-MODULE-01 | PureBasic ModuleProbe | Eigenständige Modulkompilierung und Ausführung. | Shared module example passed. | PASS |
| P6.6-SECURITY-01 | Windows 0.7.0, PureBasic 6.41 x64 | Exklusive temporäre Neudateien und No-Replace. | `WriteExclusiveUTF8()` bestand den isolierten Unicode-/No-Replace-Test; bestehende Dateien wurden nicht ersetzt. | PASS |
| P6.6-SAVE-01 | Windows 0.7.0, synthetische Projekte | Phase-6.5-Fremddateischutz und Legacy-Kompatibilität bleiben erhalten. | `Phase65-SaveGuard.ps1` bestand mit neuen, Legacy- und fremden JSON-Zielen. | PASS |
| P7-BROWSER-01 | Microsoft Edge / isolated browser | DirtyGuard-, Reload- and update behavior is exercised in a real browser. | The earlier automated run lacked a valid export. The corrected export rendered in Edge; the user later manually confirmed all related Phase 7.1 blocks as PASS. | PASS for Phase 7.1 (manual user confirmation) |
| P7-SW-01 | Edge mit Service Worker | Reload funktioniert ohne Worker und Update-Reload bleibt eigenständig. | Keine neuen echten Browsernachweise; vorhandene Update-Tests bleiben als frühere Regressionsergebnisse bestehen. | NOT TESTED |
| P7.1-PREFLIGHT-01 | Isolated Edge context, Windows 158.0.4370.45, loopback `127.0.0.1:55396` | Local HTTP server, secure context, navigator APIs and isolated profile are usable. | The loopback server returned HTTP 200. Edge reported secure context and serviceWorker/cache/IndexedDB support. | PASS |
| P7.1-BRIDGE-01 | Isolated Edge, real SpiderBasic/PWA export | Public PWA module initializes and reports actual app/browser status. | Earlier synthetic-page attempt was invalid. The corrected full export rendered in Edge with public PWA initialization, active worker, cache and offline-ready status. | PASS |
| P7.1-DIRTY-01 | Manual browser test | DirtyGuard and `ReloadPage()` behavior, including the browser confirmation flow. | User explicitly confirmed manual block A as PASS. No additional event/dialog observations were supplied. | PASS (user-confirmed) |
| P7.1-RELOAD-01 | Manual browser test | Reload behavior and unsaved data protection. | User explicitly confirmed manual blocks A and F as PASS. | PASS (user-confirmed) |
| P7.1a-EXPORT-01 | SpiderBasic 4.00 real Status export, Edge loopback | Complete HTML/runtime export renders and executes. | Proven compiler parameters created `index.html`, `app.js`, and runtime libraries. Edge confirmed visible Status UI and `window.spider`; the bridge was absent before PWA creation. | PASS for SpiderBasic export; no PWA pass |
| P7.1a-BUILDER-01 | PWA-Builder 0.7.0 real Status export | Regular Builder creates manifest, registration, worker and HTML integration. | Historical failure from an earlier build attempt; superseded by the full 0.7.0 exports built and validated in Phase 7.1e. | HISTORICAL; blocker resolved |
| P7.1b-BUILDER-01 | Fresh PWA-Builder 0.7.0, real Status export | Validation and full build succeed; manifest, registration, worker and HTML integration are produced. | The previous temporary binary returned exit 1 despite current-source Core passing. A fresh Builder compiled from current sources passed `--validate` and `--build`; cache version `3cfd0c2be3037ae57583c212aa8f2dab20e931f6a3f650eea687c53f89502caa` and all PWA files were verified. | PASS |
| P7.1b-BRIDGE-01 | Edge 158.0.4370.45, loopback PWA origin | Real SpiderBasic Status app exposes and executes PWA bridge APIs. | Edge showed `Unterstützt: 1`, `Offline bereit: 1`, online 1, app version 1.0.0 and cache hash. `window.spider` and `window.SpiderBasicPWABridge` existed. Service worker/controller and offline-ready state were active. | PASS |
| P7.1b-DIRTY-01 | Isolated Edge PWA origin | Initial false, true/false transitions, repeated calls and foreign handlers preserve state. | Sequence false -> true -> false passed; repeated calls returned true/true and true/true; a synthetic foreign handler remained intact. | PASS |
| P7.1b-RELOAD-01 | Isolated Edge PWA origin | Reload uses location.reload, retains URL fragment and DirtyGuard state. | URL fragment `#phase71` remained after reload; Bridge state remained object; DirtyGuard remained false after explicit disable. | PASS |
| P7.1b-OFFLINE-01 | Isolated Edge PWA origin | Active worker, precache and cache isolation are present. | Automated checks confirmed registration, active controller, cache and offlineReady. The later user-confirmed block C completed the installed-app offline restart. | PASS (automated evidence plus user-confirmed manual restart) |
| P7.1c-RELOAD-02 | Edge, PWA origin 55410 | Full document reload retains Query/Fragment and reinitializes Bridge. | Reload was completed, new document instance lost previous JavaScript-only identity, Query/Fragment remained and Bridge/OfflineReady/Controller remained active. | PASS |
| P7.1c-DATA-01 | Edge, IndexedDB, origin 55410 | Synthetic data remains readable after reload. | Database `phase71c-synthetic`, store `values`, key `sentinel` and value `saved-after-reload` were recreated/read successfully. | PASS |
| P7.1c-OFFLINE-01 | Playwright BrowserContext plus manual installed-app test | Offline reload and non-cached request behave as controlled. | Automated test confirmed offline reload and IndexedDB sentinel; user-confirmed block C additionally passed offline restart and manual-app persistence. | PASS for Phase 7.1 |
| P7.1c-UPDATE-100 | Edge, PWA origin 55410 | Version 1.0.0 and indexed data initialize. | App 1.0.0, cache `3cfd0c2be3037ae57583c212aa8f2dab20e931f6a3f650eea687c53f89502caa`, active controller and IndexedDB sentinel `v100-sentinel` were confirmed. | PASS |
| P7.1c-UPDATE-101 | Same-origin version switch | 1.0.1 update is detected and activated. | Earlier attempt was blocked by the server setup; user explicitly confirmed manual blocks D and F as PASS on the completed test setup. | PASS (user-confirmed) |
| P7.1c-UPDATE-FAIL | Isolated failure candidate | Failed update retains the previous functioning application and can recover. | Earlier candidate was only prepared. User explicitly confirmed manual block E, including valid recovery, as PASS. | PASS (user-confirmed) |
| P7.1d-PORT-01 | Loopback, Windows | Read-only port diagnosis and free-port selection. | Port 55410 was listened on by PID 4 System; no system reservation was changed and no process was terminated. Free ports 64746 and 59896 were verified. | PASS |
| P7.1d-UPDATE-SAMEORIGIN-01 | Edge, same origin | 1.0.0 update to 1.0.1 and failed candidate. | Historical setup blocker; user explicitly confirmed manual blocks D and E as PASS. | PASS (user-confirmed) |

## Bekannte Einschränkungen

Der Browser entscheidet über die Anzeige des `beforeunload`-Dialogs und kann ihn nach fehlender Nutzerinteraktion unterdrücken. Mobile Geräte und Prozessabbrüche sind nicht zuverlässig. Eigene Warntexte werden nicht garantiert angezeigt. Die Funktion bestätigt keine Speicherung. `ReloadPage()` meldet keinen Abschluss. Das normale Reload entspricht keinem erzwungenen vollständigen Ressourcen-Neuladen.

## Phase 7.1b – Historischer Zwischenstand

Der Builder-Blocker wurde als veraltete temporäre ausführbare Datei statt als
Produktfehler bestätigt. Ein frisch aus aktuellem Source kompiliertes
PWA-Builder.exe führte `--validate` und `--build` mit Exit 0 aus. Edge zeigte
die echte SpiderBasic-Anwendung mit der PWA-Bridge, aktiven Service Worker,
Offline-Bereitschaft und Cache-Version. DirtyGuard und ReloadPage bestanden
automatisierte Zustands- und URL-Prüfungen. Die damals noch offenen
Installations-, Standalone-, Offline-Neustart- und Update-Abnahmen wurden
anschließend im finalen Phase-7.1-Lauf vom Benutzer manuell mit 7/7 PASS
bestätigt.

## Phase 7.1e – Kombinierte Abnahmeanwendung

**Status: PASS.** Die
interne Anwendung `Source/Tests/Phase71-ManualAcceptance.sb` wurde mit
SpiderBasic 4.00 kompiliert und durch den aktuellen PWA Builder 0.7.0
exportiert. Der vollständige Build wird von
`Source/Tests/Build-Phase71-ManualAcceptance.ps1` reproduziert. Der Aufruf
verwendet relative HTML-, JavaScript- und Runtime-Pfade aus dem jeweiligen
Exportordner; dadurch enthält das HTML keine `file:///`-URLs.

### Exporte und gleichbleibende Origin

| Server-Schlüssel | App-Version | Export | Prüfung |
|---|---:|---|---|
| `100` | 1.0.0 | `PWA-Export` | Vollständiger SpiderBasic-/PWA-Export |
| `101` | 1.0.1 | `PWA-Export-101` | Vollständiger gültiger Update-Kandidat |
| `failed` | 1.0.2 | `PWA-Export-Failed` | `app.js` fehlt absichtlich |
| `recovery` | 1.0.2 | `PWA-Export-Recovery` | Vollständiger gültiger Wiederherstellungskandidat |

Alle vier Varianten haben dieselbe Manifest-ID `./`, denselben Scope `./`,
dieselbe Start-URL `./index.html` und dieselbe App-Kennung. Der aktive 1.0.0-
Worker unterscheidet sich von den neuen Kandidaten. Fehler- und
Recovery-1.0.2 verwenden absichtlich denselben Worker: der erste scheitert
beim Cachen der fehlenden `app.js`; Recovery muss danach von 1.0.0 weiterhin
als gültiger neuer Worker erkannt werden.

Verifizierte SHA-256-Werte der `sw.js`-Dateien:

| Kandidat | SHA-256 |
|---|---|
| 1.0.0 | `57659F314A8E7E85E4CB99CA191061AC4D1F6324F9D5304FCB091F67463DEC57` |
| 1.0.1 | `7C5EB52CF63DFE2014C3600231DDBC1C75C094F4C11EC46DE63FDEF2511887D2` |
| Fehler 1.0.2 / Recovery 1.0.2 | `AF229E43A566F36D236D5583B84377CC0DADA0E5B00686F98300DE4ADB3F9EEF` |

### Reale Edge-Prüfung

**PASS:** Die Seite wurde in einer isolierten Edge-Instanz unter
`http://127.0.0.1:50615/index.html` vollständig gerendert. Sichtbar waren
Status-, Testdaten-, DirtyGuard/Reload-, Installations-, Update- und
Ereignisprotokoll-Bereiche samt ihren Gadgets. Der Status meldete Toolkit
0.7.0, Anwendung 1.0.0, Builder 0.7.0, PWA-Unterstützung, Offline-
Bereitschaft und `Last error: None`. Die öffentlichen Modulaufrufe für
Initialisierung und Statusabfrage liefen; Initialisierungs-, Status- und
Installationsangebot-Ereignisse erschienen. Der Service Worker war
`activated`, und der versionsbezogene Cache war vorhanden.

Es gab keine Script-Ausnahme, keinen fehlgeschlagenen App-Asset-Request und
keinen fehlgeschlagenen Netzwerkladevorgang. Edge fragte automatisch
`/favicon.ico` an; diese nicht benötigte Ressource antwortete mit 404 und
erzeugte einen Browser-Konsolenfehler, ohne die Anwendung oder PWA-
Initialisierung zu beeinträchtigen.

**PASS:** Der vorhandene dynamische Loopback-Testserver lieferte auf derselben
Origin nacheinander:

| Kandidat | `app.js` | Erwarteter Befund |
|---|---:|---|
| 1.0.0 | HTTP 200 | Ausgangsversion |
| 1.0.1 | HTTP 200 | Gültige Aktualisierung |
| Fehler 1.0.2 | HTTP 404 | Absichtlich fehlender App-Einstieg |
| Recovery 1.0.2 | HTTP 200 | Gültige Wiederherstellung |

Die aktuelle Serverinstanz bleibt auf `127.0.0.1:50615` mit Version 1.0.0
verfügbar. Der Startbefehl gibt die tatsächliche dynamische URL aus.

### Tatsächlich benutzerbestätigte manuelle Browserabnahme

Der Benutzer hat ausdrücklich bestätigt, dass die folgenden manuellen
Prüfblöcke durchgeführt wurden und bestanden haben. Es werden keine
zusätzlichen Einzelbeobachtungen oder Messwerte behauptet.

| Block | Prüfbereich | Tatsächliches Ergebnis |
|---|---|---|
| A | DirtyGuard und `ReloadPage()` | PASS – vom Benutzer manuell durchgeführt und bestätigt |
| B | PWA-Installation und Standalone | PASS – vom Benutzer manuell durchgeführt und bestätigt |
| C | Offline-Neustart und Datenpersistenz | PASS – vom Benutzer manuell durchgeführt und bestätigt |
| D | Erfolgreiche Aktualisierung | PASS – vom Benutzer manuell durchgeführt und bestätigt |
| E | Fehlgeschlagene Aktualisierung | PASS – vom Benutzer manuell durchgeführt und bestätigt |
| F | DirtyGuard und Aktualisierung | PASS – vom Benutzer manuell durchgeführt und bestätigt |
| G | Mehrere Anwendungsinstanzen | PASS – vom Benutzer manuell durchgeführt und bestätigt |
| **Gesamt** | **Manuelle Browserabnahme** | **7/7 PASS** |

### Persistenznachweise – getrennte Speichermedien

- Die kombinierte manuelle Abnahmeanwendung speichert ausschließlich
  synthetische Testtexte in **LocalStorage**. Die vom Benutzer bestätigten
  Blöcke A, C, D, E, F und G umfassen Reload, Offline-Neustart und Updatefälle.
  Diese Ergebnisse belegen keine IndexedDB-Persistenz der manuellen App.
- Frühere automatisierte **IndexedDB**-Prüfungen sind separat in
  `P7.1c-DATA-01`, `P7.1c-UPDATE-100` und `P6-UPDATE-01` dokumentiert. Sie
  bleiben eigenständige automatisierte Nachweise und werden nicht aus den
  LocalStorage-Ergebnissen abgeleitet.
- Die synthetische Worker-Speicherfehlersimulation ist unabhängig von beiden
  Anwendungsdaten-Nachweisen; ihr Ergebnis ist im Phase-6-Testbericht
  zusammengefasst.

### Speicherquotenentscheidung

Die kontrollierten Speicherfehlersimulationen des aktuellen Service-Worker-
Templates bestanden. Der Benutzer hat ausdrücklich genehmigt: „Ich genehmige
die Zurückstellung der tatsächlichen Origin-Speicherquotenprüfung für Version
1.0.0, sofern die kontrollierten Speicherfehlersimulationen vollständig
bestanden wurden. Die reale Prüfung bleibt als NOT TESTED dokumentiert.“

| Prüfung | Status |
|---|---|
| Controlled storage failure simulations | PASS |
| Real Origin quota exhaustion test | NOT TESTED |
| Deferral for version 1.0.0 | USER APPROVED |
| Release blocker | RESOLVED BY APPROVED DEFERRAL |

Die reale Quotenprüfung wird ausdrücklich nicht als PASS ausgewiesen.

Die aktuelle kontrollierte Worker-Simulation deckt QuotaExceededError beim
Erstinstallations- und Update-Precache, Cache-Storage-open-Fehler, einen
Runtime-Cache-write-Fehler, Cache-Statusdiagnose, Offline-Bereitschaft,
Erhaltung des vorherigen Versionscaches und begrenzte Wiederholungen ab.
Ausführliche Einzelbefunde und der ausgeführte Test stehen im abschließenden
Nachtrag des Phase-6-Testberichts.

### Verbleibende Veröffentlichungsbedingungen

Phase 7.1 ist **PASS**, aber dies ist keine allgemeine Freigabe zur
Veröffentlichung von Version 1.0.0. Unabhängig offen bleiben SB-001
(`OPEN – RISK ACCEPTED WITH RESTRICTIONS`, nur vertrauenswürdige lokale
Entwicklungsverzeichnisse), die Lizenz-/Rechteklärung für mitverteilte
Drittkomponenten und WebUI-Ressourcen, sowie die noch nicht erfolgte
SpiderBasic-IDE- und vollständige Manager-GUI-Abnahme. Native Linux/macOS-
Prüfungen sind nicht durchgeführt. Die Speicherquotenprüfung bleibt
`NOT TESTED` mit ausdrücklich genehmigter Zurückstellung.

Der Testserver wurde nach Abschluss kontrolliert über das vorhandene
Steuerungsskript beendet. Testexporte und isoliertes Edge-Profil blieben
erhalten; keine Test-PWA wurde automatisiert deinstalliert und keine
Browserdaten wurden gelöscht. Eine gegebenenfalls installierte Test-PWA kann
der Benutzer im isolierten Profil manuell entfernen. Version 0.7.0,
Produktquellen, öffentliche Schnittstellen und Releasepakete blieben
unverändert. Es wurde kein Commit oder Tag erstellt.

## Phase 7.3 – Integrierte PWA/WebUI/SecureSQLite-Prüfung

**Status: PASS für den integrierten Testumfang; keine allgemeine
Veröffentlichungs- oder SecureSQLite-Sicherheitsfreigabe.** Die vollständige
interne Anwendung und die vier
SpiderBasic-4.00/PWA-Builder-0.7.0-Kandidaten wurden in einem isolierten
Edge-Profil geprüft. Automatisiert bestanden: Ablehnung des defekten
1.0.2-Kandidaten mit Worker-Zustandsfolge `installing` → `redundant`,
Erhalt der aktiven Anwendung 1.0.1 samt Cache und Daten, gültige Recovery auf
1.0.2 sowie Datenbank-Lese-/Schreibzugriffe nach Recovery und öffentlichem
`ReloadPage()` mit anschließendem erneuten Entsperren.

Die synthetische CRUD-Prüfung während eines kontrollierten Origin-Ausfalls
bestand nach Leeren des HTTP-Caches; der Service Worker lieferte die
angeforderten Ressourcen. Dabei blieb `navigator.onLine` wahr. Getrennt
davon bestanden Netzwerk-Offline-Emulation im isolierten Playwright-Kontext,
Service-Worker-Neustart und ein persistenter Schreib-/Reload-/Lesezyklus bei
`navigator.onLine = false`. Diese Emulation änderte keine systemweiten
Netzwerkeinstellungen.

Zwei App-Seiten desselben isolierten Profils bestätigten `STORAGE_BUSY`,
Freigabe nach Sperren der ersten Instanz und erfolgreichen Schreibzugriff der
zweiten Instanz; die erste Instanz konnte den neuen Commit nach erneutem
Entsperren lesen. DirtyGuard blieb je Seite unabhängig. Ein begrenzter Scan
nach 56 synthetischen Markern fand keine Klartexttreffer in LocalStorage,
SessionStorage, Cache-Storage-Antworten oder IndexedDB-Objektstore-Werten.
Gesperrte sichtbare DOM-Inhalte wurden davon getrennt als flüchtig bewertet;
der Scan ist kein kryptografischer Sicherheitsnachweis.

Der Benutzer bestätigte die manuellen Prüfblöcke A–F mit **6/6 PASS**:
WebUI-Oberfläche und Initialisierung; verschlüsselte Datenbank und
Datensatzverwaltung; Installation und Offline-Neustart; DirtyGuard und
persistente Speicherung; Aktualisierung und Recovery mit Datenerhalt; mehrere
Anwendungsinstanzen und Datenbankkonflikte. Dies sind manuelle
Benutzerergebnisse; weitere Einzelbeobachtungen werden nicht ergänzt.

Der integrierte Unknown-Commit-Test bleibt **BLOCKED / NOT TESTED**: Dem
vorbereiteten Export fehlen Test-only-Fault-Injection und
`diagnostics.sessionForTest`; die öffentliche `ResolveCommit()`-API kann
diesen Zustand nicht gezielt erzeugen. Die früheren simulierten
Unknown-Commit-Fälle im SecureSQLite-Phase060-Testbaum sind separate
Modulnachweise und kein integrierter Phase-7.3-PASS. Der Benutzer genehmigte
die Zurückstellung für PWA Toolkit 1.0.0; der Test bleibt unbestanden und der
Release blocker ist für diesen Geltungsbereich **RESOLVED BY APPROVED
DEFERRAL**. Dies ist keine Sicherheitsfreigabe für SecureSQLite. Der ergänzend gestartete
`npm.cmd test`-Lauf im SecureSQLite-Modul ergab 65/73 PASS; acht Tests konnten
die nicht vorhandenen generierten `dist/phase0442a5/sqlcipher.mjs`- bzw.
`dist/phase0443_5b-fault/sqlcipher.mjs`-Artefakte nicht laden. Es wurden
keine Moduldateien verändert oder Buildartefakte erzeugt.

Die ergänzende SecureSQLite-Node-Suite ist kein Produktfehlernachweis: acht
Testdateien waren wegen fehlender generierter `dist`-Artefakte blockiert.
Die frühere Beobachtung eines scheinbar aktivierten defekten Workers mit
anschließendem 404 ließ sich im kontrollierten Test nicht reproduzieren. Der
fehlerhafte Kandidat wird wegen des fehlenden erforderlichen Runtime-Precache
verworfen; die vorherige 1.0.1-Version bleibt aktiv. Historische Ursache und
Behebung sind nicht nachgewiesen, daher wird dies nicht als behobener
Produktfehler ausgegeben. Die Test-App-Fehler aus Phase 7.3.1 (wiederverwendete
Commit-IDs und nicht freigegebene Async-Fehlerjobs) sowie deren Korrekturen
bleiben dokumentiert. Produktmodule und öffentliche Schnittstellen blieben
unverändert.

Der eigene Testserver wurde nach der manuellen Abnahme anhand der Metadaten
verifiziert und kontrolliert über das vorhandene Steuerungsskript beendet.
Testexporte und isolierte Testprofile wurden nicht gelöscht. SB-001 bleibt
**OPEN – RISK ACCEPTED WITH RESTRICTIONS**, ausschließlich für vertrauenswürdige
lokale Entwicklungsverzeichnisse. Toolkit-Version 0.7.0, Produktdateien und
Veröffentlichungspakete blieben unverändert; kein Commit oder Tag wurde
erstellt.
