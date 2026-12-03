# SecureSQLite Notes demo

Eigenständige SpiderBasic-4.00-Demo für Notizen mit dem aktuellen SecureSQLite-
Hauptmodul (Quelltext, kein vorkompiliertes Ergebnis). Die verschlüsselte
SQLite-Datenbank wird dauerhaft im Browser gespeichert. Die Demo zeigt die
öffentliche API und dient als Integrationsbeispiel.

> Nur synthetische Testdaten verwenden. Dies ist ein isolierter
> Entwicklungsstand ohne Produktionsfreigabe.

## Quelltext ohne eigene JavaScript-Programmierung

`SecureSQLite_Notes.sb` besteht aus regulärem SpiderBasic-Code, SQL-Anweisungen
und Aufrufen der öffentlichen SecureSQLite-API. Fenster, Gadgets, Ereignisse,
Timer, Suche, Eingabeprüfung, Inaktivitätsüberwachung, Dateiauswahl,
Backup-Download und Backup-Einlesen verwenden SpiderBasic-Befehle
(`OpenFileRequester()`, `ReadFile()`, `ReadData()`, `CreateFile()`,
`WriteData()`, `ExportFile()`, `ProgramParameter()`, `FormatDate()`). Zeitstempel
werden in UTC gespeichert und von SQLite (`strftime(…, 'localtime')`) in der
lokalen Zeitzone angezeigt. Die Demo greift nicht auf die JavaScript-Bridge,
IndexedDB, Web Crypto, Schlüssel, Session-Objekte oder Test-Hooks zu.

Zwei einzeilige JavaScript-Blöcke bleiben bestehen; sie sind im Quelltext mit
`JAVASCRIPT REQUIRED` gekennzeichnet:

| Prozedur | Zeile | Grund |
|---|---|---|
| `SetDirtyGuard()` | `window.onbeforeunload` | SpiderBasic besitzt keinen Befehl für das Browser-Ereignis `beforeunload` (Warnung vor dem Schließen mit unbestätigten Änderungen). |
| `ReloadPage()` | `location.reload()` | SpiderBasic besitzt keinen Befehl zum Neuladen der Seite; das Neuladen ist der einzige Weg, eine nicht speicher- oder sperrbare Sitzung zu verwerfen. |

Vor der Laufzeitinitialisierung prüft die Demo mit
`SQLite::IsSupported()` die technischen Browser-Voraussetzungen. Bei
fehlenden Funktionen zeigt sie `SQLite::MissingFeatures()` an und
setzt den Start nicht fort. Die Namen (z. B. `Secure Context`, `Web Crypto
API`, `Web Locks API`, `IndexedDB` und `WebAssembly`) sind sprachunabhängig.
Ein positives Ergebnis garantiert weder verfügbaren Speicher noch erfolgreiche
Library-, Kryptografie- oder Datenbankoperationen.

Die Demo setzt keine `data-*`-Testattribute. Ihren Zustand zeigt sie sichtbar an
(Seite, Speicherzustand, „⏳ Bitte warten …“).

## Verwendung (SpiderBasic-Quellcode)

Die Demo wird **als SpiderBasic-Quellcode** bereitgestellt, nicht als
vorkompilierte Website. Sie muss vor der Verwendung mit SpiderBasic 4.00
kompiliert werden:

1. `SecureSQLite_Notes.sb` in der SpiderBasic-IDE öffnen.
2. Mit SpiderBasic 4.00 kompilieren (Webanwendung) und starten.
3. Die erzeugte Anwendung über HTTP im Browser öffnen
   (Referenzbrowser: Microsoft Edge).

Der Ordner `Libraries` neben dem Quelltext enthält die SecureSQLite-Laufzeit
(JavaScript, SQLCipher, WASM; 18 Dateien, identisch mit `Libraries` im
Projekt-Root). Das Modul lädt `Libraries/secure-sqlite-bridge.js` **relativ zur
erzeugten HTML-Datei**.

