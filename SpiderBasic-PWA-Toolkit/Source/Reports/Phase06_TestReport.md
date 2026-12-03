# Phase 6 – Abschluss- und Testbericht

> Nachtrag zur späteren Source-Bereinigung: Die frühere Source-/Development-/
> Dist-Struktur in den folgenden Zwischenständen wurde durch
> [Source-Cleanup.md](Source-Cleanup.md) ersetzt. Die dort aufgeführten
> Bestandszahlen und Pfade dokumentieren den jeweiligen damaligen Stand.

Stand: 01.12.2026. **Phase 6: PARTIAL; Gesamtprojekt: PARTIAL.** Installation, vollständige GUI-Abnahme und ein echter IDE-Aufruf sind nicht nachgewiesen. Die Pakete sind technische Kandidaten; Rechte und Bedingungen Dritter sind gesondert zu prüfen.

Dieser chronologische Bericht enthält frühere Zwischenstände. Die jeweils
neueren Nachträge am Anfang und der verlinkte Source-Cleanup-Bericht geben den
aktuellen Projekt- und Paketstand wieder.

## Nachtrag: Phase 6.6 – Sicherheitskorrekturen auf 0.7.0

Stand: 01.12.2026. Die 0.7.0-Bridge-Funktionen bleiben unverändert.

| Befund | Neue Absicherung | Test-ID | Ergebnis |
|---|---|---|---|
| PWA-Publikation | Bestehende Ausgabedateien erhalten einen SHA-256-Fingerprint vor dem Staging und werden unmittelbar vor Ersetzung erneut geprüft. Installierte Fingerprints begrenzen das nachfolgende Rollback auf noch unveränderte Dateien. | P6.6-PUBLISH-01 | PARTIAL: die konkrete vorab-/Rollback-Prüfung besteht; pathname-basierte Veröffentlichung bleibt gegen einen gleichzeitig ändernden, privilegierten oder angreifenden Prozess nicht race-proof. |
| Temporäre Dateierstellung | Windows nutzt `CREATE_NEW` für Neudateien und ersetzt keine vorhandenen Ziele. Linux verwendet `O_WRONLY|O_CREAT|O_EXCL|O_NOFOLLOW`; macOS verwendet die entsprechende native Flagkombination. | P6.6-TEMP-01 | PASS für Windows-No-Replace, Phase65-SaveGuard und isolierte UTF-8-Ausgabe; native POSIX- und macOS-Race-Abnahme NOT TESTED. |

Die unabhängige Sicherheitsprüfung bestätigt die Behebung des Windows-No-Replace-
Fehlers und den Builder-Version-Fehler. Der PWA-Publish-Fingerprint ist kein
vollständiger Ersatz für handle- oder inodegebundene Dateioperationen.
`SetDirtyGuard`, `GetDirtyGuard`, `ReloadPage`, `ApplyUpdate` und die bestehenden
Update-Ereignisse wurden nicht semantisch verändert.

Die finalen Pakete wurden unabhängig geprüft:

- `SpiderBasic-PWA-0.7.0.zip`: `82eb61399576606ba3cec5ad4dba86c6f1cc361f742a051d08d276da2d7efb01`
- `SpiderBasic-PWA-0.7.0-Source.zip`: `b2aa534901290ef63baf866b5896a47d3fd2d00da86f64a64f67456006096d5e`

Phase 6.6 wird als **PARTIAL** bewertet. Der Windows-/No-Replace-Fall ist
geprüft und der Builder-Bridge-Versionsfehler ist korrigiert. Die
PWA-Publikation bleibt pathname-basiert und ist gegen einen gleichzeitig
schreibenden, privilegierten oder angreifenden Prozess nicht vollständig
handle-/inode-gebunden. Native macOS-/Linux-Race-Abnahmen und reale Edge-
Browserprüfungen bleiben BLOCKED/NOT TESTED.

## Nachtrag: Phase 6.7 – Abschließende Risikobewertung

**Ergebnis: Entscheidungsgrundlage vollständig; Sicherheitsbefund OPEN /
RISIKOAKZEPTANZ ERFORDERLICH für nicht vertrauenswürdige Dateisystemumgebung;
keine produktive Sicherheitskorrektur durchgeführt.**

**Ausdrückliche Risikoentscheidung des Benutzers:** Option A wurde gewählt.
SB-001 erhält den Status **OPEN – RISK ACCEPTED WITH RESTRICTIONS**.
Die Akzeptanz gilt ausschließlich für vertrauenswürdige lokale Entwicklungs-
und Exportverzeichnisse, reguläre Benutzerrechte, keine Administratorrechte
und keine nicht vertrauenswürdigen konkurrierenden Schreibprozesse. Sie gilt
nicht für gemeinsam genutzte, öffentlich beschreibbare oder anderweitig
nicht vertrauenswürdige Dateisystemumgebungen. Die Akzeptanz ist keine
Veröffentlichungsfreigabe.

### Befundliste

| Befund-ID | Datei/Zeilen | Schweregrad | Voraussetzungen | Auswirkung | Schutzmaßnahmen | Status |
|---|---|---|---|---|---|---|
| SB-001 | `Builder/PWA-Core.pbi:4865-4972` | MEDIUM | Lokaler Prozess mit Schreibrecht auf Exportverzeichnis kann Dateien oder Elternkomponenten während einer Veröffentlichung austauschen. | Potenziell umgeleitete PWA-Ausgaben oder gestörtes Rollback innerhalb der Rechtegrenze des Builder-Prozesses; kein nachgewiesener Außenbereichszugriff oder Rechtegewinn. | Build-Sperre, reparse-/symlink-Prüfungen, exklusive Temp-Dateien, Fingerprints, atomare Ersetzung, Projektdatei-Guard. | OPEN / RISK ACCEPTANCE REQUIRED |
| SB-002 | `Builder/PWA-Core.pbi:732-820` | NONE/Residuallimit | Nicht vertrauenswürdige Linux-/macOS-Dateisystemumgebung oder native Race-Tests. | Temporärdateien sind unter Windows nachgewiesen exklusiv; POSIX und macOS native nicht vollständig geprüft. | `O_CREAT|O_EXCL|O_NOFOLLOW`-Kennzeichnung und finaler Windows-No-Replace-Test. | NOT TESTED |
| SB-003 | `PWA-Manager.pb:463-573` | NONE/Kontrolle | Falsche Dateiauswahl oder fremde JSON-Datei. | Fehlbedienung wurde nicht als fremde Dateiüberschreibung reproduziert. | Projektstrukturprüfung, `.pwa.json`-Standard, bestehende Legacy-Unterstützung, Fremddatei-Rejection. | MITIGATED |
| SB-004 | `PWA.sbi:298-322`, `Source/Templates/phase1-register.js:357-370,434-437` | NONE | Keine. | Keine Dateisystem-Auswirkung der Browserfunktionen; echte Dialoge bleiben funktional offen. | Stable handler reference, module state, no update disablement. | MITIGATED |

### Bedrohungsmodell

| Szenario | Bewertung |
|---|---|
| A. Vertrauenswürdige lokale Projektverzeichnisse | Mitigated. Vorgesehener Einsatzbereich; reguläre Dateirechte und kontrollierte Pfade. |
| B. Versehentliche Fehlbedienung | Mitigated. Fremde JSON-, Pfad-, Projektformat- und Zielprüfungen reduzieren die unbeabsichtigte Überschreibung. |
| C. Reguläre konkurrierende Prozesse | Mitigated/partially. BuildLock und Fingerprints reduzieren Konflikte. Nicht-kooperierende Änderungen können PWA-Ausgabe oder Rollback beeinflussen. |
| D. Nicht vertrauenswürdige Dateisystemumgebung | Open. Ein absichtlich konkurrierender Prozess mit Zugriff auf Exporteltern kann Path-Races ausnutzen. Keine Rechteausweitung oder ACL-Umgehung wurde nachgewiesen. |

### Handlungsoptionen

| Option | Beschreibung | Eignung |
|---|---|---|
| A – Bestehende Implementierung beibehalten | Stabile 0.7.0-Funktionen, geringstes Risiko zusätzlicher Änderungen. Nutzung nur in vertrauenswürdigen lokalen Verzeichnissen. | Empfohlen für den vorgesehenen privaten Entwicklungsbetrieb, sofern das Residualrisiko ausdrücklich akzeptiert wird. |
| B – Gezielte zusätzliche Härtung | Verzeichnis-/Dateiidentität vor jedem publizierten Schreib-/Rollbackschritt; Junction-/Symlink-Prüfung unverändert am Namen plus handle-relative Wiederprüfung. | Sinnvoll als begrenztes Folgeprojekt, nicht als stille Änderung dieser Phase. |
| C – Vollständige native Dateisystemarchitektur | Windows Handles, POSIX `openat`/`renameat`, Verzeichnisdeskriptoren, handle-bound replacement/rollback. | Höchste Sicherheitsgarantie, aber hoher Portabilitäts-, Wartungs- und PureBasic-Aufwand. |

**Empfehlung:** Option A mit dokumentierter Nutzungseinschränkung beibehalten,
bis eine ausdrückliche Benutzerentscheidung für Option B oder C vorliegt.
Kein stiller Wechsel zu einer stärkeren Implementierung und kein
Sicherheitsrisiko stellvertretend akzeptieren.

## Nachtrag: Phase 6.5 – Schutz vor fremden JSON-Zielen

Stand: 01.12.2026. Diese Änderung wurde ohne GUI-Automatisierung, Browser-
Installation, IDE-Konfigurationsänderung oder Schreibzugriff auf persönliche
Konfigurationsdateien umgesetzt. Die Version bleibt 0.6.0.

### Neu durchgeführte Prüfungen

| Test-ID | Umgebung | Erwartetes Ergebnis | Tatsächliches Ergebnis und Nachweis | Bewertung |
|---|---|---|---|---|
| P6.5-COMPILE-01 | Windows x64, PureBasic 6.41 x64 | Builder und Manager kompilieren mit `/XP`. | Beide Programme wurden in einem externen temporären Ausgabeordner kompiliert; `PWA-Builder.exe --version` meldete `0.6.0`. | PASS |
| P6.5-GUARD-01 | Isolierter `%TEMP%`-Ordner, synthetische JSON- und Binärdateien | Nur erkannte PWA-Projekte dürfen ersetzt werden; abgelehnte Ziele bleiben bytegleich. | `Source/Tests/Phase65-SaveGuard.ps1` bestand. Geprüft wurden neue und Legacy-Projekte, Unicode-/Leerzeichenpfad, fremde JSON-Dateien, gleiche `.pwa.json`-Endung, leer, beschädigt, zukünftige Version, Binärdatei und Verzeichnis. SHA-256-Prüfungen bestätigten die Unverändertheit aller abgelehnten Ziele. | PASS |
| P6.5-LEGACY-01 | Derselbe isolierte Testordner | Bestehende Legacy-Konfigurationen bleiben nutzbar und erhalten beim Speichern den Marker. | Eine synthetische `schemaVersion: 1`-Konfiguration wurde akzeptiert und nach dem Speichern mit `format` und `formatVersion` ausgegeben. | PASS |
| P6.5-REG-01 | Windows x64, Builder gegen isolierten Export | Bestehende CLI-Funktionen bleiben unverändert. | Der neu hinzugefügte Guard-Test und die Compilerprüfung bestanden. Der Phase-1-Smoke-Lauf mit dem verfügbaren Minimal-/Status-Fixture stoppte bereits an der bestehenden SpiderBasic-Export-Erkennung; daraus wird kein neuer Produktfehler abgeleitet. | PARTIAL |
| P6.5-RACE-01 | Windows x64 | Ein zwischen Prüfung und Veröffentlichung angelegtes Ziel darf nicht ersetzt werden. | Die Implementierung prüft das Ziel unmittelbar vor Veröffentlichung erneut und verwendet beim Neuziel `MoveFileEx_()` ohne Replace-Flag. Ein kontrollierter konkurrierender Prozess wurde nicht ausgeführt. | NOT TESTED |
| P6.5-PACKAGE-01 | Windows x64, externe temporäre Release-Ausgabe | Geänderte 0.6.0-Dateien werden außerhalb des Projekts paketiert und unabhängig geprüft. | Beide Archive wurden nach dem letzten Report-Fix neu erstellt und unabhängig extrahiert, auf Inhalt und SHA-256 geprüft, mit `/XP` kompiliert und durch PureBasic-Modulprobe sowie drei SpiderBasic-Beispielkompilierungen verifiziert. Die finalen Werte stehen in der externen `SHA256SUMS.txt`; der Bericht selbst enthält bewusst keine selbstreferenzielle Hashkopie. | PASS |

