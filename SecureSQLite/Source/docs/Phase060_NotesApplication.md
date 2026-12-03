# Phase 0.6.0 – SecureSQLite-Notes-Anwendung (historische Projektstruktur)

## Status: PASS – isolierte Entwicklungsphase

Keine Produktionsfreigabe, kein Git-Commit. Alle Daten sind synthetisch.
Die Anwendung verwendet ausschließlich die öffentliche API des in Phase 0.5.1
bereitgestellten Modulpakets. **Am SecureSQLite-Modul wurde nichts geändert**
(keine Änderung an `src/`, `spiderbasic/SecureSQLite.pbi` oder
`spiderbasic/SQLite.pbi`; SQLCipher-/WASM-Hashes unverändert).

Aktueller Projektpfad seit Phase 1.0.0:
[`Demo/SecureSQLite_Notes`](../../Demo/SecureSQLite_Notes/SecureSQLite_Notes_README.md).
Testergebnisse: [Phase060_TestReport.md](Phase060_TestReport.md).

## Historische Projektstruktur und Bereitstellung

Die hier dokumentierte Phase-0.6.0-Prüfung verwendete damals das separate
Projekt `Module\SecureSQLite_Notes\`. Seit der Integration in Phase 1.0.0 ist
`Demo\SecureSQLite_Notes\` maßgeblich; die Demo bindet nun das Hauptmodul über
einen relativen Pfad ein und enthält keine separat gepflegte Modulkopie.

| Pfad | Inhalt |
|---|---|
| `SecureSQLite_Notes.sb` | gesamte Anwendung (UTF-8 mit BOM) |
| `SecureSQLite\` | **unverändert** aus `dist\phase051\package` kopiertes Modulpaket (`spiderbasic`, `secure-sqlite`, `docs`, `licenses`) |
| `Build-Website.ps1` | kompiliert mit dem regulären SpiderBasic-4.00-Compiler nach `Website\` (ohne Node.js) |
| `Start-Server.ps1` | minimaler lokaler HTTP-Server für `Website\` (PowerShell) |
| `Website\` | Kompilat, SpiderBasic-Laufzeit und Kopie von `secure-sqlite\` |

`SecureSQLite\scripts\Build-Phase060.ps1` baut zuerst das Modulpaket
(`Build-Phase051.ps1`), kopiert es ins Projekt, ruft `Build-Website.ps1` auf,
prüft SQLCipher-JavaScript- und Embedded-WASM-Hash, durchsucht das Projekt auf
Test-Hooks/absolute Entwicklungspfade/`node_modules` und erzeugt zusätzlich eine
Testvariante `dist\phase060\test` (identisches Kompilat, aber Modul-Testbaum mit
Diagnose für kontrollierte Fehlerprüfungen). Diese Testvariante ist nicht Teil
des Projekts.

Die Bridge wird nicht vorausgesetzt: `EnsureBridge()` lädt
`secure-sqlite/src/phase050/secure-sqlite-bridge.js` relativ zu
`document.baseURI`. Fehlt sie, zeigt die Anwendung eine Fehlermeldung
(`ERR_BRIDGE_MISSING`) und bleibt ohne Funktion.

## Datenmodell

Eine Tabelle, parametrisierte Anweisungen, ISO-8601-UTC-Zeitstempel:

```sql
CREATE TABLE notes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 200),
  content TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL);
CREATE INDEX notes_updated_at ON notes (updated_at DESC, id DESC);
```

Benutzereingaben gelangen nur über `BindString()`/`BindLong()` in SQL. Die
Suche escaped `\`, `%` und `_` und verwendet `LIKE … ESCAPE '\'`. Datumsangaben
werden in SQLite per `strftime(…,'now')` gesetzt und im Browser lokal
(`de-DE`) angezeigt. Beim Öffnen prüft die Anwendung die Struktur: leere
Datenbank → Struktur anlegen und committen (Wiederaufnahme nach unterbrochener
Erstellung); `notes` vorhanden → öffnen; andere Tabellen → Datenbank als
fremd erkennen, nicht verändern und sperren.