**Wichtig – Libraries bereitstellen:** Der SpiderBasic-Compiler kopiert diesen
Ordner nicht (nachgeprüft: `/COPYLIBRARIES` kopiert nur die SpiderBasic-eigene
Laufzeit). Beim Export einer Webanwendung muss der vollständige Ordner
`Libraries` daher **zusätzlich neben die erzeugte HTML-Datei kopiert werden**,
mit unveränderter interner Struktur; er darf keine SpiderBasic-Compilerdateien
enthalten. Die Auslieferung über den Webserver der IDE (F5) wurde **nicht
geprüft**: Ob die IDE `Libraries` neben der Quelldatei oder aus ihrem
Ausgabeverzeichnis bereitstellt, ist nicht nachgewiesen. Fehlt der Ordner am
erwarteten Ort, zeigt die Anwendung die Meldung `ERR_BRIDGE_MISSING` statt eines
unsicheren Ersatzes. Nachgewiesen ist der Weg „mit `sbcompiler.exe` kompilieren,
`Libraries` und die SpiderBasic-Laufzeit neben die HTML-Datei legen, über einen
lokalen HTTP-Server öffnen“.

Die Quelldatei muss als **UTF-8 mit BOM** gespeichert bleiben, sonst werden
Umlaute vom Compiler falsch übersetzt.

## Projektstruktur

```text
Demo/SecureSQLite_Notes/
  SecureSQLite_Notes.sb    Quelltext (UTF-8 mit BOM)
  README.md                diese Anleitung
  Libraries/               SecureSQLite-Laufzeit (Kopie von ..\..\Libraries, 18 Dateien)
```

Die Anwendung bindet das Hauptmodul über `..\..\SecureSQLite.pbi` ein; es gibt
keine Kopie des Moduls in der Demo. `Libraries` im Projekt-Root ist die einzige
maßgebliche Quelle der Laufzeit; der Ordner in der Demo ist eine unveränderte
Kopie davon.

Die Anwendung nutzt ausschließlich die öffentliche API
(`SQLite::Create()`, `SQLite::JobStatus()`, `SQLite::FinishJob()` usw.). Sie enthält
keine absoluten Entwicklungspfade und keine Test-Hooks.

## Voraussetzungen

- SpiderBasic 4.00 zum Kompilieren.
- Aktueller Browser im sicheren Kontext mit `Web Crypto API`,
  `crypto.getRandomValues()`, `crypto.subtle`, `Web Locks API`, `IndexedDB`
  (einschließlich Namespace-Aufzählung), `WebAssembly`, `URL`, `TextEncoder`
  und `TextDecoder` (Referenzbrowser: Microsoft Edge). Fehlt eine dieser
  Funktionen, meldet die Anwendung das und bietet **keinen** unsicheren Ersatz
  an.
- Ein HTTP-Server (kein `file:`-URL), z. B. der Webserver der IDE oder ein
  beliebiger lokaler Server.
- Node.js und das Verzeichnis `Source` werden nicht benötigt.

## Bedienung

### Datenbankverwaltung

- **Start:** Die Anwendung initialisiert SecureSQLite und prüft den Datenbestand
  für den Datenbanknamen (Standard `SecureSQLite_Notes`). Der Name darf 1–64
  Zeichen aus `A–Z a–z 0–9 . _ -` enthalten; „Prüfen“ prüft einen geänderten Namen.
- Die Prüfung erfolgt passwortfrei und ohne Schlüsselableitung. Ein leerer
  Namespace bietet die Neuanlage an, ein strukturell konsistenter Bestand die
  Passwortabfrage. Ein unvollständiger Bestand oder Speicherfehler wird
  ausdrücklich gemeldet; er wird weder als leer behandelt noch überschrieben.
- **Erstmalige Verwendung:** „Neue Datenbank erstellen“ mit Passwort
  (mindestens 10, höchstens 1024 Zeichen) und Wiederholung.
- **Vorhandener Datenbestand:** Passwortabfrage. Ein falsches Passwort wird
  abgewiesen, es entsteht nie eine neue Datenbank.
- **Beschädigter oder nicht authentifizierbarer Bestand:** wird niemals
  automatisch ersetzt. Das Neuanlegen unter demselben Namen wird mit
  `STORAGE_CONFLICT` abgewiesen.