### Implementierte Schutzmaßnahmen

`Configuration::IsProjectFile()` und die zentrale Validierung prüfen die
Struktur statt nur die Dateiendung. Neue Projekte erhalten einen eindeutigen
Formatmarker. `Configuration::Save()` validiert vorhandene Ziele, erstellt
die Ausgabe außerhalb des Zielnamens, vergleicht vor dem Ersetzen den
SHA-256-Fingerprint und verwirft temporäre Dateien bei Fehlern. Neue Ziele
werden ohne Ersetzungsflag veröffentlicht; bestehende erkannte Projekte
werden weiterhin atomar ersetzt. Diese Maßnahmen reduzieren lokale
Fehlbedienungs- und Race-Risiken, sind aber keine vollständige Garantie gegen
einen privilegierten oder gleichzeitig verändernden Prozess.

### Unabhängige Sicherheitsprüfung

Die unabhängige Prüfung nach der Implementierung fand lesend statt. Der
Formatmarker-Befund wurde behoben: markierte Dateien müssen jetzt zusätzlich
`schemaVersion = 1` enthalten. Zwei verbleibende Befunde betreffen
weitergehende, bisher nicht freigegebene Härtung der PWA-Ausgabe und der
temporären Dateierstellung:

| # | Severity | File | Lines | Vulnerability | Confidence |
|---|----------|------|-------|---------------|------------|
| 1 | 🟡 MEDIUM | `Builder/PWA-Core.pbi` | 4730-4785 | Die PWA-Publikation validiert vorhandene Manifest-/Script-Dateien vor dem Staging, bindet diese Prüfung aber nicht an eine erneute Identitätsprüfung unmittelbar vor den Ersetzungen. | 8/10 |
| 2 | 🟡 MEDIUM | `Builder/PWA-Core.pbi` | 1232-1240 | Der Konfigurations-Temporärname wird kollisionsgeprüft, aber die anschließende Erstellung ist nicht vollständig exklusiv gegen einen gleichzeitig eingeschleusten Reparse-Point abgesichert. | 8/10 |

Diese beiden Befunde wurden nicht als zusätzliche Phase-6.5-Funktion umgesetzt,
weil sie die allgemeine Asset-Publikation beziehungsweise native
Dateideskriptor-/No-follow-Mechanismen erweitern würden. Sie sind vor einer
stärkeren lokalen Angreifermodellierung erneut zu entscheiden. Der behobene
Formatmarker-Befund ist in der Regression `P6.5-GUARD-01` enthalten.

### Noch offene technische Grenzen

Die POSIX-Hardlink-Veröffentlichung wurde mangels verfügbarer PureBasic-
Toolchain auf Linux/macOS nicht nativ kompiliert. Ein echter kontrollierter
Race-Test, ein reproduzierbarer Betriebssystem-Schreibfehler und eine
Junction-/Reparse-Point-Abnahme bleiben offen. Die historische
0.6.0-Installationsabnahme bleibt für diesen alten Prüfstand offen; die spätere
1.0.0-Installation/Offline-/Update-Abnahme ist separat in Phase 7.1 als PASS
bestätigt. GUI-, IDE- und Rechteklärungsblocker bleiben unverändert.

## Nachtrag: Fortsetzung der tatsächlichen Abnahmen

Stand: 01.12.2026. Vor dieser Fortsetzung enthielten
`PROJECT_STATUS.md` und dieser Bericht keine neuen Prüfnachweise nach der
URL-/Ressourcenkorrektur. Die folgenden Resultate wurden in dieser Fortsetzung
neu erhoben. Frühere Nachweise werden als solche gekennzeichnet und nicht als
neue Abnahmen ausgegeben.

### Neu durchgeführte Prüfungen

Umgebung: Windows x64, PureBasic 6.41 x64, SpiderBasic 4.00, Microsoft Edge
158.0.4370.45. Für Browserprüfungen wurden ein isolierter Edge-Kontext und
lokale Testexports verwendet. Node.js v24.18.0, `playwright-core` 1.65.1
(Apache-2.0) und Python 3.13.14 waren Testwerkzeuge, keine Bestandteile der
Toolkit-Pakete.

| Test-ID | Erwartung | Tatsächliches Ergebnis und Nachweis | Bewertung |
|---|---|---|---|
| P6-BASE-01 | Vorhandene Prüfnachweise seit der URL-Korrektur identifizieren. | In den aktuellen Status- und Testberichten waren keine danach erzeugten Abnahmen dokumentiert. Die nachfolgenden Einträge sind die neuen Nachweise dieser Fortsetzung. | PASS |
| P6-STATUS-01 | Ein realer SpiderBasic-Export wird online und nach einem Offline-Reload funktionsfähig dargestellt; Statuswerte sind nachvollziehbar. | Der kompilierte `Demo/Status.sb`-Export wurde in Edge geladen und offline neu geladen. Die SpiderBasic-Oberfläche blieb sichtbar; der Bridge-Status meldete `supported=true`, `offlineReady=true`, `online=false`, Version `0.6.0` und `installed=false`. Im erfolgreichen Offline-Lauf wurden keine fehlgeschlagenen Netzwerkanfragen erfasst. | PASS für Laden, Offline-Reload und Statusanzeige; dies ist keine Installationsabnahme. |
| P6-INSTALL-01 | Die PWA wird in Edge tatsächlich installiert, standalone gestartet, geschlossen und offline wieder gestartet; Funktionen, Update und persistierte Testdaten bleiben erhalten. | Nicht durchgeführt. Der beobachtete Status `installed=false` bestätigt, dass die getestete Sitzung keine installierte App war. | NOT TESTED |
| P6-UPDATE-01 | Ein abgelehntes Update verändert die aktive Version nicht; erfolgreicher Updateablauf räumt den alten Cache auf und erhält persistierte Daten. | Der Edge-Test mit realem Status-Export bestand erneut: fehlerhafter Kandidat und Mehrtab-Ablehnung ließen den bisherigen Controller bestehen; der gültige Update-/Reload-Ablauf bereinigte den alten Cache und erhielt den IndexedDB-Sentinel. Der gesonderte SQLite-Test bleibt der frühere Nachweis aus dem vorangegangenen Nachtrag. | PASS |
| P6-STORAGE-01 | Ein `QuotaExceededError` während Precache entfernt den Teilcache und erhält die bisherige Cacheversion. | `Source/Tests/Phase6-Worker.js` simuliert den benannten Quota-Fehler. Nach Korrektur der Assertion für einen von einem vorherigen Szenario angelegten Runtime-Cache bestand der Test: Teilcache entfernt, alte Version vorhanden, fehlgeschlagene Version abwesend. | PASS (synthetische Simulation) |
| P6-STORAGE-02 | Reale Speicherknappheit beim Update lässt die bisherige Anwendung und persistierte Daten intakt. | Frühere isolierte Edge-Prüfung mit gemeldeter 512-Byte-Quota: der Updatekandidat wurde redundant, bisheriger Controller/Cache und IndexedDB-Sentinel blieben erhalten. Der Fehlername `QuotaExceededError` wurde in diesem Browserlauf nicht separat aufgezeichnet. | PARTIAL |
| P6-STORAGE-03 | Kontrollierte Speicherknappheit verhindert bereits beim ersten Installations-Precache die vollständige Cache-Erstellung. | Der Versuch, die Quota eines frischen Edge-Kontexts zu überschreiben, änderte die gemessene Browserquota nicht (weiterhin etwa 10 GiB). Ein echter Erstinstallations-Quota-Fehler wurde daher nicht ausgelöst. | NOT TESTED |
| P6-MANAGER-01 | Tabwechsel zeigen Icons- und Offline-Einstellungen; ein vollständiger GUI-Ablauf ist möglich. | Im getesteten, bereits bereitgestellten Manager wechselte beim Anklicken von „Icons“ und „Offline“ zwar der Auswahlzustand, der sichtbare Inhalt blieb jedoch „General“. Projekt anlegen und speichern gelang; das erneute Laden scheiterte zunächst an einem Manager-generierten absoluten Pfad mit `/` und abschließendem `/`. Der Tab-Befund stammt nicht aus der nach der Pfadkorrektur frisch kompilierten GUI. | FAIL für den beobachteten Tabwechsel des getesteten Builds; aktueller Build muss manuell erneut geprüft werden. Vollständige GUI-Abnahme offen. |
| P6-PATH-01 | Eine vom Manager gespeicherte Konfiguration mit absolutem Windows-Ausgabepfad und abschließendem Trenner wird vom Builder korrekt gelesen. | Fehler reproduziert: `C:/.../` wurde als relativer Pfad behandelt. `Configuration::Load` erkennt nun beide Windows-Trennzeichen und prüft das Verzeichnis ohne abschließenden Trenner. Die geänderte Phase-4-Regression und Builder-Validierung der gespeicherten Konfiguration bestanden; die Regression umfasst gültige synthetische Icons. | PASS |
| P6-REG-01 | Relevante Ressourcenerkennung, Core-Regressionen, Wiederholungslauf und SpiderBasic-Beispiele bleiben funktionsfähig. | Phase 3 bestand erneut mit realen Bridge- und SQLite-Exports; Phase 4 bestand mit dem Manager-typischen `C:/.../`-Pfad; Phase-1-Smoke/Wiederholung bestand mit dem realen Bridge-Export. SpiderBasic 4.00 kompilierte Status, Install und Update. | PASS |
| P6-STATUS-FIXTURE-01 | Der Phase-1-Smoke-Test funktioniert unverändert mit dem Status-Export. | Dieser Lauf meldete `spiderbasic/init.js` als fehlend. Der Status-Export enthält den Runtime-Einstieg dagegen unter `spiderbasic/libraries/javascript/init.js`; genau diese Pfade waren im erfolgreichen Status-Browserlauf vorhanden. Der Smoke-Test verwendet damit eine nicht passende Verzeichnisannahme für diesen Export. Daraus wird weder ein bestätigter Produktfehler noch ein bestandener Status-Smoke-Test abgeleitet. | PARTIAL; Test-Fixture-Annahme zu untersuchen |
| P6-IDE-01 | Tatsächliche IDE-Platzhalter, Parameter, Arbeitsverzeichnis und Werkzeugaufruf in SpiderBasic 4.00 prüfen. | Nicht durchgeführt. Die IDE blieb unverändert; es wurden keine globalen Einstellungen geöffnet oder geändert. | NOT TESTED |
| P6-NATIVE-01 | Linux/macOS nativ kompilieren und ausführen oder fehlende Testumgebung belegen. | WSL Ubuntu 24.04.5 war vorhanden, jedoch ohne PureBasic-/SpiderBasic-Compiler und ohne Xvfb. Eine macOS-Umgebung war nicht verfügbar. Quelltextbedingungen ersetzen weder native Kompilierung noch Funktionsprüfung. | NOT TESTED |
| P6-RIGHTS-01 | Weitergaberelevante Komponenten und Bedingungen für die veröffentlichten Pakete vollständig zuordnen. | Die folgende Inventur grenzt im Paket enthaltene Ressourcen von bloßen Testwerkzeugen und extern erzeugten SpiderBasic-Exports ab. Die Lizenz-/Runtime-Frage zu kompilierten PureBasic-Programmen und die genaue Rechtekette der WebUI-Vorlagenressourcen bleiben ungeklärt. | PARTIAL; Veröffentlichungsblocker bis zur Klärung |
| P6-PACKAGE-01 | Geänderte Produktquelle und Nachweise in Version 0.6.0 paketieren; Hashes, Inhalte und Compilergebnisse unabhängig prüfen. | `Build-Release.ps1` erzeugte beide Pakete unter `C:\Users\Thors\Documents\Entwicklung\SpiderBasic-PWA-Toolkit-Release-0.6.0-Phase6-Acceptance-2026-12-01`. Die unabhängige Prüfung beider Archive bestand: SHA-256 und Paketinhalt, `/XP`-Kompilierung von Builder und Manager, Builder-Version `0.6.0`, Ausführung der PureBasic-Modulprobe sowie Kompilierung der drei SpiderBasic-Beispiele; das Source-Paket kompilierte zusätzlich die drei Phase-5-Beispiele. Die 225 HTML-Dokumentationsdateien sind byte-identisch; im User-Paket fehlen Entwicklungsunterlagen und in beiden Paketen `node_modules`. Ein erster paralleler Prüflauf meldete einmalig `undefined symbol: WinMain` für den Manager aus dem Source-Paket; die anschließende serielle Prüfung beider Archive bestand vollständig, ein reproduzierbarer Paket-/Quellfehler liegt nicht vor. | PASS |

### Nebenbefund aus dem lokalen Testserver-Protokoll