## Zentrale Jobsteuerung

Es gibt höchstens **einen** laufenden Job (`CurrentJob`) und höchstens eine
Aktionskette (`ChainActive`). `Launch(Job, Step)` ordnet dem Job einen
benannten Schritt zu (`#St_…`); liefert `Start…()` 0, wird der Fehler
(`ErrorName()`) wie ein fehlgeschlagener Job an denselben Schritt gegeben.
Ein SpiderBasic-Timer (30 ms) ruft `PollJob()` auf, das `GetJobStatus()`
auswertet, den Schritt (`StepDone()`) mit Ergebnis oder `JobErrorName()`
ausführt und danach **genau einmal** `FinishJob()` aufruft. Ergebnisse
(Zeilen, Backup-Puffer) werden vor `FinishJob()` gelesen. Gespeichert bleiben
nur die Notiz-IDs der Liste und die zuletzt geladene Notiz (zur Erkennung nicht
gespeicherter Eingaben); beides wird beim Sperren geleert.

| Aktion | Schrittfolge |
|---|---|
| Start/Prüfung | `StartOpen` (Zufallspasswort) → `Probe` |
| Erstellen | `StartCreate` → `StartUpdate`(Tabelle) → `StartUpdate`(Index) → `StartCommit` → `StartQuery`(Liste) |
| Entsperren | `StartOpen` → `StartQuery`(Schema) → `StartQuery`(Liste) |
| Speichern/Löschen | Bind → `StartUpdate` → `StartCommit` → `StartQuery`(Liste) → `StartQuery`(Notiz) |
| Sperren | `StartGetState` → [`StartResolveCommit` \| `StartCommit`] → `StartLock` → `StartGetState` (Verifikation) |
| Passwortwechsel | `StartChangePassword` |
| Export | `StartExportBackup` → `TakeBuffer` → Download |
| Import | `StartValidateBackup` → `StartImportBackup` → `StartOpen` → … |

Mehrfachausführung wird verhindert durch: `Busy()` in jedem Handler,
deaktivierte Gadgets während Operationen und eine Beruhigungszeit der Liste
(siehe Integrationsbefunde). Gesteuert wird ohne blockierende Schleifen.

## Persistenzverhalten

Nach jeder erfolgreichen `INSERT`/`UPDATE`/`DELETE`-Anweisung folgt sofort
`StartCommit()` mit einer eindeutigen Operations-ID
(`notes-<Zeit>-<Zufall>-<Zähler>`). Erst die Bestätigung setzt „Gespeichert“.

Nach einem fehlgeschlagenen Commit liest die Anwendung `StartGetState()` und
ordnet ein:

| Befund | Zustand | Weiteres |
|---|---|---|
| `failed` | Fehlgeschlagen, Sitzung unbrauchbar | nur „Seite neu laden“ |
| `STORAGE_COMMIT_UNKNOWN` oder `pendingCommit` mit anderem Fehler | Unklar | nur „Speicherzustand prüfen“ → **einmalig** `StartResolveCommit()`: `Commit_Confirmed` → Gespeichert; sonst bleibt „Unklar“. Kein Auto-Retry. |
| `STORAGE_QUOTA_EXCEEDED`/`STORAGE_TRANSACTION_ABORTED` | Fehlgeschlagen | „Jetzt speichern“ wiederholt **ausdrücklich** mit derselben Operations-ID |
| sonst | Fehlgeschlagen | „Jetzt speichern“ mit neuer Operations-ID |

Das Modul sperrt `exec`/`query` solange ein Commit unaufgelöst ist
(`ERR_COMMIT_PENDING`); die Oberfläche deaktiviert dann Bearbeiten, Suche und
Auswahl. Bearbeitungsfelder bleiben sichtbar.

## Sperren und Inaktivität