- Pro Datenbankname ist nur ein Fenster/Tab exklusiv geöffnet; ein zweites
  Fenster erhält „bereits in einem anderen Fenster geöffnet“ (`STORAGE_BUSY`).

### Notizen

Neue Notiz, Anzeigen, Bearbeiten, Löschen (mit Bestätigung), Suche (Titel und
Inhalt; Wildcard-Zeichen `%` und `_` werden wörtlich gesucht) und Liste der
neuesten 500 Notizen. Titel höchstens 200, Inhalt höchstens 200.000 Zeichen.
Alle SQL-Anweisungen sind parametrisiert.

Hinweis: Die Suche ignoriert Groß-/Kleinschreibung nur für ASCII-Buchstaben
(SQLite-`LIKE`); „ä“ findet nicht „Ä“. Zeitstempel erscheinen als
`TT.MM.JJJJ HH:MM:SS` in der lokalen Zeitzone.

### Speicherzustand (unten links)

| Anzeige | Bedeutung |
|---|---|
| ✔ Gespeichert | Der dauerhafte Commit wurde bestätigt. |
| … Speicherung läuft | Ein Commit läuft; keine weitere Aktion möglich. |
| ● Ungespeicherte Änderungen | Die Änderung ist ausgeführt, aber noch nicht dauerhaft bestätigt. |
| ✖ Speicherung fehlgeschlagen | Der Commit schlug eindeutig fehl. „Jetzt speichern“ wiederholt ihn ausdrücklich. |
| ? Speicherzustand unklar | Unbekannter Ausgang. „Speicherzustand prüfen“ (ResolveCommit) wird nur auf Klick einmal ausgeführt; es gibt keine automatische Wiederholung. |
| 🔒 Datenbank gesperrt | Keine Sitzung offen; Passwort erforderlich. |

Jede erfolgreiche Änderung (neu, bearbeitet, gelöscht) wird sofort dauerhaft
committet. Es wird nicht auf `beforeunload` vertraut; der Browser-Hinweis beim
Verlassen mit unbestätigten Änderungen ist nur eine Warnung.

### Sperren und Inaktivität

„Datenbank sperren“ und die Inaktivitätssperre (Standard **15 Minuten**,
unter „Sicherheit und Backup“ auf 1–60 Minuten einstellbar, gilt bis zum
Neuladen) verbergen und leeren sofort alle sensiblen Inhalte, blockieren neue
Operationen, schließen laufende Operationen kontrolliert ab, prüfen den
Commit-Zustand, sperren über die öffentliche API und prüfen, dass die Sitzung
tatsächlich geschlossen ist. Schlägt das fehl, bleiben die Inhalte verborgen und
die Anwendung sagt ausdrücklich, dass **nicht** kryptografisch gesperrt wurde.
Nicht gespeicherte Eingaben im Eingabebereich (noch nicht an die Datenbank
übergeben) werden beim Sperren verworfen.

Als Aktivität zählt jedes Gadget-Ereignis des Benutzers (Klick, Listenauswahl,
Tastatureingabe in Eingabefeldern). Reine Mausbewegung oder Scrollen ohne Klick
zählt nicht. Die Inaktivitätszeit wird aus den Timerschritten aufsummiert: eine
rückwärts gestellte Systemuhr wird ignoriert, ein Vorsprung (z. B. nach dem
Ruhezustand) zählt als Inaktivität.

Für Tests kann die Inaktivitätszeit per URL verkürzt werden, z. B.
`SecureSQLite_Notes.html?idleSeconds=10`. Der Parameter kann den Standard nur
verkürzen (3–899 Sekunden), nie verlängern. `?db=Name` wählt einen anderen
Datenbanknamen.

### Passwortwechsel

„Sicherheit und Backup“ → bisheriges Passwort, neues Passwort,
Wiederholung. Danach gilt das neue Passwort. Der Datenbankschlüssel wird dabei
nicht rotiert; es werden nur die Schlüsselhülle und das Passwort geändert.