Die vollständige Protokolldatei des lokalen Testservers enthielt als einzige
HTTP-Fehler 12 Anfragen nach `/favicon.ico` (404) und drei absichtlich
fehlgeschlagene Anfragen nach `/quota-preflight-not-a-file` (404) zur Prüfung
einer nicht vorhandenen Ressource. Für andere App-Ressourcen wurden in diesem
Protokoll keine 4xx-/5xx-Antworten gefunden. Die Status-Oberfläche wurde
erfolgreich gerendert. Der optionale Favicon-Aufruf ist kein Nachweis eines
fehlgeschlagenen PWA-Precache-Eintrags; er bleibt als nicht blockierender
Hinweis dokumentiert.

### Fremdkomponenten und Rechteinventur

Gegenstand ist der Inhalt des regulären 0.6.0-Pakets und des erweiterten
Source-Pakets. SpiderBasic-WebApp-Exports sind davon zu unterscheiden: sie
werden für konkrete Anwendungen separat erzeugt und sind nicht Bestandteil
dieser Toolkit-Pakete.

| Komponente/Ressource | Version und Herkunft | Betroffene Paketdateien | Lizenz und Weitergabebedingungen | Offene Frage |
|---|---|---|---|---|
| Toolkit-Quellcode und Programme | SpiderBasic PWA Toolkit 0.6.0; Projektquellen | `Builder/`, `PWA.sbi`, Beispiele, README- und Lizenzdateien; kompilierte Programme im User-Paket | Projektlizenz SBML 1.0; Lizenzdateien und Hinweise beibehalten. Die Bedingungen verbieten den Weiterverkauf als eigenständiges Modul/Tool ohne Erlaubnis. | Kein Drittkomponenteneintrag. Distribution muss die enthaltenen SBML-Hinweise unverändert mitführen. |
| WebUI-abgeleitete Dokumentationsressourcen | WebUI-Dokumentationsvorlage 1.0.1; Projekt enthält angepasste HTML-, CSS- und JavaScript-Ressourcen | `Documentation/`; im Source-Paket zusätzlich `Source/Documentation-Sources/Reference-Assets/` | WFUL-Lizenzdatei ist jeweils Teil der Dokumentation/Referenzressourcen. Lizenz- und Urheberhinweise erhalten und Änderungen nachvollziehbar halten. | Herkunft und Rechtekette der bereitgestellten ZIP-Datei sowie die genaue Anwendbarkeit der WFUL auf jede übernommene Ressource sind vor externer Veröffentlichung rechtlich zu bestätigen. |
| PureBasic Compiler | PureBasic 6.41 x64; Fantaisie Software; nur lokal für Build/Tests genutzt | Compiler selbst nicht im Paket; User-Paket enthält `PWA-Builder.exe` und `PWA-Manager.exe`, Source-Paket zusätzlich `.pb`/`.pbi` | Compiler nicht mitgeliefert. Weitergabebedingungen möglicher statisch eingebundener Runtime-Bestandteile wurden mit dem lokalen Compilervertrag nicht abschließend belegt. | **Offener Rechteblocker:** Herstellerbedingungen für Runtime-Code in beiden kompilierten Programmen schriftlich verifizieren. |
| SpiderBasic Compiler und Runtime | SpiderBasic 4.00; Fantaisie Software; Compiler lokal für Tests | Compiler und installierte Runtime nicht in Toolkit-Paketen; die drei `.sb`-Beispiele sind Quelltext | Compiler nicht mitgeliefert. Die bei einem SpiderBasic-Export entstehenden Runtime-/Bibliotheksdateien sind nicht Teil der Toolkit-Veröffentlichung und müssen für jede konkrete App separat lizenziert/aufgeführt werden. | Für die Toolkit-Pakete kein gebündeltes Runtime-Inventar; für einzelne App-Exports gilt deren eigene Rechteprüfung. |
| Node.js und `playwright-core` | Node.js 24.18.0; `playwright-core` 1.65.1; Testumgebung | Nicht mitgeliefert. Source-Testskripte können Playwright als externe Voraussetzung verwenden; kein `node_modules` im Paket. | Node.js MIT; `playwright-core` Apache-2.0. Keine Weitergabe dieser Pakete durch das Toolkit-Release. | Kein Paket-Rechteblocker; bei lokaler Installation die jeweiligen Lizenzdateien beachten. |
| Python | Python 3.13.14; lokales Dokumentations-/Testwerkzeug | Python nicht mitgeliefert; `.py`-Skripte im Source-Paket | Interpreter nicht mitgeliefert. | Kein Paket-Rechteblocker. |
| Microsoft Edge / Windows-Systemkomponenten | Edge 158.0.4370.45 und Windows x64 als Testplattform | Nicht mitgeliefert; die Programme nutzen Plattform-APIs | Proprietäre Betriebssystem-/Browserkomponenten; keine Dateien daraus werden weitergegeben. | Keine Kompatibilitäts- oder Weitergabeaussage über die getestete Umgebung hinaus. |
| SpiderBasic-Runtime-Ressourcen und weitere Bibliotheken eines Exports | Vom konkreten SpiderBasic-Export und dessen installierter Umgebung abhängig; keine feste Toolkit-Version | Nicht im Toolkit-Paket; befinden sich nur in separat erzeugten App-Exports | Toolkit-Hinweise ersetzen nicht die Lizenzhinweise der jeweiligen Runtime-/Bibliotheksdateien. | Vor Weitergabe jeder erzeugten PWA ist die konkrete Exportdateiliste samt Lizenzhinweisen zu prüfen. |

Damit ist die Rechteklärung **nicht abgeschlossen**. Insbesondere wird weder
für die in den Builder/Manager-Binärdateien enthaltene PureBasic-Runtime noch
für sämtliche WebUI-Vorlagenressourcen eine abschließende Weitergabeerlaubnis
behauptet. Beide Punkte bleiben Veröffentlichungsblocker, bis die
Vertrags-/Lizenztexte und die Herkunft der ZIP-Ressourcen dokumentiert sind.

### Erforderliche manuelle Abnahmen und Nachweise

Für alle folgenden Schritte ausschließlich eine neue Edge-Profile-Instanz
und temporäre Testdaten verwenden. Keine globalen SpiderBasic-IDE-Einstellungen
ohne gesonderte Genehmigung ändern.

#### P6-INSTALL-01 – Installation und Offline-Neustart

* **Zu startende Programme:** PureBasic-Builder/Manager aus dem neu gebauten
  0.6.0-Paket und Microsoft Edge 158.0.4370.45.
* **Zu ladende Datei:** `Demo/Status.sb`; zugehörige Ausgangskonfiguration
  `Demo/Status.config.json`.
* **Einstellungen:** In Edge ein separates Profil mit eigenem
  `%TEMP%\PWA-Phase6-Edge-Isolated`-Profilverzeichnis verwenden. Den Export und
  PWA-Ausgabeordner in einem neuen temporären Projektverzeichnis halten. Den
  Status-Export lokal auf `127.0.0.1` bereitstellen; keine öffentliche
  Netzwerkfreigabe verwenden.
* **Schritte:** Status-Demo mit SpiderBasic 4.00 in das temporäre Exportziel
  kompilieren; die Projektkonfiguration im Manager auf diesen Export und den
  temporären Ausgabeordner setzen; PWA erstellen. Die Startseite im isolierten
  Edge-Profil öffnen und über Edge als App installieren. App schließen,
  lokalen Webserver stoppen und die installierte App über ihr App-Menü erneut
  starten. Danach die App mit laufendem lokalen Server aktualisieren und die
  Cacheversion vergleichen. Für Persistenz im DevTools-Konsolenbereich
  ausschließlich einen synthetischen IndexedDB-Wert mit Datenbank
  `PWA-Phase6-Manual`, Store `kv`, Schlüssel `sentinel` und Wert
  `phase6-sentinel` schreiben; nach App-Neustart und Update auslesen.
* **Erwartung/Nachweis:** Standalone-Fenster und Statusanzeige belegen
  tatsächliche Installation; bei abgeschaltetem lokalen Server rendert die
  gecachte SpiderBasic-Oberfläche erneut. Statuswerte `supported`,
  `offlineReady`, `online`, `installed`, App- und Cacheversion sowie der
  IndexedDB-Wert vor/nach Update protokollieren. Edge-Profilname, Uhrzeit und
  Screenshots von Installation, Standalone-Start, Offline-Neustart und
  erhaltenem Sentinel beilegen.

#### P6-MANAGER-01 – Vollständiger GUI-Ablauf

* **Zu startendes Programm:** frisch gebautes `PWA-Manager.exe` aus dem
  0.6.0-Paket; dazu bei Bedarf `PWA-Builder.exe` aus demselben Paket.
* **Zu ladende Dateien:** `Demo/Status.sb` und
  `Demo/Status.config.json`; Projektkonfiguration und Testexport außerhalb
  des Repositorys ablegen.
* **Schritte:** Neues Projekt für den temporären Export anlegen; speichern,
  Manager schließen, dieselbe Konfiguration erneut öffnen. Die Tabs General,
  Icons, Resources und Offline einzeln öffnen und jeweils sichtbare
  Einstellungen prüfen. Mit temporären Icondateien konfigurieren, eine
  synthetische Ressource hinzufügen/entfernen, Offline-Optionen ändern,
  Diagnose ausführen und PWA erstellen. Danach den SpiderBasic-Export erneut
  in dasselbe temporäre Exportziel kompilieren, erneut diagnostizieren und
  aktualisieren.
* **Erwartung/Nachweis:** Jeder Tab zeigt den zugehörigen Inhalt; Speichern
  und Wiederöffnen erhält alle Werte; Diagnose nennt keine unbeabsichtigten
  fehlenden Ressourcen; Build und erneuter Export aktualisieren die PWA.
  Bildschirmaufzeichnungen/Screenshots je Tab, gespeicherte Testkonfiguration,
  Diagnosebericht und Exit-/Build-Ergebnis sichern. Den bereits beobachteten
  Tabfehler ausdrücklich gegen den frisch gebauten Manager wiederholen.

#### P6-IDE-01 – SpiderBasic-IDE

* **Zu startendes Programm:** installierte SpiderBasic-4.00-IDE.
* **Zu ladende Datei:** `Demo/Status.sb`.
* **Einstellungen/Schritte:** Zunächst das External-Tools-Dialogfenster nur
  lesend öffnen. Verfügbare Platzhalter, Parameterfelder und
  Arbeitsverzeichnis dokumentieren. Einen tatsächlichen Werkzeugaufruf mit
  temporärem Export erst nach ausdrücklicher Genehmigung einer temporären
  IDE-Werkzeugdefinition durchführen; danach diese Definition wieder
  entfernen.
* **Erwartung/Nachweis:** Platzhalter und Parameter werden von der IDE
  unverändert an den Builder/Manager übergeben; Arbeitsverzeichnis und
  Exportpfad sind korrekt. Screenshot der unveränderten Konfiguration und
  Protokoll des erfolgreichen Tool-Aufrufs; keine Änderungen an globalen
  Einstellungen ohne Genehmigung.

Phase 6 bleibt **PARTIAL**, bis Installation, aktualisierte Manager-GUI,
IDE-Aufruf, echte Erstinstallations-Speicherknappheit und die genannten
Rechtefragen geklärt sind. Es wird keine neue Entwicklungsphase begonnen.

## Nachtrag: URL-Parameter und lokale Ressourcenreferenzen