`RequestLock(Grund)` (manuell, Inaktivität oder fremde Datenbank) leert und
verbirgt sofort Liste, Titel, Inhalt, Suche, Passwortfelder und Dialoge
(`HideSensitive()`), setzt `LockRequested` (blockiert neue Aktionen) und wartet,
bis die laufende Kette endet. Anschließend:

1. `StartGetState` – bei `failed`/offener Transaktion Abbruch,
2. `pendingCommit`: bei bekanntem Fehlschlag expliziter Commit-Wiederholungsversuch
   (gleiche ID), bei unbekanntem Ausgang genau eine `StartResolveCommit`-Auflösung,
3. `hasUncommittedChanges`: `StartCommit`,
4. `StartLock`,
5. Verifikation: `StartGetState` auf das alte Handle muss `ERR_BRIDGE_HANDLE`
   liefern; erst dann gilt die Sperrung als abgeschlossen,
6. Anmeldeseite.

Misslingt ein Schritt, bleiben die Inhalte verborgen; die Anwendung nennt den
Fehlercode und sagt ausdrücklich „NICHT kryptografisch gesperrt“. Angeboten
werden „Erneut sperren“ und „Seite neu laden“ (zweistufige Bestätigung); bei
manueller Sperrung und gespeichertem Zustand zusätzlich „Zurück zu den Notizen“.
Unbestätigte Änderungen werden nie stillschweigend verworfen; nur das
ausdrückliche Neuladen verwirft sie.

Aktivität: `pointerdown`, `keydown`, `wheel`, `touchstart`, `input`. Die
Leerlaufzeit ist das Maximum aus `Date.now()`- und `performance.now()`-Differenz.
Standard 900 s; ein URL-Parameter `idleSeconds` (3–899) kann nur verkürzen. Ein
erfolgreiches Entsperren zählt als Aktivität.

## Passwörter

Passwörter werden nur aus den Passwortfeldern gelesen, unmittelbar an
`Start…()` übergeben und die Felder und lokalen Variablen sofort geleert. Der
Import hält das Backup-Passwort bis zum Öffnen des wiederhergestellten Bestands
in einer globalen Variable (Sekunden) und leert sie danach auch bei Fehlern.
Es gibt keine Speicherung in `localStorage`, `sessionStorage`, Cookies, Dateien
oder Protokollen. Die Anwendung schreibt keine Konsolenausgaben.

## Fehlerbehandlung

`Describe()` übersetzt öffentliche Fehlercodes in deutsche Meldungen und hängt
nur den Code an: `ERR_ENVELOPE_AUTH` (kontextabhängig: Entsperren,
Passwortwechsel, Export, Backup), `ERR_ENVELOPE_PASSWORD`,
`ERR_BACKUP_AUTH`/`ERR_BACKUP_FORMAT`/`ERR_BACKUP_VERSION`, `STORAGE_BUSY`,
`STORAGE_CONFLICT`, `STORAGE_COMMIT_UNKNOWN`, `STORAGE_QUOTA_EXCEEDED`,
`STORAGE_TRANSACTION_ABORTED`, `STORAGE_UNAVAILABLE`/`STORAGE_BLOCKED`/
`STORAGE_VERSION_UNSUPPORTED`/`ERR_STORAGE_LOCK_UNAVAILABLE`/
`ERR_CRYPTO_UNAVAILABLE`/`ERR_INITIALIZATION`, `STORAGE_DATASET_INCOMPLETE`
u. a., `ERR_COMMIT_PENDING`, `ERR_UNCOMMITTED_CHANGES`, `ERR_SESSION_STATE`.
`JobError()`-Texte werden nicht angezeigt. Ein unbekannter Code ergibt eine
generische Meldung mit Code; es gibt keine Fallbacks, die Fehler umgehen.

## Start und Datenbestandsprüfung