### Backup und Wiederherstellung

- **Export** („Sicherheit und Backup“): verschlüsselte Datei
  `SecureSQLite_Notes_Backup_JJJJ-MM-TT_HHMMSS.ssbackup` vom bestätigten
  Datenbestand; erfordert das aktuelle Passwort. Es entstehen keine
  unverschlüsselten Datenbankdateien.
- **Import** (Anmeldeseite → „Backup einspielen …“): Datei auswählen, Backup-
  Passwort eingeben, Ziel-Datenbankname wählen. Das Backup wird vollständig
  geprüft und **nur in einen leeren Speicherbereich** eingespielt; danach wird der
  wiederhergestellte Bestand geöffnet. Ein belegter Bereich wird nie
  überschrieben (`STORAGE_CONFLICT`). Ersetzen vorhandener Daten ist nicht
  implementiert.
- Backups sind verschlüsselt. Zur Wiederherstellung wird das Passwort benötigt,
  das zum Backup gehört; ältere Backups können nach einem Passwortwechsel das
  frühere Passwort benötigen. Vergessene Passwörter können nicht
  wiederhergestellt werden.

## Jobsteuerung

Alle Datenbankoperationen laufen asynchron über den Startaufruf → `SQLite::JobStatus()`
→ `FinishJob()`. Eine zentrale Steuerung (`Launch`, `PollJob`, `StepDone`) hält
höchstens einen laufenden Job, ordnet jedem Job einen benannten Schritt zu und
gibt jeden abgeschlossenen Job genau einmal frei. Ein SpiderBasic-Timer fragt
alle 30 ms ab; es gibt keine blockierenden Warteschleifen. Während einer
Operation sind die Bedienelemente deaktiviert und Mehrfachklicks wirkungslos.
Die vollständigen API-Abläufe sind in der SecureSQLite-HTML-Dokumentation
unter „Anleitungen“ beschrieben.

## Fehlermeldungen

Fehlercodes der öffentlichen API werden in verständliche deutsche Meldungen
übersetzt (falsches Passwort, fehlende Browserunterstützung, `STORAGE_BUSY`,
`STORAGE_CONFLICT`, fehlerhafte Backup-Datei, fehlgeschlagene Speicherung,
unbekannter Commit-Ausgang, fehlgeschlagene Sperrung, unzulässiger
Sitzungszustand). Meldungen enthalten nur den öffentlichen Fehlercode, keine
Schlüssel- oder Passwortinformationen.

## Bekannte Einschränkungen

- Keine Produktionsfreigabe; nur synthetische Daten.
- IDE-F5-Ausführung nicht geprüft.
- Die Inspect-Prüfung ist eine strukturelle Momentaufnahme, keine
  Passwortauthentifizierung und kein Beweis, dass SQLite-Daten entschlüsselt
  werden können. Eine parallele Änderung kann nach der Prüfung stattfinden;
  atomare Konfliktprüfungen beim Erstellen bleiben verbindlich.
- Nach einem eindeutig fehlgeschlagenen Commit sperrt das Modul weitere
  Abfragen, bis „Jetzt speichern“ gelingt. Nach einem unbestätigten, unbekannten
  Commit bleibt nur „Seite neu laden“ (die unbestätigte Änderung geht dann
  verloren).
- Die Inaktivitätseinstellung wird nicht gespeichert.
- Die Inaktivitätsüberwachung erkennt weder reine Mausbewegungen noch
  Scrollen ohne Klick; sie sperrt dann früher, nie später als zuvor.
- Die öffentliche Fähigkeitsabfrage prüft nur das grundsätzliche Vorhandensein
  der erforderlichen Browserfunktionen. Sie garantiert weder verfügbaren
  Speicherplatz noch erfolgreiches Laden der Laufzeit oder erfolgreiche
  Datenbank- und Kryptografieoperationen.
- Suche: Groß-/Kleinschreibung nur für ASCII.
- Keine umfangreichen mobilen Browserprüfungen; keine Cloud-Synchronisation,
  automatische Backups, Recovery-Keys oder DEK-Rotation.