Die frühere Phase-3-Angabe, dass `app.js?t=...` nicht erkannt werde, ist mit
diesem Nachtrag korrigiert. Auf Windows verglich die Ressourcenauflösung einen
mit `/` abgeschlossenen Exportpfad mit dem von `GetFullPathName` gelieferten
Pfad mit `\`. Dadurch wurden lokale Referenzen beim Scope-Präfixvergleich
verworfen. Zusätzlich akzeptierte der Parser nur `?t=<Ziffern>`, und der
Worker entfernte Query-Strings vor dem Cachevergleich.

Die Auflösung trennt nun den lokalen Dateipfad von der Browser-Request-URL.
Query-Strings werden für statisch erkannte lokale Referenzen erhalten und als
eigene Precache-Schlüssel in die Cache-Version einbezogen; Fragmente werden
entfernt, da sie nicht Teil einer HTTP-Anfrage sind. Gültige UTF-8-percent-
kodierte Pfade und wörtliche Pluszeichen werden aufgelöst. Kodierte
Pfadtrenner, mehrdeutige Pfadsegmente, Steuerzeichen, überlange Referenzen und
Pfade außerhalb des Export-Scope werden abgelehnt. Der Runtime-Cache akzeptiert
weiterhin keine URL-Requests mit Query-String. Öffentliche Schnittstellen,
Anwendungslogik und Version 0.6.0 blieben unverändert.

* `Builder/PWA-Core.pbi` verwaltet physische Ressourcen und die zugehörigen
  Request-URLs getrennt. Der Diagnosebericht weist `requestUrls` zusätzlich
  zum physischen `path` aus. Die Precache-Liste enthält den bisherigen
  pfadbezogenen Eintrag und jede erkannte Query-Variante; Dateiinhalt und
  Request-URL fließen in die Cache-Version ein.
* `Source/Templates/phase1-worker.js` vergleicht angeforderte URLs mit den
  vollständigen Precache-URLs. Es wird kein globales `ignoreSearch` verwendet.
  Die eingebettete Vorlage wurde aus der kanonischen Datei aktualisiert.
* Der reale SpiderBasic-4.00-Export referenzierte
  `app.js?t=1796132120`. Der Diagnosebericht enthält jetzt `app.js` samt
  `./app.js?t=1796132120`; der erzeugte Worker enthält beide eindeutig
  getrennten Request-URLs.
* Die erweiterten Phase-3-Regressionen mit realen Bridge- und SQLite-Exports
  bestanden: Query-Varianten und Duplikate, Fragmente, UTF-8/percent-kodierte
  Unicode- und Leerzeichenpfade, Pluszeichen, fehlende Ressourcen mit Query,
  Traversal- und kodierte Separatorversuche sowie Cache-Versionierung nach
  URL- und Inhaltsänderungen.
* Phase-1-Smoke-/Wiederholungstests und Phase-4-Core-Test bestanden erneut.
  SpiderBasic 4.00 kompilierte Status, Install und Update. Der Edge-Test der
  Worker-Vorlage bestätigte exakte Query-Cachetreffer offline, Ablehnung
  unbekannter Query-Varianten, kodierte Pfade und die bestehenden
  Runtime-Cache-Grenzen. Ein separater Status-Export bestand den
  Edge-Updateablauf einschließlich Mehrtab-Ablehnung, Cachebereinigung und
  IndexedDB-Erhalt.
* Die zweisprachige Ressourcendokumentation wurde ergänzt. Generierung und
  Referenzprüfung bestätigten 221 HTML-Seiten, 7.082 lokale Links,
  Sprachpaare und reproduzierbare Ausgabe.
* Beide aktualisierten 0.6.0-ZIP-Pakete wurden anschließend unabhängig
  extrahiert und geprüft. Paketinhalt und SHA-256-Listen stimmten; Builder,
  Manager, PureBasic-Modulbeispiel und SpiderBasic-Beispiele kompilierten aus
  den entpackten Paketen. Die Anwenderdokumentation ist in beiden ZIPs mit
  identischen 225 Dateien enthalten.

Native POSIX-Compilerprüfungen wurden nicht durchgeführt. Die Installation,
vollständige Manager-GUI-Abnahme, ein echter IDE-Aufruf, reale
Speicherknappheit und Drittanbieterrechte bleiben offen. Daher bleibt die
Gesamtbewertung **PARTIAL**; dieser Nachtrag ist Bestandteil der laufenden
Phase 6 und ändert weder Versionsnummer noch Abgrenzung.

## Nachtrag: endgültiges Root-Layout und Paketprüfung

Dieser Nachtrag ersetzt die früheren Aussagen zur aktiven Source-/Development-/
Dist-Struktur. `Builder/`, `PWA.sbi`, `Demo/` und `Documentation/` im
Projektstamm sind die gepflegten Produktquellen. `Source/` enthält
Dokumentationsquellen und Referenzassets, Vorlagen, Build- und Testskripte,
Entwicklungsstandards und aktuelle Berichte. Vorherige Entwicklungsstände und
Paketierungsausgaben sind außerhalb des aktiven Projekts im Archiv erhalten;
Bestandszahlen und Pfade stehen im [Source-Cleanup-Bericht](Source-Cleanup.md).

* Der Release-Build erzeugte `SpiderBasic-PWA-0.6.0.zip` und
  `SpiderBasic-PWA-0.6.0-Source.zip` außerhalb des Projekts. SHA-256-Listen,
  Inhaltsprüfungen und unabhängige Entpackungen bestanden. Das reguläre Paket
  enthält keine Entwicklungsunterlagen; die Anwenderdokumentation ist in
  beiden Paketen identisch.
* PureBasic 6.41 x64 kompilierte Builder, Manager und Modulprobe aus beiden
  unabhängig entpackten Paketen; die Modulprobe lief. SpiderBasic 4.00
  kompilierte die drei veröffentlichten Beispiele. Im Source-Paket wurden
  zusätzlich die drei Phase-5-Beispiele kompiliert.
* Dokumentationsgenerierung und Prüfung ergaben 221 HTML-Seiten und 7.082
  lokale Links. Der direkte `file://`-Browsercheck in Edge bestand für Suche,
  Sprachwechsel, Befehlsnavigation, Kopieren, Syntaxhervorhebung,
  Light/Dark-Modus und responsive Navigation.
* Phase-1-Smoke-/Wiederholungstests und Phase-4-Core-Test bestanden mit realen
  SpiderBasic-Exporten. Die Phase-3-Ressourcenerkennung ist nicht bestanden:
  Bei einem echten Export wird `app.js?t=...` in der HTML-Einstiegsdatei
  verwendet, aber `app.js` fehlt im Diagnose-Ressourcenplan. Die
  Anwendungslogik blieb unverändert; die Regression ist daher als offen
  dokumentiert.
* Die technische Abnahme bleibt **PARTIAL**. PWA-Installation, vollständige
  interaktive GUI, echter IDE-Aufruf, tatsächliche Speicherknappheit und
  Hersteller-/Drittrechte sind nicht nachgewiesen.

## Nachtrag: ergänzende Browser-Abnahmen

* `Tests/Phase6-RuntimeBrowser.js` testete die tatsächliche Worker-Vorlage in
  Edge 158.0.4370.45 mit isoliertem Browserkontext und lokalem Testserver.
  Grenzwerte von zwei Einträgen und fünf deklarierten Bytes führten zur
  erwarteten Verdrängung. Nicht öffentliche, zu große, ausgeschlossene,
  parameterisierte und mit Credentials angeforderte Antworten sowie Antworten
  ohne `Content-Length` wurden nicht gespeichert. Offline funktionierte der
  Cache-Treffer; eine verdrängte Ressource war nicht verfügbar. Die Grenze
  beruht weiterhin auf dem angegebenen `Content-Length`, nicht auf einer
  unabhängig verifizierten Antwortgröße.
* `Tests/Phase6-Update.js --sqlite` prüfte einen echten SpiderBasic-SQLite-
  Export: Eine Datenbank mit dem Wert 314 wurde über die SQLite-Engine
  exportiert und explizit in IndexedDB gespeichert. Nach abgelehntem Update,
  Mehrtab-Ablehnung, erfolgreichem Update, Reload und Bereinigung des alten
  Scope-Caches wurde sie wieder geöffnet und der Wert ausgelesen. Dies ist
  keine automatische Persistenz der In-Memory-Datenbank und keine allgemeine
  Zusicherung für andere Speicherverfahren.
* Der bestehende Update-Test ohne `--sqlite` bestand ebenfalls mit einer
  kompilierten PWA-Modulprobe. Beide Test-Service-Worker wurden nach dem Lauf
  wiederhergestellt; die Testserver und Browserkontexte wurden geschlossen.
* Der erneut isoliert gestartete Manager zeigte beim automatisierten
  Tabwechsel weiterhin widersprüchliche Zugänglichkeits- und Bildschirm-
  darstellungen. Eine Ursache ist nicht nachgewiesen; eine vollständige
  interaktive Abnahme oder ein produktiver Fehler darf daraus nicht abgeleitet
  werden. Der Manager wurde wieder geschlossen.
* Die Installation und ein echter Aufruf über die SpiderBasic-IDE bleiben
  offen. Bestehende IDE-Einstellungen und persönliche Browserprofile wurden
  nicht verändert. Echte Speicherknappheit und Drittanbieterrechte bleiben
  ebenfalls offen. Die Bewertung bleibt **PARTIAL**.

## Nachtrag: Trennung von Anwender- und Entwicklungsdokumentation

* Das nachträglich bereitgestellte `Documentation.zip` wurde mit der gesicherten
  WebUI-1.0.1-Vorlage verglichen: alle 276 enthaltenen Dateien stimmen
  byteweise überein. Das WebUI-Projekt blieb unverändert.
* 46 vorhandene Markdown-, JSON- und Statusdateien wurden nach `Development`
  beziehungsweise `Development/Documentation-Sources` verschoben. Ihre
  SHA-256-Werte wurden unmittelbar nach dem Verschieben verglichen; anschließend
  wurden erforderliche interne Links und die Entwicklungsstandards angepasst.
  Historische Berichte bleiben erhalten.
* Das zweisprachige Anwenderhandbuch enthält neutrale Inhalte und unveränderte
  WebUI-Interaktionsmechanismen. Eine kontextbezogene Prüfung unterscheidet
  sachliche Anwendungsprüfungen, Installationsereignisse und geplante
  Asset-Ausgaben von Entwicklungsstatus und Testberichten. Die WFUL-Hinweise
  für übernommene Komponenten bleiben aus Lizenzgründen erhalten.
* Ein vorläufiges Anwender- und Quellpaket wurde unabhängig entpackt: die
  Anwenderdokumentation umfasst in beiden Paketen dieselben 223 Dateien;
  Entwicklungsnachweise sind nur im Quellpaket enthalten. Lizenzhinweise,
  Inhaltsprüfsummen und die unabhängige Kompilierung beider PureBasic-Programme
  bestanden. Die drei Beispiele unter `Examples/PWA` wurden mit SpiderBasic 4.00
  neu kompiliert. Das Anwenderhandbuch wurde ohne Entwicklungsdateien offline
  im Browser aufgerufen; Suche und Sprachwechsel funktionierten.
* Diese Dokumentationsüberarbeitung ersetzt keine technische Abnahme.
  PWA-Installation, vollständige GUI-Abnahme und tatsächlicher SpiderBasic-IDE-
  Aufruf bleiben offen. Frühere Testergebnisse und Einschränkungen stehen in
  den folgenden Abschnitten.

## Nachtrag: zweisprachige WebUI-Dokumentation

* Das [Offline-Handbuch](../../Documentation/index.html) umfasst Deutsch und Englisch mit je
  16 öffentlichen PWA-Befehlsseiten, 48 internen PureBasic-Befehlsseiten,
  13 internen Modulkapiteln, 34 PWA-Konstanten und Ereignissen sowie
  16 Toolkit-Anleitungen. Drei echte SpiderBasic-Beispiele und eine
  PureBasic-Modulprobe sind mit unverändertem Quelltext dokumentiert.
* Die lokal installierte WebUI-Dokumentation 1.0.1 wurde unverändert unter
  `Reference/WebUI-Documentation-1.0.1/Documentation` gesichert und mit dem
  Original byteweise verglichen. Das benannte `Documentation(1).zip` war
  nicht verfügbar; seine Identität mit dieser Kopie ist nicht nachgewiesen.
  Das WebUI-Projekt selbst wurde nicht verändert.
* Das Original-CSS ist bytegleich. Die HTML-Seiten basieren auf der tatsächlichen
  WebUI-Befehlsseite; angepasst wurden Inhalte, Navigation und Pfade für das
  Toolkit. Das WebUI-JavaScript wurde für beliebige Modulnamen, modulbezogene
  Suchindizes und sichere Darstellung von Basic-Quelltext und HTML-Sonderzeichen
  angepasst. Diese Änderungen sind in der Datei gekennzeichnet und stehen
  weiterhin unter WFUL; eigene Inhalte stehen unter SBML 1.0.
* Der frühere reine Markdown-HTML-Generator wurde durch den WebUI-basierten
  Dokumentationsbuild ersetzt. Deutsche interne Modulbeschreibungen bleiben
  Markdown-Quellen; englische Beschreibungen, Anleitungen und Referenzdaten
  liegen in JSON. Diese Anpassungen sind notwendig, weil der ursprüngliche
  WebUI-Generator und seine Daten an das WebUI-Modul gebunden sind.