Die öffentliche API hat keine Funktion „Datenbestand vorhanden?“. Die
Anwendung öffnet deshalb einmal mit einem zufälligen 24-Byte-Passwort
(`crypto.getRandomValues`): `ERR_ENVELOPE_AUTH` ⇒ Bestand vorhanden ⇒
Passwortabfrage; `STORAGE_DATASET_INCOMPLETE`/`STORAGE_SNAPSHOT_MISSING` ⇒ kein
lesbarer Bestand ⇒ Erstellen wird angeboten; `STORAGE_BUSY` ⇒ Hinweis und
„Erneut versuchen“; jeder andere Fehler ⇒ Fehlermeldung ohne Erstellungsangebot.
Ein zufälliges Passwort passt nicht; träfe es dennoch, würde die Sitzung sofort
freigegeben. „Leer“ und „unvollständig/beschädigt“ sind so nicht unterscheidbar,
was unkritisch ist, weil `StartCreate()` nur in leeren Namespaces gelingt
(sonst `STORAGE_CONFLICT`, Bestand unverändert; Test: Datensatz-Kopfzeile in
IndexedDB gelöscht, Erstellen abgewiesen, Snapshots/Schlüsselpakete unverändert).

## Integrationsbefunde (keine Moduländerungen nötig)

| # | Befund | Ursache | Korrektur in der Anwendung | Regressionstest |
|---|---|---|---|---|
| 1 | Nach dem Speichern wurde zeitweise die zuvor ausgewählte, falsche Notiz in den Editor geladen. | SpiderBasic-`ListViewGadget`: nach `ClearGadgetItems()`/`AddGadgetItem()` und programmatischem `SetGadgetState()` trifft ein Auswahlereignis verzögert mit veraltetem `GetGadgetState()`-Index ein. | Auswahlereignisse werden nach Listenänderungen bis 250 ms nach Ende der Kette ignoriert; die Markierung wird erst danach gesetzt (`ListMuted`, `PendingSelect`). | „Notiz bearbeiten“ (zuvor reproduzierbar fehlerhaft, 12-Runden-Stresslauf fehlerfrei) |
| 2 | Umlaute erschienen als `Ã¤`. | Quelltext ohne UTF-8-BOM wird als ANSI gelesen. | Quelltext mit BOM; im README dokumentiert. | Erststart/Unicode-Test |
| 3 | Lösch-Bestätigungsleiste war ohne Auslöser sichtbar. | Container nicht initial verborgen. | `HideGadget()` beim Aufbau. | Screenshot-/Löschen-Test |
| 4 | Nach Backup-Fehler musste die Datei neu gewählt werden. | Auswahl wurde mit dem Passwort verworfen. | Nur Passwort/Ziel werden verworfen; die verschlüsselte Datei bleibt bis zum Verlassen des Dialogs. | „Älteres Backup“ |

Weitere Beobachtungen: Nach einem eindeutig fehlgeschlagenen Commit hält das
Modul ausstehenden Zustand und sperrt Abfragen (siehe oben); das PBI-Modul
bietet keine Existenzprüfung (Vorschlag für Phase 0.9.0: `StartInspect()` o. ä.,
**nicht** umgesetzt).

## Sicherheitsrelevante Hinweise

- Keine neue Kryptografiearchitektur; keine Test-Hooks im Projekt (Build-Scan,
  Laufzeitprüfung `diagnostics` fehlt an der Produktionsbridge).
- Nicht sensible Statusattribute am `<body>` (`data-notes-view`,
  `data-notes-save-state`, `data-notes-busy`, `data-notes-access-mode`,
  `data-notes-last-backup` mit Dateinamen) dienen der Automatisierung und
  enthalten weder Inhalte noch Passwörter.
- Beim Sperren leert die Anwendung DOM-Inhalte (geprüft in Edge: Titel/Inhalte
  nicht mehr in HTML oder Feldwerten).
- Browser-Warnung beim Verlassen mit unbestätigten Änderungen ist eine
  Best-Effort-Warnung, kein Speicherpfad.
