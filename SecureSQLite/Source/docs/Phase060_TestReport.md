# Phase 0.6.0 – Testbericht SecureSQLite-Referenzanwendung

## Status: PASS (IDE-F5-Prüfung nicht ausführbar, dokumentierte Einschränkung)

Keine Produktionsfreigabe, kein Git-Commit. Alle Daten sind synthetisch. Es
gilt das reduzierte Prüfkonzept für private, lokal arbeitende Anwendungen.

Testumgebung: Windows, SpiderBasic 4.00 (Windows – x86), Microsoft Edge
158.0.4370.45 (Playwright, Headless, persistentes Profil), Node.js 24.18.
Ergebnisdatei: `tests\phase060-notes-edge-result.json`. Ausführung:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\Build-Phase060.ps1
node .\tests\phase060-notes-runner.mjs
npm.cmd test
```

Zwei vollständige Edge-Läufe in Folge ergaben jeweils 28/28 PASS. Die ersten
Entwicklungsläufe deckten die in
[Phase060_NotesApplication.md](Phase060_NotesApplication.md)
beschriebenen Integrationsfehler auf (unter anderem ein reproduzierbares
Falsch-Laden der Notiz durch veraltete Listenereignisse); sie sind behoben und
durch die genannten Tests abgedeckt.

## Gesamtergebnis

| Prüfung | Ergebnis | Nachweis |
|---|---|---|
| Node-Gesamtsuite | PASS | `npm.cmd test`: 106/106 |
| SpiderBasic-4.00-Kompilierung | PASS | `SecureSQLite_Notes.sb` kompiliert (`/CHECK` und vollständiger Build); Modulpaket-Build mit allen vier Beispielen kompiliert |
| Edge-Anwendungsprüfungen | PASS | 28/28, siehe Tabelle |
| SQLCipher-JavaScript-Hash | PASS | SHA-256 `57522152F9C1A0094346599F4301A4A16197B82551068F59A3949FC658B5013F` für die ausgelieferte `sqlcipher.js` im Projekt |
| Embedded-WASM-Hash | PASS | direkt extrahiert: 3.216.436 Bytes, SHA-256 `29F23A15901BE98F9A42731EA42D9D903A89DA9FFE8858C5A27F4311E9801A44` |
| JavaScript-/PowerShell-Syntax | PASS | `node --check`; PowerShell-Parser ohne Fehler |
| Whitespace | PASS | `git diff --no-index --check` für alle neuen Dateien (die Dateien sind nicht versioniert, daher kein `git diff --check` auf dem Index) |
| Projektscan | PASS | keine Test-Hooks, keine absoluten Entwicklungspfade, kein `node_modules` im Projekt; Produktionsbridge ohne `diagnostics` |
| Moduländerungen | keine | `src\`, `spiderbasic\`, `vendor\` unverändert |
| IDE-F5 | NICHT AUSGEFÜHRT | siehe unten |

## Praktische Anwendungsprüfungen (Abschnitt 12)

Die Prüfungen laufen gegen das ausgelieferte Kompilat (`Website`, Produktions-
Modulpaket). Nur die mit „(Testbaum)“ markierten laufen mit identischem Kompilat
gegen den Modul-Testbaum, um kontrolliert Speicherfehler zu erzeugen.

| Test (Vorgabe) | Ergebnis | Geprüft |
|---|---|---|
| Erststart | PASS | Erstellungsangebot; abweichende Passwörter und zu kurzes Passwort werden abgewiesen; Erstellen; Passwortfelder anschließend leer |
| Erneuter Start | PASS | Seitenreload und Browser-Neustart verlangen das Passwort |
| Notiz erstellen | PASS | bestätigter Commit, „Gespeichert“, Liste und Editor |
| Notiz bearbeiten | PASS | Änderung nach Sperren/Entsperren vorhanden; keine zusätzliche Notiz |
| Notiz löschen | PASS | Bestätigungsleiste; Abbrechen behält die Notiz; Löschen persistent |
| Suche | PASS | Teilwort, Inhaltssuche, `%` und `_` wörtlich, leeres Ergebnis, leere Suche |
| Umlaute und Unicode | PASS | `Übung – Größe ✓ 日本語 😀`, `„…“ äöüß ÄÖÜ € µ`, Mehrzeiler verlustfrei; SQL-Zeichen im Titel wörtlich gespeichert (Tabelle bleibt erhalten) |
| Seitenreload | PASS | Datenbestand erhalten, Passwort erforderlich |
| Browser-Neustart | PASS | persistentes Profil neu gestartet, Passwort erforderlich; PBKDF2 mit 600.000 Iterationen und SHA-256 für alle beobachteten Ableitungen |
| Falsches Passwort | PASS | `ERR_ENVELOPE_AUTH`, bleibt auf der Anmeldeseite, bietet nie „Datenbank erstellen“ an, Bestand unverändert |
| Zweites Fenster | PASS | zweites Fenster erhält `STORAGE_BUSY`, erstes bleibt bedienbar (Notiz hinzugefügt); nach Sperren gelingt der Zugriff im zweiten Fenster |
| Manuelle Sperrung | PASS | Anmeldeseite, Liste leer, Titel/Inhalt weder in HTML noch in Feldwerten |
| Inaktivitätssperre | PASS | mit `idleSeconds=5`: Anmeldeseite, Zustand „gesperrt“, DOM ohne Inhalte; Standard 15 Minuten in der Oberfläche bestätigt; Einstellung (0 abgewiesen, 20 und 15 übernommen) |
| Passwortwechsel | PASS | falsches bisheriges Passwort abgewiesen; Wiederholung geprüft; Entsperren mit altem Passwort schlägt fehl, mit neuem gelingt |
| Backup-Export | PASS | Datei `SecureSQLite_Notes_Backup_JJJJ-MM-TT_HHMMSS.ssbackup`, 20.901 Bytes, Magic `SBBACK01`; kein Klartext, keine SQLite-Kopfzeile, keine Passwörter; falsches Passwort erzeugt kein Backup |
| Backup-Import | PASS | falsches Backup-Passwort abgewiesen, dann Wiederherstellung in leeren Namespace, wiederhergestellter Bestand geöffnet (4 Notizen, Unicode) |
| Älteres Backup | PASS | vor dem Passwortwechsel erstelltes Backup benötigt das frühere Passwort |
| Import in belegten Namespace | PASS | `STORAGE_CONFLICT`, „nichts überschrieben“; Zielbestand danach unverändert entsperrbar (4 Notizen) |
| Fehlerhafte Backup-Datei | PASS | abgeschnittene Datei abgewiesen |
| Speicherfehler (Testbaum, **simuliert**) | PASS | `STORAGE_QUOTA_EXCEEDED` wird im Testbaum vor dem IndexedDB-Schreiben ausgelöst; Zustand „fehlgeschlagen“, kein „Gespeichert“, kein automatischer Retry, Bearbeiten gesperrt; expliziter Retry speichert (nach Sperren/Entsperren vorhanden) |
| Unbekannter Commit-Ausgang (Testbaum, **simuliert**) | PASS | (a) Schreiben erfolgte, Bestätigung verloren: „unklar“, kein Retry-Angebot, ein Klick → ResolveCommit `Commit_Confirmed` → „Gespeichert“, kein zweiter Commit. (b) nicht geschrieben: ResolveCommit → „unklar“, kein zweiter Commit; Sperrversuch meldet „NICHT kryptografisch gesperrt“, Sitzung bleibt geöffnet, Inhalte verborgen; nach Neuladen ist die unbestätigte Änderung nicht vorhanden |
| Inaktivitätssperre bei Speicherfehler (Testbaum, **simuliert**) | PASS | Inhalte bleiben verborgen, Sperrung nicht als erfolgreich dargestellt (Sitzung offen), nach Behebung und „Erneut sperren“ wird die Änderung persistiert statt verworfen; danach 0 Sitzungen und 0 offene Jobs |
| Fehlende Browserunterstützung | PASS | ohne Web Locks: Meldung (`ERR_CRYPTO_UNAVAILABLE`), keine Datenbank angeboten |
| Konkurrierende Neuanlage | PASS | Fenster A (leer erkannt) wird von Fenster B überholt; Erstellen in A → `STORAGE_CONFLICT`, Bestand von B unverändert |
| Beschädigter Datenbestand | PASS | Datensatz-Kopfzeile in IndexedDB gelöscht; Erstellen → `STORAGE_CONFLICT`; Snapshots/Commits/Schlüsselpakete unverändert, Kopfzeile nicht neu angelegt; Entsperren meldet „beschädigt“ |
| Mehrfachklick | PASS | Doppelklick auf „Speichern“ erzeugt genau eine Notiz |
| Keine Passwörter in Speicher/Konsole | PASS | `localStorage`, `sessionStorage`, Cookies und alle Konsolenmeldungen frei von Passwörtern und Notizinhalten |
| Produktionsbridge | PASS | `SecureSQLiteBridge.diagnostics` im ausgelieferten Paket nicht vorhanden |

**Hinweis zu Simulationen:** Die Fehler in den Zeilen „simuliert“ sind
kontrollierte Eingriffe im Modul-Testbaum (`commitSnapshot` wirft den
jeweiligen Modulfehlercode), **keine echten Browser-Quota- oder
IndexedDB-Fehler**. Das Verhalten der Anwendung auf echte Browserfehler ist
dadurch nur insoweit belegt, wie das Modul dieselben Fehlercodes liefert.

Zusätzlich beobachtet: Der Browser-Hinweis beim Verlassen mit unbestätigten
Änderungen (`beforeunload`) wurde einmal ausgelöst; er ist eine Warnung und kein
Speicherpfad. Der Job-Lebenszyklus wurde im Testbaum geprüft: nach den
Abläufen sind 0 Jobs unfertig (`openJobCount() == 0`).

## Wiederverwendete Nachweise (Abschnitt 14)

Nicht erneut ausgeführt, sondern aus Phase 0.5.0/0.5.1 und früher übernommen
(Module unverändert): 64-MiB-Bridge, 25-MiB-SQLite-End-to-End, Mehrtab-
Koordination des Moduls, Prozessabbruchprüfungen, atomare IndexedDB-Operationen,
SQL-Transaktionen und ResolveCommit im kompilierten Kontext
(`Phase051_TestReport.md`). PBKDF2 (600.000 Iterationen, SHA-256) wurde im
kompilierten Notizen-Kontext zusätzlich beobachtet. Der Bridge-Test allein
belegt keine 64-MiB-SQLite-Datenbank; unverändert gilt die 25-MiB-End-to-End-
Grenze.

## IDE-F5-Prüfung (Abschnitt 13)

**Nicht ausgeführt.** Konkrete Einschränkung: Die Computer-Use-Steuerung konnte
die IDE nicht bedienen. `cua.listWindows()` und `cua.listApps()` lieferten keine
Fenster; der Startversuch von `SpiderBasic.exe` scheiterte mit
`actions are blocked while the desktop is locked or secure` (gesperrter bzw.
gesicherter Desktop). Weder `dist\phase051\package\examples\spiderbasic\SecureSQLite_Basic.sb`
noch `SecureSQLite_Notes.sb` wurden über den IDE-Webserver ausgeführt. Ersatz
sind der reguläre Compiler (`sbcompiler.exe`), ein HTTP-Server (Node-Runner und
`Start-Server.ps1`) und Edge; sie werden **nicht** als IDE-F5-Nachweis
gewertet. Es wurden keine Sicherheitsänderungen zur Umgehung vorgenommen.

Manuelle Nachholung: in SpiderBasic 4.00 die Datei laden und F5 drücken. Für
die Notizen-Anwendung muss `secure-sqlite\` neben der von der IDE erzeugten
HTML-Datei liegen (sonst erscheint die Meldung „Komponente konnte nicht geladen
werden“). Ob und wie die IDE ihr Ausgabeverzeichnis auf `Website\` setzen lässt,
wurde nicht geprüft.

## Bekannte Einschränkungen

- IDE-F5 nicht ausgeführt; Edge ist der einzige Referenzbrowser; keine
  mobilen Browserprüfungen.
- Quota- und Commit-Fehler sind simuliert (siehe oben).
- Der Test der Inaktivitätssperre verwendet 5–6 Sekunden; der 15-Minuten-Standard
  wurde nicht abgewartet, nur als Voreinstellung bestätigt.
- Die Existenzprüfung des Datenbestands erfolgt mit einem Zufallspasswort und
  unterscheidet „leer“ nicht von „unvollständig“ (Erstellen bleibt durch
  `STORAGE_CONFLICT` geschützt).
- Suche: Groß-/Kleinschreibung nur für ASCII.

## Abschlussbewertung

**PASS** für die isolierte Entwicklungsabnahme der Referenzanwendung: Die
Anwendung ist vollständig, verwendet nur die öffentliche API, kompiliert mit
SpiderBasic 4.00, besteht alle verbindlichen Edge-Anwendungsprüfungen und die
Node-Gesamtsuite (106/106), und es gibt keine ungelösten sicherheitskritischen
Befunde. Die nicht ausführbare IDE-F5-Prüfung ist dokumentiert und bei sonst
vollständigen Nachweisen kein Blocker. Keine Produktionsfreigabe. Nächste Phase
laut Plan: 0.9.0 – Release Candidate.