* Automatische Prüfungen vergleichen Deklarationen und Werte mit `PWA.sbi`,
  überprüfen beide Sprachfassungen, lokale Links und Anker, Suchabdeckung,
  Beispieldateien und reproduzierbare Ausgabe. Ein isolierter Edge-Test über
  `file://` prüfte Navigation ab `Documentation/index.html`, Suche, direkten
  Sprachwechsel, Kopieren, Hell-/Dunkelmodus, mobiles Menü und sichere
  Syntaxhervorhebung. Original- und Toolkit-Befehlsseiten wurden visuell und
  anhand berechneter Stile verglichen. Alle drei SpiderBasic-Beispiele wurden
  erneut mit SpiderBasic 4.00 kompiliert; die PureBasic-Modulprobe wurde mit
  PureBasic 6.41 x64 und `/XP` kompiliert und ausgeführt.
* Ein vorläufiges Anwender- und Quellpaket wurde unabhängig entpackt: Inhalt,
  Lizenzhinweise und SHA-256-Listen bestanden; Builder und Manager wurden aus
  beiden Paketen mit `/XP` neu kompiliert. Der Dokumentationsbuild und seine
  Referenzprüfung bestanden auch aus dem entpackten Quellpaket. Diese
  Dokumentationsprüfung ersetzt keine technischen PWA-, GUI- oder IDE-Abnahmen.
  Aktualisierte Pakete mit dem endgültigen Dokumentationsstand werden getrennt
  unter `Dist/Release-0.6.0-Docs-Final` bereitgestellt; die früheren Pakete bleiben
  unverändert.

## Nachtrag: SBML 1.0

* Die vollständige WebUI Free Use License (WFUL) 1.0 wurde gelesen. Private, schulische und kommerzielle Nutzung, Anwendungen und Dienstleistungen, kostenlose Weitergabe, Hinweis- und Änderungspflichten, vorbehaltene Rechte, Gewährleistung/Haftung und maßgebliche englische Sprache wurden als Grundlage übernommen.
* Gegenüber WFUL wurden Name und Geltungsbereich projektübergreifend auf eigene SpiderBasic-Module und zugehörige Entwicklungswerkzeuge einschließlich ausführbarer Formen angepasst. Das Verbot eigenständigen Verkaufs gilt ausdrücklich auch für Werkzeuge; die kommerzielle Entwicklung und der Verkauf eigener Anwendungen bleiben erlaubt. Das ist keine OSI-konforme Open-Source-Lizenz.
* Neue Dateien: maßgebliches englisches [LICENSE](../../LICENSE), informative Übersetzung [LICENSE-DE.md](../../LICENSE-DE.md) und getrennte [THIRD-PARTY-NOTICES.md](../../THIRD-PARTY-NOTICES.md). Eigene PureBasic-, SpiderBasic-, JavaScript-, PowerShell- und Python-Quellen sowie generierte HTML-/CSS-Dokumentation tragen SBML-Header. Der vorhandene Toolkit-Marker bleibt bei den JavaScript-Vorlagen das erste Token, damit bereits erzeugte Dateien weiterhin erkannt werden.
* Die Modulreferenzen, Bedienungsanleitungen, Entwicklungsstandards und Release-Paketierung enthalten Lizenzinformationen. Bei Verteilung einer Anwendung mit Toolkit-Bestandteilen müssen Anwender die erforderlichen Lizenzhinweise und eine Lizenzkopie selbst beilegen; der Builder ergänzt sie nicht automatisch.
* Das Anwender- und Quellpaket enthalten beide Lizenzfassungen und Drittanbieterhinweise samt SHA-256-Prüfsummen. Drittanbieterquellen wurden nicht umgelabelt. Die genaue Rechtslage zu Compiler-Laufzeitcode und weiteren verwendeten Fremdbestandteilen bleibt vor Weitergabe zu prüfen; SBML ersetzt keine Herstellerbedingungen.
* Nach den Headeränderungen bestanden Phase-1-Smoke (einschließlich wiederholter Builds), Phase-3-Ressourcenerkennung mit realen Bridge- und SQLite-Exporten, Phase-4-Core und der Worker-Test. Die drei Phase-5-Beispiele wurden mit SpiderBasic 4.00 kompiliert. Beide PureBasic-Programme wurden mit 6.41 x64 unabhängig aus jeweils entpacktem Anwender- und Quellpaket kompiliert und der Builder gestartet.
* Die Paketprüfungen kontrollieren Lizenzdateien, SHA-256-Listen, Quelltextheader, UTF-8-BOM und JavaScript-Erkennungsmarker. Die lokalen Links der 38 neu erzeugten HTML-Seiten wurden im Entwicklungsbaum und Anwenderpaket geprüft. Aus den Testbuilds erzeugte Registrierung und Service Worker behielten Marker und SBML-Header. Auch ein erneuter Build einer vor der SBML-Umstellung erzeugten PWA bestand. Die früher dokumentierten Browserergebnisse wurden nicht als neue Browserprüfung nach dieser Änderung ausgegeben.

## Nachtrag: Entwicklungsstandards

* PureBasic 6.41 x64 unterstützt `/XP`. Builder und Manager wurden mit `/XP /DPIAWARE` kompiliert; der Builder zusätzlich mit `--console`. Die Phase-0-Probe wurde mit `/XP --console` kompiliert und ausgeführt. Die IDE-Option `EnableXP` ist in beiden Hauptdateien und der Probe eingetragen.
* `PWA.sbi`, `PWA-Legacy.sbi`, die Module in `Builder/PWA-Core.pbi` und `PWA_Manager` besitzen englische Kurzreferenzen. Für diese Schnittstellen wurden Befehle und Konstanten automatisiert gegen die Deklarationen geprüft; öffentliche und interne Prozedurbereiche sind markiert. Auch die Bridge-Testprobe besitzt jetzt eine Kurzreferenz.
* Alle untersuchten `.pb`, `.pbi`, `.sb` und `.sbi` außerhalb der Release-Verzeichnisse besitzen UTF-8-BOM. Insbesondere wurden der Altstand, die Demo und die Phase-0-Proben umgestellt; JSON- und JavaScript-Dateien wurden nicht umkodiert.
* Die neue [Dokumentationsübersicht](../../Documentation/index.html) enthält Einführungs-, Installations-, Schnellstart-, Fehler- und Browserhinweise sowie Einzelreferenzen aller 13 PureBasic-Module und des aktuellen SpiderBasic-Moduls. Auch der alte PWA-Prototyp und die Bridge-Testprobe sind als Alt- beziehungsweise Teststand beschrieben. Die [Entwicklungsstandards](../DEVELOPMENT_STANDARDS.md) werden durch das Paketierungsskript in beide Pakete übernommen.
* Historischer Stand vor dem obigen Dokumentationsnachtrag: Das damalige
  HTML-Handbuch verwendete ein einfaches Layout ohne durchsuchbare
  Einzelbefehlsnavigation und ohne englische Sprachfassung.
* Der Releasekandidat wurde isoliert erstellt und unabhängig auf Inhalt, Prüfsummen und erneute Kompilierung geprüft; der Pakettest kompiliert und startet zusätzlich die PureBasic-Modulprobe. Die aktualisierten Pakete werden unter `Dist/Release-0.6.0` bereitgestellt.
* Zwischenzeitlich erschien im Entwicklungsbaum vorübergehend eine Datei mit
  der früher irrtümlich verwendeten Modul-Endung. Sie wurde nicht eingebunden
  oder paketiert und durch diese Arbeiten weder gelöscht noch überschrieben.
  Bei der Abschlussprüfung war sie nicht mehr vorhanden; ihre Herkunft und
  Entfernung wurden nicht ermittelt.
* Mit dem Kandidaten bestanden die Phase-1-, Phase-3- und Phase-4-Regressionen sowie die Worker-Simulation. Die drei Phase-5-Beispiele, die Alt-Demo und beide Phase-0-SpiderBasic-Proben wurden nach den Kommentar- und BOM-Änderungen erneut kompiliert. Die erzeugten Beispiele enthalten die erwarteten Umlaute. `--help`, `--version`, `--diagnose --report`, `--validate`, `--build --dry-run` und `--build` wurden mit einer gültigen Testkonfiguration erfolgreich ausgeführt; der Diagnosebericht ist gültiges JSON. Eine absichtlich veraltete Testkonfiguration wurde zuvor erwartungsgemäß abgelehnt.

Die Release- und unabhängigen Paketprüfungen verwenden PureBasic 6.41 x64 und folgende vollständige Aufrufmuster; `$package` bezeichnet jeweils die zu prüfende entpackte Paketwurzel, `$bin` das jeweilige Ausgabeverzeichnis und `$compiler` den lokalen Compilerpfad:

```powershell
& $compiler "$package\Builder\PWA-Builder.pb" /XP /DPIAWARE --console --output "$bin\PWA-Builder.exe"
& $compiler "$package\Builder\PWA-Manager.pb" /XP /DPIAWARE --output "$bin\PWA-Manager.exe"
& $compiler "$package\Examples\PureBasic\ModuleProbe.pb" /XP --console --output "$bin\ModuleProbe.exe"
& $compiler 'Tests\Phase00\PureBasicProbe.pb' /XP --console --output "$bin\PureBasicProbe.exe"
```

Die beiden letzten Proben wurden auch ausgeführt. Die Release-Builds kompilieren Builder und Manager aus der Paketkopie; die unabhängige Prüfung wiederholt dies in einem separaten Verzeichnis.

## Browserumgebung

Im zuvor wiederverwendeten Browserkontext scheiterten neue Abrufe mit `ERR_INTERNET_DISCONNECTED`, während PowerShell denselben Server mit HTTP 200 erreichte und `navigator.onLine` bereits wieder `true` meldete. Das Sitzungsprotokoll zeigt frühere `setOffline(true)`-Aufrufe und eine zwischenzeitliche Routing-Regel, die später entfernt wurde. Die genaue Ursache der fortbestehenden Blockade ist nicht nachgewiesen: Weder ein CDP-Override noch persistierte DevTools-Einstellungen oder Browser-Startparameter ließen sich als Ursache belegen.

Abhilfe: separater Edge-Prozess 158.0.4370.45 mit temporärem Playwright-Profil und neuem Kontext je Szenario. Der Preflight prüfte PowerShell-HTTP 200, eine eigene Testseite, Browser-Fetch und Netzwerkstatus, Navigation zum Export, den erwarteten Fehler einer nicht gecachten Anfrage bei Offline-Schaltung und einen erneuten HTTP-Abruf nach Online-Schaltung. Die Prüfanfragen gingen an einen eigenen zufälligen Port ohne Service-Worker-Kontrolle, mit `Cache-Control: no-store` und wechselnder URL. Ein fehlgeschlagener Preflight bricht den Lauf ab. Jeder Kontext wird auch bei Fehlern in `finally` online geschaltet und geschlossen; anschließend wird der Testbrowser geschlossen. Navigationen und Schritte sind zeitlich begrenzt. Es wurden weder persönliche Browserprofile noch globale Netzwerkeinstellungen oder Firewallregeln verändert.

## Ergebnisse der früheren Abnahme

| Prüfung | Ergebnis |
|---|---|
| PureBasic 6.41 x64: Builder und Manager aus gemeinsamer Quelle | PASS |
| Phase 1, 3 und 4: CLI-Regressionen, zwei echte Exporte und getrennte Projekte | PASS |
| SpiderBasic 4.00: drei Modulbeispiele kompilieren, UTF-8-Texte geprüft | PASS |
| Browser-Preflight und Offline-/Online-Wiederherstellung | PASS |
| Bridge online und nach vollständigem Offline-Reload: synchrone Werte und asynchrone Ereignisse | PASS |
| SQLite online und nach vollständigem Offline-Reload: SpiderBasic-Probe liefert 42; zusätzliche Offline-SQL-Abfragen liefern 84 | PASS |
| Modulprobe: Initialisierung, Offline-Bereitschaft, Online-/Offlineereignisse und vollständiger Offline-Reload | PASS |
| IndexedDB-Testwert nach Offline-Reload und nach Update samt Cachebereinigung | PASS; kein SQLite-Persistenztest |
| Zwei PWA-Scopes: getrennte Cache-Namen im selben Browserkontext | PASS; keine atomare Mehrfensterkoordination nachgewiesen |
| Kontrolliertes Update, Reload, Bereinigung alter Scope-Caches und Mehrtab-Ablehnung | PASS mit aktuellem Worker; `Event_UpdateApplied` zusätzlich im früheren Phase-6-Lauf beobachtet. Ein früherer erster Updateversuch meldete zunächst einen nicht abschließend geklärten Workerfehler |
| Runtime-Cache-Grenzen und Storage-Fehler | PASS als isolierte Worker-Simulation für deklarierte Größen, Anzahl und abgelehntes `caches.keys()`; keine reale Speicherknappheit geprüft |
| Fehlgeschlagenes Update | PASS: ungültiges Worker-Skript abgelehnt, bisheriger Controller blieb aktiv; anschließend gültiges Update erfolgreich |
| Echte PWA-Installation | Historisch OFFEN für den Phase-6/0.6.0-Prüfstand; später für App 1.0.0 durch den Benutzer in Phase 7.1 manuell PASS bestätigt |
| Manager-GUI | PARTIAL: Start, Konfiguration und Diagnose zuvor geprüft. Der automatisierte Tabwechsel zeigte widersprüchliche Zugänglichkeits-/Bildschirminhalte; vollständige interaktive Abnahme offen |
| Tatsächlicher Aufruf aus SpiderBasic 4.00 | OFFEN; keine globalen IDE-Einstellungen geändert |

Die Cache-Simulation berücksichtigt die vom Server angegebene `Content-Length`. Diese Angabe ist keine kryptografische Garantie für die tatsächliche Ressourcengröße. Die SQLite-Probe nutzt eine In-Memory-Datenbank; Persistenz von SQLite-Anwendungsdaten über Update und Cachebereinigung ist nicht getestet. Der Worker löscht nach Quellcodeprüfung nur eigene Cache-Storage-Caches, nicht IndexedDB; dies ersetzt keinen Persistenztest.

## Quellstand und Änderungen

* Das aktuelle SpiderBasic-Modul wurde von der früheren Endung `.sbm` nach `PWA.sbi` umbenannt; Modulname, öffentliche Schnittstellen und Dateibytes einschließlich UTF-8-BOM blieben unverändert. Die drei Phase-5-Beispiele und beide Releasepakete verwenden den neuen Namen.
* Die bereits vorhandene, inkompatible Prototypdatei wurde bytegleich als `PWA-Legacy.sbi` erhalten. `Demo.sb` verweist auf diesen Altstand. Alle drei Phase-5-Beispiele, die Demo und beide Phase-0-Proben wurden mit SpiderBasic 4.00 erneut zu JavaScript kompiliert. Phase-4-Core- und Worker-Regression bestanden ebenfalls.
* `Builder/PWA-Builder.pb` und `Builder/PWA-Manager.pb` verwenden `PWA-Core.pbi`; der Manager enthält die Oberfläche selbst. Die frühere `PWA-Manager-UI.pb` ist nicht mehr Bestandteil des aktuellen Quellbaums. Die Templates werden über relative `IncludeBinary`-Pfade eingebettet; Builder und Manager benötigen unterschiedliche Konsolenoptionen beim Kompilieren.
* PureBasic-Dateien, SpiderBasic-Module und Beispiele sind jetzt UTF-8 mit BOM; JavaScript-Vorlagen sind gültiges UTF-8. Der BOM des Moduls schützt auch dessen nicht-ASCII-JavaScript vor Fehlinterpretation durch den SpiderBasic-Compiler. Der ältere Prototyp und dessen Demo wurden nach dem früheren Test ebenfalls auf UTF-8 mit BOM umgestellt.
* Der Worker meldet Cache-Storage-Fehler explizit und bestätigt Offline-Bereitschaft dabei nicht. Antworten ohne gültigen ganzzahligen `Content-Length` werden nicht in den Runtime-Cache aufgenommen.
* Neue Tests: `Tests/Phase6-Browser.ps1`, `Tests/Phase6-Browser.js`, `Tests/Phase6-Update.js`, `Tests/Phase6-Worker.js`. `Scripts/Build-Release.ps1` erstellt getrennte Quell- und Anwenderpakete samt Prüfsummen.
* Weitere Änderungen und die Versionierung sind in der [Versionshistorie](../../Documentation/de/guides/history.html), [Architektur](Architecture.md) und [Projektstatus](../PROJECT_STATUS.md) dokumentiert.

## Releasekandidaten

Unter `Dist/Release-0.6.0` liegen `SpiderBasic-PWA-0.6.0.zip`, `SpiderBasic-PWA-0.6.0-Source.zip` und die zugehörigen entpackten Verzeichnisse. Das reguläre Paket enthält neben den Programmen auch den vollständigen `Builder`-Quellcode und die benötigten `Templates`; das separate Quellpaket ergänzt Tests und Paketierungsskripte. `SHA256SUMS.txt` enthält die ZIP-Prüfsummen; jedes Paket hat eine eigene Prüfsummenliste. Beide PureBasic-Programme wurden direkt aus dem unabhängig entpackten regulären Paket mit PureBasic 6.41 x64 kompiliert; der neu kompilierte Builder wurde gestartet.

## Offene Aufgaben und Grenzen

Die historische Phase-6-Installation wurde für den damaligen 0.6.0-Prüfstand
nicht durchgeführt. Die spätere manuelle Abnahme für den 1.0.0-App-Kandidaten
ist in Phase 7.1 als 7/7 PASS bestätigt und ersetzt keine Aussage über den
0.6.0-Prüfstand. Die vollständige Manager-GUI- und IDE-Abnahme bleibt offen;
keine bestehenden IDE-Einstellungen ohne Zustimmung überschreiben. Die reale
Origin-Quotenprüfung für 1.0.0 ist mit ausdrücklicher Benutzerfreigabe
zurückgestellt und bleibt NOT TESTED; kontrollierte Fehlersimulationen sind
im abschließenden Nachtrag beschrieben. Mehrtab-Prüfung und Aktivierung sind
nicht atomar; gleichzeitige Dateisystemänderungen und Abstürze sind nicht
allgemein transaktional abgesichert.

Die Rechte und Weitergabebedingungen für Compiler-Laufzeitcode und andere Komponenten Dritter bleiben vor Veröffentlichung zu prüfen; siehe [Drittanbieterhinweise](../../THIRD-PARTY-NOTICES.md). Die Ergebnisse sind keine Sicherheitsfreigabe.

## Nachtrag: genehmigte praktische Abschlussabnahme

Stand: 01.12.2026. Die nachfolgenden Prüfungen ergänzen die früheren
Browser- und Regressionsergebnisse. Es wurden keine Produktquellen oder
externen IDE-Werkzeugeinstellungen geändert. Eine spätere Prüfung ergab jedoch
eine Abweichung in der IDE-Liste zuletzt verwendeter Dateien; sie wird unten
dokumentiert. Die Version bleibt 0.6.0.

| Test-ID | Erwartetes Ergebnis | Tatsächliches Ergebnis und Nachweis | Bewertung |
|---|---|---|---|
| P6-EXPORT-02 | Ein echter SpiderBasic-Export wird unter einem Unicode-Pfad vom aktuellen Builder verarbeitet. | `Demo/Status.sb` wurde in einen ASCII-Temp-Pfad kompiliert und der vollständige Export in einen Unicode-Temp-Pfad kopiert. `PWA-Builder.exe --validate`, `--build --dry-run` und `--build` liefen erfolgreich. Die Konfiguration verwendete einen absoluten `C:/.../`-Ausgabepfad mit abschließendem Schrägstrich. Der Builder erkannte 192 Ressourcen; Manifest und `sw.js` wurden erstellt. Cache-Version: `26b10492d134f455e610649e2950c9d79c4424910b84f79fe85a2b0c6099994d`. Nachweis: ausschließlich der temporäre Export unter `%TEMP%\PWA-Phase6-Practical-Abnahme-ÖÜ-2026-12-01`. | PASS für CLI-Verarbeitung und Build; keine GUI- oder Browserabnahme. |
| P6-SB-UNICODE-02 | Der SpiderBasic-Compiler erzeugt den JavaScript-Einstieg in einem Unicode-Ausgabepfad. | Ein direkter Versuch mit absolutem Unicode-Ausgabepfad meldete zuvor einen Java-Optimizer-Fehler. Ein weiterer Lauf aus einem Unicode-Arbeitsverzeichnis endete zwar mit Exit-Code 0 und kopierte SpiderBasic-Laufzeitdateien, erzeugte aber kein erwartetes `app.js`; derselbe Lauf im ASCII-Kontrollverzeichnis erzeugte ebenfalls kein `app.js`. Daher ist dieser zweite Aufruf kein gültiger Kompilierungsnachweis und bestätigt oder widerlegt keine allgemeine Compilerfähigkeit. Die funktionierende Testvorbereitung kompilierte in ASCII und kopierte danach den Export. | PARTIAL; direkte Kompilierung nach Unicode bleibt ungeklärt. |
| P6-INSTALL-01 | Die PWA wird tatsächlich installiert, standalone gestartet, offline neu gestartet und aktualisiert. | Nicht durchgeführt. Es gab weder eine tatsächliche Installation noch einen Standalone-/Offline-Neustart oder ein Update einer installierten Anwendung. Frühere Statuswerte und technische Installierbarkeit werden nicht als Installation gewertet. | NOT TESTED |
| P6-STORAGE-03 | Eine kontrollierte tatsächliche Quota-Grenze löst beim ersten Precache einen Speicherfehler aus. | Nicht durchgeführt. Die vorhandene `QuotaExceededError`-Prüfung bleibt eine synthetische Worker-Simulation. Die frühere Browser-Quota-Überschreibung veränderte die gemessene Browserquota nicht; tatsächliche Erschöpfung wurde nicht nachgewiesen. | NOT TESTED |
| P6-MANAGER-GUI-02 | Der aktuelle Manager führt den vollständigen GUI-Arbeitsablauf in einem sicheren Testverzeichnis aus. | Das kompilierte `PWA-Manager.exe` wurde gestartet und der GUI-Neuprojektablauf begonnen. Beim Speichern landete die Testkonfiguration unerwartet in `C:\Users\Thors\AppData\Roaming\Code\agent-host\computer-use-plugin\0.1.97\win32-x64\mcp.json` statt im vorgesehenen Testverzeichnis. Die Datei enthält nun die Testkonfiguration; ihr ursprünglicher Inhalt wurde vorab nicht gesichert und in den geprüften Ablageorten nicht wiedergefunden. Weitere speichernde GUI-Aktionen wurden gestoppt. Das ist ein Bedien-/Abnahmestopp und kein bestätigter Produktfehler. | BLOCKED; keine vollständige GUI-Abnahme. |
| P6-IDE-PREFS-02 | Vor der IDE-Prüfung wird eine Sicherung erstellt und nachher keine unbeabsichtigte Änderung hinterlassen. | `SpiderBasic.prefs` und `Templates.prefs` wurden vorab nach `%TEMP%\PWA-Phase6-IDE-settings-backup-2026-12-01` kopiert. `Templates.prefs` stimmt weiterhin bytegleich mit der Sicherung überein. `SpiderBasic.prefs` weicht inzwischen ab; ein Vergleich der Schlüssel zeigt Änderungen ausschließlich im Abschnitt `RecentFiles` (zehn hinzugefügte, geänderte oder entfernte Einträge). Es wurde kein externes Werkzeug konfiguriert. Die vorherige RecentFiles-Liste wurde nicht zurückgeschrieben, um möglicherweise inzwischen entstandene Benutzereinträge nicht zu löschen. | PARTIAL; Sicherung vorhanden, RecentFiles-Abweichung nicht zurückgesetzt. |
| P6-IDE-02 | Externe Werkzeuge, Platzhalter, Parameter, Arbeitsverzeichnis sowie Builder-/Manager-Aufruf aus der IDE funktionieren. | Nicht durchgeführt; es wurde kein Werkzeug eingerichtet und kein Aufruf aus der IDE vorgenommen. | NOT TESTED |
| P6-RIGHTS-PB-02 | Die PureBasic-Rechte für eigene Quellen, kompilierte Anwendungen, Laufzeitbestandteile und separat verteilte Bibliotheken sind belegt. | Die offizielle [PureBasic-FAQ (Deutsch)](https://www.purebasic.com/german/faq.php) erlaubt nach Erwerb von PureBasic ausdrücklich auch kommerzielle Programme ohne zusätzliche Kosten an Fantaisie Software. Die [Nutzungsbedingungen](https://www.purebasic.com/documentation/mainguide/avertis.html) nennen eine anwenderbezogene Lizenz, weisen auf Rechte an PureBasic-Komponenten hin und verweisen für eingebaute Open-Source-Bestandteile auf deren Einzellizenzen. Die [Anwendungslizenzen ohne 3D-Engine](https://www.purebasic.com/documentation/reference/license_application.html) enthalten unter anderem Bedingungen für libpng, zlib, libjpeg und weitere Komponenten. Der Toolkit-Quellcode verwendet PureBasic-API-Befehle, verteilt aber keine PureBasic-Bibliotheksquellen oder separaten PureBasic-Laufzeitbibliotheken. In den Toolkit-Quellen werden PNG-Decodierung/-Codierung und SHA-256-Fingerprints aufgerufen. Aus Quellaufrufen allein lässt sich nicht verlässlich ableiten, welche Bibliotheksimplementierungen oder -versionen tatsächlich in die beiden EXE-Dateien eingebunden sind. Deshalb sind die generelle Erlaubnis zur Erstellung eigener Programme und die konkrete Einhaltung aller für die ausgelieferten EXE-Dateien geltenden Drittkomponentenhinweise getrennt zu bewerten. | PARTIAL; keine zusätzliche PureBasic-Royalty ermittelt, konkrete EXE-Komponenten/Notice-Pflichten noch nicht vollständig zugeordnet. |
| P6-RIGHTS-WEBUI-02 | Herkunft, Rechteinhaber, Lizenz, Änderungs- und Weitergaberechte jeder übernommenen WebUI-Dokumentationsressource sind verifiziert. | Die lokale `Documentation.zip` und ein separates WebUI-Quellverzeichnis waren an den zuvor verwendeten Entwicklungsorten nicht verfügbar. In `Source/Documentation-Sources/Reference-Assets` liegen die Referenzdateien und die WFUL-Lizenz. `style.css` ist bytegleich mit `Documentation/assets/style.css` (SHA-256 `876175FFE3CA0D5019D21AE8BBE999D59034165FF87707AFAE5769715F28BA2E`). `documentation.js` ist angepasst; die Referenzdatei hat SHA-256 `7FFEF731A27AA9FDE6D19B31D6E0B8719DD960FE6D5B1CCAB34B510D24A7B3BA`, die ausgelieferte Fassung `A9A93DBC6402C781A2B232DDC588E82904A98F7FC2625BBD5644600A98A29F5F`. `WebUI-Command-Template.de.html` und `.en.html` dienen als strukturelle Vorlagen; ihre SHA-256-Werte sind `1E739D0165CFE7F38F3ED353BF83D319F8989B4D0F88157EC67EDD21F94F2AC3` und `F83ABEA71F286F9D076C8A7178F85712AD5C816EB2D7799637DF04489ADF0E16`. `search-index.js` wird aus den Toolkit-Referenzdaten erzeugt und ist keine gefundene WebUI-Referenzdatei. `WFUL-LICENSE` liegt bei und ist mit der Referenzfassung bytegleich. Die Generatorbeschreibung und die Header ordnen CSS/JavaScript/Vorlagen WebUI 1.0.1 zu und die WFUL weist Rechte nur insoweit zu, wie der Lizenzgeber diese besitzt. Ohne Originalarchiv oder unabhängigen Herkunfts-/Rechtenachweis sind Rechteinhaberschaft und vollständige Weitergabekette nicht unabhängig bestätigt. | BLOCKED; Veröffentlichungsblocker bis zur Rechtekette für CSS, JavaScript und HTML-Vorlagen. |
| P6-NATIVE-02 | Native Linux-/macOS-Kompilierung und Funktionsprüfung sind durchgeführt oder deren fehlende Voraussetzungen belegt. | WSL Ubuntu 24.04.5 LTS ist vorhanden; dort sind weder `pbcompiler` noch `Xvfb` verfügbar. Eine macOS-Umgebung steht nicht zur Verfügung. Es wurden keine Betriebssysteme oder Compiler installiert. | NOT TESTED |
| P6-PACKAGE-02 | Die aktualisierten Entwicklungsnachweise werden im bestehenden Source-Paket ausgeliefert; das Paket lässt sich unabhängig entpacken, prüfen und kompilieren. | `Build-Release.ps1` erzeugte nach dieser Berichtsänderung ein Source-Paket im temporären Staging. `Release-Package.ps1 -SourcePackage` extrahierte es unabhängig, prüfte Inhalts- und SHA-256-Listen, kompilierte Builder und Manager mit `/XP`, startete den Builder mit Version `0.6.0`, kompilierte und startete die PureBasic-Modulprobe und kompilierte alle sechs enthaltenen SpiderBasic-Beispiele. Der vorhandene User-ZIP-Inhalt wurde nicht geändert. | PASS; der aktualisierte Source-ZIP und seine Prüfsumme werden im bestehenden Release-Ausgabeverzeichnis bereitgestellt. |

### Abbruchgrund und erforderliche nächste Schritte

Der Manager-Speicherdialog wurde nicht weiter verwendet, nachdem die
Testkonfiguration im genannten Copilot-Plugin-Verzeichnis gelandet war. Eine
Sicherung oder andere verlässliche Kopie der vorherigen `mcp.json` wurde nicht
gefunden; ihr Inhalt wurde nicht rekonstruiert. Vor weiteren speichernden
Manager-/IDE-Aktionen muss der Nutzer eine verlässliche Originalkopie
bereitstellen oder die Datei selbst aus einer bekannten Sicherung
wiederherstellen. Keine PWA-Testkonfiguration als Ersatz für den ursprünglichen
Plugin-Inhalt verwenden.

Danach bleiben die bereits dokumentierten manuellen Prüfanleitungen für
Manager-GUI, tatsächliche Edge-Installation und SpiderBasic-IDE auszuführen.
Kein IDE-Werkzeug wurde eingerichtet. `Templates.prefs` ist unverändert;
`SpiderBasic.prefs` weicht nur im Abschnitt `RecentFiles` von der Sicherung
ab. Diese Liste wurde nicht automatisch wiederhergestellt, da nicht
festgestellt werden kann, ob die zusätzlichen Einträge zwischenzeitlich vom
Nutzer stammen. Der Nutzer muss vor einer Wiederherstellung entscheiden, ob
die gesicherte Liste zurückgespielt werden soll. Für die Rechteprüfung ist
zusätzlich die ursprüngliche WebUI-Dokumentationsquelle oder ein unabhängiger
Nachweis der Rechtekette erforderlich. Bis dahin und bis zum tatsächlichen
Installations-, Quota- und GUI-/IDE-Nachweis bleibt Phase 6 **PARTIAL**. Es
wurden weder Produktfehler behoben noch neue Funktionen, Versionen oder
Commits erstellt.

## Nachtrag: Sicherheitsanalyse nach unbeabsichtigter Dateiänderung

Stand: 01.12.2026. Diese Untersuchung wurde ausschließlich lesend
durchgeführt. Es wurden keine GUIs bedient, keine PWAs installiert oder
deinstalliert, keine IDE-/VS-Code-/MCP-Einstellungen geändert und keine
betroffenen Dateien wiederhergestellt. Es wurden keine neuen Release-Pakete
erstellt.

### Schadensumfang und Nachweise

| Datei oder Bereich | Feststellung | Nachweis und Bewertung |
|---|---|---|
| `C:\Users\Thors\AppData\Roaming\Code\agent-host\computer-use-plugin\0.1.97\win32-x64\mcp.json` | Die Datei enthält aktuell eine PWA-Konfiguration mit 2006 Byte; sie ist keine MCP-Konfiguration mehr. | Dateizeitpunkt 01.12.2026 17:11:36, SHA-256 `72A0A33DF54B16EF9A2827CCE88FCEF63628A23376AC04A8425C7D6907779330`. Die ursprünglichen Bytes wurden nicht gefunden. |
| `C:\Users\Thors\AppData\Roaming\SpiderBasic\SpiderBasic.prefs` | Die Datei weicht von der vor der Prüfung erstellten Sicherung ab. | Die Unterschiede liegen ausschließlich im Abschnitt `RecentFiles`; es wurden zehn hinzugefügte, geänderte oder entfernte Einträge festgestellt. Die Datei wurde nicht zurückgeschrieben. |
| `C:\Users\Thors\AppData\Roaming\SpiderBasic\Templates.prefs` | Keine Abweichung von der Sicherung. | Sicherung und aktuelle Datei sind bytegleich. |
| Projekt- und temporäre Testdateien | Keine produktiven Projektdateien wurden in dieser Analyse verändert. Die bekannten temporären Abnahmedateien wurden anschließend bereinigt. | Die zuvor dokumentierten Nachweise und die aktuelle Source-Paketprüfung bleiben gültig. |

Die Suche nach passenden Dateien in den verfügbaren VS-Code-Local-History-
Indizes ergab keinen Eintrag für `mcp.json`. Unter den geprüften lokalen
History-/Backup-Pfaden wurde keine vertrauenswürdige Kopie des ursprünglichen
Inhalts gefunden. Die Untersuchung ergab auch keine Wiederherstellungsquelle
aus dem Sitzungsprotokoll. Zugangsdaten, Tokens und Konfigurationswerte wurden
nicht ausgegeben.

### Ursache und Sicherheitsbewertung

Der belastbare Ablauf ist: Der Manager öffnete beim Neuprojektablauf einen
Speicherdialog; der zurückgegebene Pfad wurde anschließend als
PWA-Projektkonfiguration gespeichert. Der Quellcode zeigt keinen
projektfremden Netzwerkzugriff, keine Rechteausweitung und keinen
angreifergesteuerten Eingabepfad. Die wahrscheinlichste Ursache ist daher eine
fehlerhafte GUI-Automatisierung beziehungsweise eine falsche Dateiauswahl im
Speicherdialog. Ein belastbarer Ereignisnachweis, der die einzelnen
Automatisierungsschritte rekonstruiert, ist nicht verfügbar; dieser Teil bleibt
**ungeklärt**.

Die Produktimplementierung enthält jedoch eine sicherheitsrelevante
Schutzlücke beim Schutz vor Fehlbedienung:

| # | Severity | File | Lines | Vulnerability | Confidence |
|---|----------|------|-------|---------------|------------|
| 1 | 🟡 MEDIUM | [PWA-Manager.pb](../../Builder/PWA-Manager.pb) | 800-832, 1039-1046 | Neue Projekte und „Speichern unter“ akzeptieren den vom Dateidialog gelieferten Pfad ohne eine Prüfung, ob eine vorhandene JSON-Datei tatsächlich das PWA-Projektformat besitzt. Dadurch kann eine fremde JSON-Datei bei Fehlbedienung ersetzt werden. | 9/10 |
| 2 | 🟡 MEDIUM | [PWA-Core.pbi](../../Builder/PWA-Core.pbi) | 995-1129 | `Configuration::Save()` prüft nur das sichere Elternverzeichnis und ersetzt den Zielpfad anschließend atomar. Eine vorhandene Zieldatei wird vor dem Ersetzen nicht strukturell validiert, nicht als PWA-Projekt identifiziert und nicht mit einer expliziten Anwendungswarnung bestätigt. | 9/10 |
| 3 | ⚪ LOW | [PWA-Core.pbi](../../Builder/PWA-Core.pbi) | 502-529, 571-588 | Die Reparse-Point-Prüfung schützt bestehende Pfadkomponenten beziehungsweise das Elternverzeichnis; `Save()` ruft sie beim Ziel aber nur für `GetPathPart(Full)` auf. Ein vorhandener reparse-point-artiger Zieldatei-Eintrag wird daher nicht mit derselben Zielprüfung wie `SafeTarget()` behandelt. Ein Ausnutzen wurde nicht nachgewiesen. | 6/10 |

Die Punkte 1 und 2 sind kein bestätigter Remote- oder Privilege-Escalation-
Exploit. Sie sind ein lokaler Integritäts- und Fehlbedienungsschutzmangel:
Eine Person oder Automatisierung mit Zugriff auf den Dateidialog kann eine
beliebige beschreibbare JSON-Datei auswählen. Das konkrete Ereignis wurde durch
die Testautomatisierung ausgelöst, aber der Manager hat den Dateipfad
ordnungsgemäß angenommen und atomar ersetzt. Deshalb ist die Ursache des
Vorfalls der Automatisierungs-/Bedienfehler; die fehlende Zielidentifikation im
Produkt ist ein zusätzlich nachgewiesener Härtungsmangel.

### Lesende Quellcodeanalyse

* `NewProject()` verwendet `SaveFileRequester()` und ruft danach
  `Configuration::NewProject(Path)` sowie beim vorhandenen HTML-Einstieg
  `SaveProject(ConfigFile)` auf. Der Pfad wird nicht auf einen vorher
  angelegten Testroot begrenzt.
* `SaveProject()` verwendet bei leerem Ziel ebenfalls
  `SaveFileRequester()` und übergibt das Ergebnis direkt an
  `Configuration::Save()`.
* `Configuration::Load()` prüft `schemaVersion`, `app`, `build` und `icons`.
  Diese Strukturprüfung schützt das Öffnen fremder JSON-Dateien, wird aber beim
  Erstellen eines neuen Projekts und beim Überschreiben des ausgewählten Ziels
  nicht als Zielschutz verwendet.
* `Configuration::Save()` schreibt zunächst eine temporäre Datei und ersetzt
  das Ziel mit `MoveFileEx_()` beziehungsweise `rename()`. Das schützt vor
  teilweise geschriebenen Dateien, verhindert aber nicht die Ersetzung einer
  fremden Datei.
* `SafePath()` prüft vorhandene Pfadkomponenten und Windows-Reparse-Points.
  `SafeTarget()` ist strenger und unterscheidet vorhandene Dateien,
  Verzeichnisse und Elternpfade, wird für das Speichern der Projektdatei aber
  nicht verwendet.
* Es gibt keine erkennbare Prüfung von Dateisignatur, eindeutiger
  PWA-Projektkennung, bestehendem Schema vor dem Ersetzen oder einer
  verpflichtenden Bestätigung mit vollständig angezeigtem Zielpfad.

Eine legitime vorhandene PWA-Projektdatei darf weiterhin gespeichert werden.
Die Analyse empfiehlt deshalb keine pauschale Sperre nach Dateiendung, sondern
eine struktur- und pfadbezogene Prüfung mit einer klaren Ausnahme für
bestätigte bestehende PWA-Projekte.

### Empfohlene Schutzmaßnahmen (noch nicht implementiert)

1. Vor dem Ersetzen einer vorhandenen Datei `Load()`-ähnliche
   Strukturprüfung durchführen und nur `schemaVersion == 1` mit den
   erforderlichen Projektobjekten als bestehende PWA-Konfiguration erkennen.
2. Bei unbekannter oder ungültiger JSON-Datei standardmäßig abbrechen und den
   vollständigen kanonischen Zielpfad, Dateinamen und Dateityp anzeigen.
3. Für „Neu“ und „Speichern unter“ ein neues, nicht vorhandenes Ziel bevorzugen;
   bestehende Ziele nur nach einer ausdrücklichen, zweiten Bestätigung zulassen.
4. Vor dem Ersetzen eine benachbarte Sicherung mit eindeutigem Namen und
   SHA-256-Prüfsumme anlegen; bei jedem Fehler das Original unverändert lassen.
5. Für die Zieldatei dieselbe Reparse-Point-/Kanonisierungskontrolle wie bei
   `SafeTarget()` anwenden und die Prüfung unmittelbar vor dem atomaren
   Ersetzen wiederholen.
6. Die GUI-Automatisierung vor jedem Speicherklick auf aktives Fenster,
   Dialogtitel, kanonischen Zielpfad und erlaubte Testroot-Präfixe prüfen.

Diese Maßnahmen sind Vorschläge. Es wurde keine produktive Implementierung
geändert.

### Konzept für eine sichere zukünftige Testumgebung

* Für jeden Lauf ein neu erzeugtes Verzeichnis unter `%TEMP%` verwenden und
  darin Export, Konfiguration, Icons und Diagnoseberichte vorab anlegen.
* Eine explizite Allowlist der erwarteten Schreibziele führen:
  Konfiguration, Export, Builder-Ausgabe und Testprotokoll ausschließlich
  innerhalb dieses Testroots.
* Vor jedem GUI-Schritt den kanonischen Pfad auflösen und bei fehlendem
  Testroot-Präfix sofort abbrechen.
* Persönliche Konfigurationsverzeichnisse, VS-Code-Profile,
  Copilot-/MCP-Verzeichnisse, IDE-Preferences und persönliche Browserprofile
  niemals als Arbeits- oder Startverzeichnis verwenden.
* Vor jedem automatisierten Klick aktives Fenster und Dialogtitel prüfen.
  Unerwartete Dialoge, Dateinamen oder Pfade führen zu einem sofortigen
  Abbruch; es erfolgt kein weiterer Klick.
* Eine synthetische, vorab erzeugte Zielkonfiguration verwenden und
  Überschreibungen nur innerhalb des Testroots erlauben. Die ursprüngliche
  Datei darf nicht aus einem unbekannten Pfad rekonstruiert werden.
* Nach dem Lauf Allowlist, Dateilisten, Hashes und alle außerhalb des
  Projektroots gefundenen Schreibversuche lesend prüfen.

### Kurzanleitung für die manuelle Benutzerabnahme

Die GUI-Prüfung wurde nicht erneut ausgeführt. Der Benutzer sollte ausschließlich
ein neu angelegtes Testverzeichnis und ein synthetisches SpiderBasic-Testprojekt
verwenden:

1. `PWA-Manager.exe` aus dem 0.6.0-Paket manuell starten, **nicht** aus einem
   Copilot-, VS-Code- oder IDE-Konfigurationsverzeichnis.
2. Ein neues Projekt unter `C:\Users\Thors\AppData\Local\Temp\PWA-Phase6-Manual`
   anlegen; vor dem Speichern kontrollieren, dass der vollständige Zielpfad
   genau dort liegt und mit `.json` endet.
3. Projekt schließen, dieselbe Testdatei manuell öffnen und Name, Pfade,
   Icons, Ressourcen und Offline-Einstellungen prüfen.
4. Diagnose ausführen, Bericht im selben Testroot speichern und anschließend
   die PWA erstellen. Das erwartete Ergebnis ist ein erfolgreicher Build mit
   Manifest und Service Worker im Testexport.
5. Einen zweiten SpiderBasic-Export in einem neuen Unterverzeichnis erzeugen,
   die bestehende Konfiguration bewusst auswählen und die aktualisierte PWA
   erneut erstellen.
6. Für Installation, Offline-Neustart und Update ausschließlich ein isoliertes
   Browserprofil verwenden. Installation, Standalone-Start, Schließen,
   Offline-Neustart, Statusfunktionen und persistierte Testdaten manuell
   dokumentieren.
7. Die SpiderBasic-IDE nur nach separater Sicherung der Preferences und nur
   mit einem ausdrücklich ausgewählten Testprojekt prüfen. Externe Werkzeuge
   nach dem Test manuell auf den Ausgangszustand zurücksetzen.

Erforderliche Nachweise sind jeweils der tatsächlich verwendete Pfad, ein
Screenshot oder handschriftliches Protokoll des Dialogs, die erzeugten
Dateinamen, Builder-Ausgabe und der Browser-/IDE-Status. Diese Anleitung
ersetzt keine Durchführung und erlaubt keine automatisierten GUI-Aktionen.

### Erforderliche Benutzerentscheidungen

* Eine vertrauenswürdige Originalkopie von `mcp.json` bereitstellen oder
  bestätigen, dass die Datei außerhalb dieser Untersuchung durch den Nutzer
  wiederhergestellt wird. Keine Rekonstruktion aus der aktuellen
  PWA-Konfiguration vornehmen.
* Entscheiden, ob die gesicherte `SpiderBasic.prefs` wegen der
  `RecentFiles`-Abweichung zurückgespielt werden soll. Ohne diese Entscheidung
  bleibt die aktuelle Datei unverändert.
* Die vorgeschlagenen Manager-Schutzmaßnahmen ausdrücklich freigeben, bevor
  produktive Quelländerungen beginnen.

Phase 6 bleibt **PARTIAL**. Es wurden keine weiteren Entwicklungsarbeiten,
keine GUI-Abnahmen und keine Änderungen an Produktlogik oder Version
durchgeführt.

## Nachtrag: Abschluss Phase 7.1 und kontrollierte Speicherfehlersimulationen

Stand: 02.12.2026. Dieser Eintrag konsolidiert den finalen Phase-7.1-Nachweis
für Toolkit-Version 0.7.0 und den internen App-Kandidaten 1.0.0. Er ändert
nicht die historischen 0.6.0-Ergebnisse der obenstehenden Phase-6-
Einzelprüfungen.

### Kontrollierte Speicherfehlersimulationen

`Source/Tests/Phase6-Worker.js` wurde für die aktuellen
`Source/Templates/phase1-worker.js`-Fehlerpfade erweitert und anschließend
ausgeführt. Ergebnis: **PASS**. Es wurde ausschließlich in-memory simuliert;
es fand keine tatsächliche Speichererschöpfung und keine Änderung an
Produktcode statt.

| Simulierter Fall | Tatsächlicher Nachweis | Status |
|---|---|---|
| Cache Storage kann beim Erstinstallieren oder Update nicht geöffnet werden | Installations-Event wird einmalig abgelehnt; ein Kandidaten-Cache wird nicht als bereit vorgetäuscht. Beim Update bleibt der zuvor vorhandene Versionscache erhalten. | PASS |
| QuotaExceededError während des Erstinstallations-Precaches | Teilcache wird gelöscht; kein unvollständiger Kandidaten-Cache bleibt bestehen; Offline-Bereitschaft bleibt `false`. | PASS |
| QuotaExceededError während eines Update-Precaches | Teilcache des Kandidaten wird gelöscht; der vorherige Versionscache bleibt erhalten. Der Installationsfehler wird an den Service-Worker-Lifecycle weitergegeben. | PASS |
| Cache Storage Öffnen/Abfragen im Statuspfad schlägt fehl | Status meldet Offline-Bereitschaft `false`, Fehlercode `CACHE_STORAGE` und protokolliert den Statusfehler. | PASS |
| Cache Storage `put()` scheitert im Runtime-Cache | Der ursprüngliche erfolgreiche Netzwerkresponse wird zurückgegeben; der Schreibfehler wird protokolliert; nachfolgende Runtime-Cache-Schreibvorgänge funktionieren wieder. | PASS |
| Cache Storage Öffnen scheitert im Runtime-Cache | Der einzelne Fetch-Vorgang wird abgelehnt; ein nachfolgender Request funktioniert nach Behebung des simulierten Fehlers. | PASS |
| Wiederholungsschleifen | Assertions bestätigen genau einen Open-/Precache-/Write-Versuch je Ereignis; die Runtime-Queue erholt sich nach dem Fehler. | PASS |
| Runtime-Cache-Grenzen | Vorhandene Größen-, Allowlist- und Eintragslimit-Prüfungen bestehen weiterhin. | PASS |

Der Worker-Test belegt für ein fehlgeschlagenes Update die Erhaltung des
vorherigen Cache, nicht allein den Browsercontroller. Die Controller-
Erhaltung bei einem ungültigen Update ist zusätzlich durch `Phase6-Update.js`
(automatisierter Browsernachweis) und den vom Benutzer bestätigten manuellen
Block E belegt. Diese getrennten Nachweise werden nicht als reale
QuotaExceededError-Installation ausgegeben.

### Speicherquotenentscheidung für Version 1.0.0

- **Controlled storage failure simulations: PASS**
- **Real Origin quota exhaustion test: NOT TESTED**
- **Deferral for version 1.0.0: USER APPROVED**
- **Release blocker: RESOLVED BY APPROVED DEFERRAL**

Der Benutzer genehmigte ausdrücklich die Zurückstellung der tatsächlichen
Origin-Speicherquotenprüfung für Version 1.0.0 unter der Bedingung, dass alle
kontrollierten Speicherfehlersimulationen bestanden sind. Die Bedingung ist
erfüllt. Die reale Quotenprüfung bleibt **NOT TESTED** und wird ausdrücklich
nicht als PASS ausgewiesen.

### Browser- und Datenpersistenzstatus

Der Benutzer bestätigte die manuell durchgeführten Phase-7.1-Blöcke A–G
ausdrücklich als **7/7 PASS**. Die manuelle Abnahmeanwendung speichert
synthetische Texte in LocalStorage; die bestätigten Reload-, Offline-Neustart-
und Aktualisierungsblöcke sind Nachweise dieser App-Speicherfunktion.
LocalStorage-Ergebnisse werden nicht als IndexedDB-Ergebnisse umgedeutet.

Frühere automatisierte IndexedDB-Prüfungen bleiben eigenständig belegt, unter
anderem in `P6-UPDATE-01`, `P7.1c-DATA-01` und `P7.1c-UPDATE-100`. Sie sind
separate Tests mit ihren dokumentierten Versionen und werden nicht aus den
manuellen LocalStorage-Ergebnissen abgeleitet.

### Abschlussgrenzen und übrige Releasebedingungen

Phase 7.1 ist **PASS**. SB-001 bleibt unverändert
`OPEN – RISK ACCEPTED WITH RESTRICTIONS`; die Risikoakzeptanz gilt nur für
vertrauenswürdige lokale Entwicklungsverzeichnisse und ist keine allgemeine
Veröffentlichungsfreigabe. Die Phase-6-Befunde zu Manager-/IDE-Abnahme,
PureBasic-/WebUI-Drittkomponentenrechten und nativen Plattformtests bleiben
in ihren historischen Einstufungen offen. Phase 6 als Ganzes bleibt deshalb
**PARTIAL**. Der Testserver wurde mit der Eigentumsprüfung des
Steuerungsskripts beendet; Exporte, isoliertes Edge-Profil und Testdaten
blieben erhalten. Es wurde keine installierte Test-PWA automatisiert
deinstalliert.
