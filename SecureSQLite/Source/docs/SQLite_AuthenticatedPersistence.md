# Authentifizierte Snapshot-Persistenz

## Aktueller Status: Phase 0.4.7 PASS (isolierte Entwicklungsphase)

Verschlüsselter Backup-Export, vollständige Paketvalidierung und atomarer
Import in einen leeren Storage-Namespace sind implementiert und geprüft. Die
Wiederherstellung nutzt den aktuellen bestätigten Head, Snapshot, Commit und
das Passwort-Envelope; sie erfindet keine ältere Commit-Historie. Eine
Ersetzung vorhandener Datenbestände ist ausdrücklich nicht implementiert.
Paketformat, Sicherheitsprüfung und Testbelege stehen in
[SQLite_BackupPackageConcept.md](SQLite_BackupPackageConcept.md),
[Phase047_BackupRestore.md](Phase047_BackupRestore.md) und
[Phase047_TestReport.md](Phase047_TestReport.md). Das Ergebnis ist keine
Produktionsfreigabe oder allgemeine Sicherheitszertifizierung.

## Historisch: Phase 0.4.5.3 vor Phase 0.4.5.2e

### Damaliger Status: BLOCKED

Eine Persistenzkomponente ist noch nicht implementiert. Die bestehende
Snapshot-Erzeugung, NormalRestore und IndexedDB-Storage-Engine wurden
gezielt auf ihre Integrationsfähigkeit geprüft. Die Engine bietet jetzt
`readHeadAndSnapshot`: Head und referenzierter Snapshot werden in einer
readonly-Transaktion gelesen; fehlende oder ungültige Datensätze werden
explizit gemeldet. Die kryptografische und semantische Prüfung des
zurückgegebenen Paares bleibt Aufgabe der noch fehlenden Integration.

Zwei Unterschiede müssen vor einer sicheren Integration aufgelöst werden:

1. `session.snapshot()` erhöht den privaten Snapshot-Generationszähler bereits
   nach Snapshot-Erzeugung, nicht nach IndexedDB-Commit. Ein tatsächlicher
   Transaktionsabbruch von Generation 2 ließ den persistenten Head auf 1;
   der nächste erzeugte Snapshot hatte Generation 3 und der nachfolgende
   CAS-Commit scheiterte mit `STORAGE_CONFLICT`. Die Architektur benötigt
   eine abgestimmte Trennung zwischen vorbereiteter und persistent
   bestätigter Generation, ohne die bestehende Restore-Policy zu schwächen.
2. Der bestehende NormalRestore benötigt eine geschlossene Quellsitzung und
   deren privaten, flüchtigen Vergleichszustand einschließlich bestätigter
   Revision, Generation und Snapshot-Fingerprint. Nach einem Seitenreload
   existiert dieser Kontext nicht mehr. Die bislang verabschiedete Policy
   verbietet, Vergleichszustand aus einem unbekannten Snapshot abzuleiten.
   Ein bloßes Wiederherstellen aus IndexedDB oder ein Umweg über
   `openExisting` erfüllt diese Vorgabe nicht.

Ein isolierter Reload-Bootstrap ist inzwischen ausdrücklich zulässig; seine
konkrete sichere Ausgestaltung ist noch offen. Ein
authentifizierter Snapshot allein beweist weder Aktualität noch die
ursprüngliche vertrauenswürdige Session-Historie. Es gibt keinen externen
Frischeanker und keinen vollständigen lokalen Anti-Rollback-Schutz.

Keine Fallback-Wiederherstellung, keine neue Schlüsselverwaltung und keine
Änderung der öffentlichen SpiderBasic-Module wurden implementiert.
Weitere Ergebnisse und Grenzen: [Phase0453_Report.md](Phase0453_Report.md).

## Phase 0.4.5.2d – historische Sicherheitsanalyse

Ein isolierter Reload-Bootstrap wurde für die weitere Untersuchung
ausdrücklich zugelassen. Er darf die bestehende NormalRestore-Policy nicht
abschwächen oder umgehen und ist bislang nicht implementiert.

- **Authentizität:** Die bestehende HMAC-Prüfung bindet den Snapshot-Header
  einschließlich Dataset-Identität, Generation und Datenrevision sowie die
  verschlüsselten Datenbankbytes an den entsprechenden Schlüssel. Ein
  erfolgreich authentifizierter Snapshot ist nicht deshalb aktuell.
- **Konsistenz:** Head und referenzierter Snapshot können in einer
  IndexedDB-Transaktion gelesen werden. Persistente Verwaltungs- und
  Commit-Metadaten müssen gesondert gegen den authentifizierten Header und
  die interne Datenbankidentität/-revision geprüft werden; die Leseoperation
  selbst authentifiziert sie nicht.
- **Aktualität:** Ohne externen vertrauenswürdigen Frischeanker kann ein
  vollständiger Rollback lokaler Daten und Metadaten nicht sicher erkannt
  werden. Der flüchtige Vergleichszustand der vorherigen Session und seine
  Historie lassen sich nach Reload nicht allein aus dem Snapshot als
  vertrauenswürdige Historie rekonstruieren.
- **Schlüssel:** Der vorhandene KeyManager bietet Schlüsselbesitz und
  Snapshot-HKDF/HMAC. Eine passende Passwort- und geschützte
  Schlüsselpaketverwaltung für diesen Bootstrap ist im bestehenden
  Integrationspfad nicht vorhanden. Der ältere Passphrase-Prototyp ist keine
  solche Schlüsselpaketverwaltung.
- **Sitzungsgrenze:** Ein neuer Bootstrap muss vor Veröffentlichung eines
  Datenbankkontexts authentifizieren und Integrität, Foreign Keys sowie
  interne Metadaten prüfen. Anschließendes NormalRestore muss weiterhin den
  etablierten privaten Vergleichszustand und seine Prüfungen verwenden.

### Konkrete Voraussetzungen und Entscheidungspunkte

1. **Passwort und DEK:** `KeyManager.create()` erzeugt einen zufälligen DEK;
   `adopt()` übernimmt einen bereits verfügbaren 32-Byte-DEK. Der
   Snapshot-HMAC-Schlüssel wird aus diesem DEK abgeleitet, nicht unmittelbar
   aus einem Passwort. Für den regulären Pfad existiert noch kein
   implementiertes Passwortpaket, das den ursprünglichen DEK nach Reload
   authentifiziert entschlüsselt. Das vorgesehene Passwort-/Recovery-Paket
   ist laut `SQLite_BackupPackageConcept.md` ausdrücklich zurückgestellt;
   KDF-Parameter und Paketformat sind nicht freigegeben. Ein fest eingebauter
   Testschlüssel wäre kein Passwortnachweis und kein regulärer Pfad.
2. **Head-Wechsel:** `readHeadAndSnapshot()` liest Head und Snapshot in
   einer readonly-Transaktion; der Commit-Datensatz wird nicht darin gelesen.
   Nach deren Ende können andere Tabs einen neuen Head committen, während
   HMAC und Datenbank geprüft werden. Ein erneutes Lesen allein beseitigt das
   Rennen bis zur Veröffentlichung nicht. Es braucht ein festgelegtes,
   von *allen* beteiligten Schreibern eingehaltenes Koordinations- oder
   Validierungsprotokoll und eine Definition des maßgeblichen
   Veröffentlichungszeitpunkts.
3. **Nicht authentifizierte Verwaltung:** Ein konsistentes Paar aus Head,
   Snapshot und Commit kann auf Widersprüche geprüft werden, aber Head und
   Commit-Datensatz sind nicht selbst an den Snapshot-HMAC gebunden. Ein
   erfolgreicher Strukturvergleich belegt daher keine kryptografische
   Authentizität der Verwaltungsoperation und keine Aktualität.
4. **Neue Session:** NormalRestore verlangt eine bestehende geschlossene
   Quellsitzung samt privatem Vergleichszustand. Ein separater Bootstrap muss
   erst nach erfolgreicher Schlüssel-, Snapshot- und Datenbankprüfung einen
   neuen Kontext aus dem *tatsächlich geprüften* Zustand aufbauen; er darf
   weder den alten Session-Verlauf behaupten noch die unveränderte
   NormalRestore-Prüfung umgehen.

### Rollback- und Austauschfälle

Ein ohne passenden Schlüssel manipulierter Snapshot oder authentifizierter
Header wird durch die HMAC-Prüfung abgelehnt. Ein Austausch gegen einen anderen
gültig authentifizierten Snapshot lässt sich anhand einer unabhängig
verbindlichen Dataset-Identität und tatsächlich geprüfter Metadaten begrenzen;
eine solche Identitätsreferenz ist nach Reload nicht automatisch vorhanden.
Widersprüche zwischen Snapshot, Head und Commit lassen sich erkennen, soweit
die jeweiligen Felder geprüft werden; vollständig konsistent manipulierte
Verwaltungsdaten sind dadurch nicht kryptografisch belegt. Ein lokales
Zurücksetzen einzelner Generationen oder Revisionen ist nur bei erkennbarem
Widerspruch beziehungsweise vorhandenem unabhängigen Vergleichswert
nachweisbar. Ein vollständiger konsistenter Rollback aller IndexedDB-Stores
auf einen früheren gültigen Zustand ist ohne unabhängigen Frischeanker nicht
zuverlässig erkennbar. Diese Grenze ist bereits für die isolierte Evaluation
akzeptiert und wird nicht als vollständiger Rollback-Schutz ausgegeben.

### Technische Alternativen

- **Freigegebenes Passwortpaket:** Versioniertes, authentifiziertes
  Passwort-zu-DEK-Paket mit festzulegendem passwortbasierten KDF, Parametern,
  Schutz- und Fehlermodell. Es ermöglicht erneute Passwortprüfung ohne
  ungeschützte DEK-Speicherung, benötigt aber die noch ausstehende
  Passwort-/Schlüsselpaketarchitektur.
- **Unabhängiger Schlüsselanbieter:** Ein bereits vorhandener, nach Reload
  authentifizierter Anbieter könnte dem KeyManager einen DEK in einem
  eng begrenzten Besitzübergang zuführen. Dieser Anbieter ist derzeit nicht
  vorhanden; die Authentifizierung und das Eigentümerschaftsmodell müssten
  separat festgelegt werden.
- **Unabhängiger Frischeanker:** Ein außerhalb des rückrollbaren lokalen
  Bestands gehaltener vertrauenswürdiger Wert kann vollständigen Rollback
  erkennbar machen, ändert aber das bisher lokale Offline-Vertrauensmodell.
  Ohne ihn ist höchstens die oben beschriebene lokale Konsistenz und
  Authentizität nachweisbar.
- **Mehrfenster-Koordination:** Ein gemeinsames exklusives Protokoll für
  Bootstrap und alle Head-schreibenden Operationen oder ein explizit
  versioniertes Validierungs-/Übernahmeprotokoll kann einen veralteten
  Übernahmezeitpunkt verhindern. Eine nur vom Bootstrap gehaltene Sperre
  schützt nicht gegen Writer, die das Protokoll nicht verwenden; bei
  Nichtverfügbarkeit muss der Bootstrap geschlossen abbrechen.

**Historischer Entscheidungspunkt:** Welche Passwort-/DEK-Architektur und welches
verbindliche Mehrfenster-Koordinationsprotokoll sollen für den regulären
Bootstrap gelten? Soll weiterhin die bereits akzeptierte Grenze ohne
unabhängigen Frischeanker gelten, oder wird ein solcher Anker verlangt?
Bis diese Voraussetzungen definiert sind, bleibt der Bootstrap BLOCKED;
es wurden weder Passwortspeicherung noch ein provisorischer Schlüsselpfad
implementiert.

Die Architekturentscheidungen wurden anschließend für Phase 0.4.5.2e erteilt;
der aktuelle Implementierungsstatus steht unten.

Die verlangten Bootstrap-Browsertests einschließlich tatsächlicher Reloads,
falschem Passwort, manipulierten Datensätzen und konkurrierendem Commit sind
**NOT EXECUTED**, da kein regulärer Bootstrap- oder Passwortpfad vorhanden
ist. Früher bestandene Storage-/Node-Prüfungen sind keine Nachweise für diese
Tests. Keine Produktionsfreigabe.

### Ausgeführte Regressionen

- In integriertem VS-Code-Chromium 150 wurden mit synthetischen Daten
  Offset-Views und sofortige Puffer-Mutation für Initialisierung und Commit
  erneut direkt gegen die reguläre Storage Engine geprüft: beide Readbacks
  über neue Verbindungen waren bytegenau, ohne zusätzliche ArrayBuffer-Bytes.
- Identischer Op-ID-Replay war idempotent; geänderte erwartete Datenrevision
  und stale CAS ergaben `STORAGE_CONFLICT`. Commit-Auflösung ergab
  `Commit_Confirmed` beziehungsweise bei unbekannter Op-ID `Commit_Unknown`.
  Nach erneutem Öffnen blieb Head 2 mit zwei Snapshots erhalten. Die
  synthetische Testdatenbank wurde gelöscht. Dies sind direkte Einzelprüfungen,
  keine Bootstrap-, Mehrtab- oder vollständigen 0.4.5.2c-Fixture-Läufe.
- Node-Gesamtsuite: **87/87 PASS**. Syntaxprüfungen für Storage Engine und
  Adapter sowie `git diff --check` bestanden.
- SQLCipher-JavaScript-SHA-256:
  `57522152F9C1A0094346599F4301A4A16197B82551068F59A3949FC658B5013F`.
  Bereits extrahiertes WASM SHA-256:
  `29F23A15901BE98F9A42731EA42D9D903A89DA9FFE8858C5A27F4311E9801A44`.
  Der Hash des vorhandenen extrahierten WASM ist kein erneuter
  Extraktionsnachweis aus dem JavaScript.
- Für 0.4.5.2d wurde nur dieses Dokument geändert; keine Bootstrap-, SQLCipher-,
  WASM- oder PBI-Implementierung. Die Phase ist **nicht abgeschlossen**.

## Historisch: Phase 0.4.5.2e – isolierter Entwicklungsstand

Der Nutzer hat ein passwortgeschütztes KEK/DEK-Envelope, eine exklusive
Web-Locks-Single-Session pro Storage-Partition und die ausdrücklich begrenzte
NoAntiRollback-Eigenschaft nach Reload freigegeben. **Status: PASS für diese
isolierte Entwicklungsphase**, nicht für Produktion. Der neue Pfad bleibt eine
interne Evaluation und ist keine öffentliche SpiderBasic-API.

### Schlüsselumschlag

`src/phase0452e/key-envelope.mjs` implementiert ein internes, neues
experimentelles 124-Byte-Binärformat; bestehende Formate werden nicht
migriert. Alle Zahlen sind Big-Endian:

| Offset | Länge | Inhalt |
|---:|---:|---|
| 0 | 8 | Magic `SBKEY001` |
| 8 | 4 | Formatversion 1, Zweck 1, PBKDF2-SHA-256-Kennung 1, AES-256-GCM-Kennung 1 |
| 12 | 4 | PBKDF2-Iterationszahl |
| 16 | 16 | Dataset-Identität |
| 32 | 16 | Schlüsselidentität |
| 48 | 16 | zufälliger Salt |
| 64 | 12 | zufälliger AES-GCM-Nonce |
| 76 | 48 | verschlüsselter 32-Byte-DEK und 16-Byte-GCM-Tag |

Der vollständige 76-Byte-Header ist kanonische AES-GCM-AAD. Format und
Iterationszahl werden **vor** PBKDF2 validiert; in Version 1 ist ausschließlich
600.000 zulässig, als Unter- und Obergrenze. Die Untergrenze entspricht der
[OWASP-Empfehlung für PBKDF2-HMAC-SHA-256](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)
für Passwortspeicherung; sie ist keine Sicherheitsfreigabe dieses
Key-Wrapping-Designs. Der Browser-Einzeltest auf dieser Maschine benötigte
ca. 113 ms für Erstellung und 90 ms für Entsperrung, keine mobile Messung.
Das Passwort muss mindestens zehn Unicode-Codepunkte und höchstens 1024
UTF-16-Codeeinheiten enthalten; es wird nicht persistiert.

Der DEK wird mit dem vorhandenen `generateDataEncryptionKey()` erzeugt und
im vorhandenen KeyManager mittels `adopt()` übernommen. Der temporäre
DEK-Bytepuffer und kontrollierbare Passwort-Bytes werden überschrieben. Das
Passwort als JavaScript-String, Web-Crypto-Interna, Garbage Collection und
WASM-Kopien sind nicht zuverlässig löschbar. Der bestehende KeyManager
verwendet für Snapshot-HMAC HKDF-SHA-256 mit eigener
`SecurityLibrary/v1/snapshot-authentication/hmac-sha256`-Domain, während
SQLCipher den DEK verwendet; der vom Passwort abgeleitete KEK dient nur zum
Umschlag. Commit-HMAC verwendet die getrennte HKDF-Domain
`SecurityLibrary/v1/storage-commit-authentication/hmac-sha256`.
Alte Envelope- und Datenbankkopien bleiben
nach einem späteren Passwortwechsel grundsätzlich nutzbar.

### Web Locks

`src/phase0452e/storage-lock.mjs` bietet eine experimentelle exklusive
Namespace-Sperre mit dem Namen
`SecurityLibrary:phase0452e:storage:` gefolgt von der JSON-kodierten,
aufruferseitig bestimmten Namespace-Zeichenfolge. `ifAvailable` meldet
`STORAGE_BUSY`, fehlende Web Locks `ERR_STORAGE_LOCK_UNAVAILABLE`; es gibt
keinen localStorage-Fallback und keine forcierte Übernahme. Eine zusätzliche
`:mutations`-Sperre serialisiert konkurrierende Engine-Schreiboperationen,
ohne CAS zu ersetzen. Schema-Initialisierung, Dataset-Initialisierung, Commit
und Commit-Retention berücksichtigen die Namespace-Sperre; für das hier
verwendete Storage-Modell gibt es keine reguläre Dataset-Lösch-, Recovery-
oder Schlüsselmetadaten-Änderungsmethode. Mit einer aktiven Session gehaltene
Sperre wird erst nach Abschluss laufender Operationen und erfolgreicher
Session-/Dateibereinigung freigegeben. Ein anderer kooperierender Zugriff
erhält `STORAGE_BUSY`. Fehlen Web Locks, sind Schreibpfad und Bootstrap
gesperrt. Web Locks sind kooperativ und schützen nicht gegen beliebigen
bösartigen Code derselben Origin; sie koordinieren nur dieselbe
Storage-Partition.

### Persistenz und Bootstrap

`src/phase0452e/persistent-session.mjs` verwaltet eine SQLCipher-Session pro
IndexedDB-Namespace. Ein neues Dataset erhält einen zufälligen DEK und eine
zufällige Datenbankidentität. Head, Snapshot, initialer Commit und
Schlüsselumschlag werden in einer Transaktion gespeichert; für diesen neuen
Pfad müssen alle Stores zuvor leer sein. Es findet keine automatische
Migration oder Überschreibung vorhandener/beschädigter Daten statt.
Bestehende Legacy-Datensätze erhalten nicht stillschweigend einen Umschlag;
ohne diesen ist der neue Bootstrap nicht nutzbar.

Nach Reload gibt es keine entsperrte Session. Der Bootstrap erwirbt zuerst
die Namespace-Sperre, öffnet ausschließlich existierende IndexedDB ohne
Upgrade, liest Head, Snapshot, Commit und Envelope in einer Transaktion und
prüft deren strukturelle Konsistenz. Anschließend authentifiziert das
Passwort den Envelope, der DEK authentifiziert den Commit-Kontext und den
Snapshot; SQLCipher prüft interne Identität/Revision, Cipher- und
SQLite-Integrität sowie Fremdschlüssel. Vor der Freigabe werden alle
relevanten persistenten Daten unter der weiter gehaltenen Sperre erneut
gelesen und verglichen. Erst dann entsteht ein neuer vertrauenswürdiger
Session-Kontext. `expectedDatabaseIdentity` kann eine unabhängige
Identitätsreferenz bereitstellen; ohne sie ist die aus IndexedDB gelesene
Identität kein unabhängiger Vertrauensanker.

Die kanonische Commit-Authentisierung umfasst `SB-COMMIT-V1`, die 16-Byte-
Datenbankidentität, aktuelle und vorherige Snapshot-, Daten- und
Managementrevision als je 64-Bit-Big-Endian-Zahl, die längenpräfixierte
ASCII-Operations-ID und SHA-256 des vollständigen authentifizierten Snapshots.
Ein separater HKDF-abgeleiteter HMAC-SHA-256-Schlüssel authentifiziert diese
Bytes. Head und Commit werden außerdem gegen den Snapshot und die vorhandene
Historie geprüft; sichtbare neuere Datensätze widersprechen einem älteren Head.
Diese Prüfungen garantieren keine Aktualität nach einem vollständigen
Rollback.

NormalRestore bleibt ein eigenständiger Prozess mit seinen bestehenden
privaten Vergleichswerten. Nach erfolgreichem Bootstrap werden diese Werte aus
dem authentifizierten und SQLCipher-geprüften Snapshot aufgebaut, nicht
erfunden. Der persistente Session-Wrapper serialisiert Operationen. Nach
einem sicher abgebrochenen Commit behält er denselben Snapshot für eine
ausdrückliche Wiederholung mit derselben Operations-ID; bei `Commit_Unknown`
gibt es keine automatische Wiederholung. Eine bestätigte Auflösung wird vor
weiteren Operationen gegen den persistenten Head geprüft.

Bei regulärer Freigabe werden Verbindung, Schlüssel und temporäre Datei
bereinigt, bevor die Sperre freigegeben wird. Nach einem fatalen WASM-Fehler
bleibt die Session gesperrt; kontrollierbare fehlerhafte KeyManager-Puffer
werden überschrieben. Falls ein Close nicht sicher möglich ist, wird der
Fehler offengelegt und die Sperre nicht als erfolgreich freigegeben
ausgegeben. Eine garantierte Löschung interner JavaScript-/WASM-Kopien oder
ein sicheres Schließen einer beschädigten WASM-Instanz ist nicht zusicherbar.

### Praktische Evidenz und offene Arbeiten

- Node-Gesamtsuite: **93/93 PASS** einschließlich sechs neuer Tests:
  Roundtrip mit KeyManager, falsches Passwort, manipuliertes Tag, Salt und
  Nonce, unzulässige Version/KDF, abweichende Identitäten, unterschiedliche
  DEKs, Eingabemutation, Schlüsseltrennung, Commit-Bindung und Bereinigung
  eines kontrollierbaren KeyManager-Puffers bei fehlerhaftem Close. Die
  SQLCipher-Fehlermeldungen für absichtlich falsche Schlüssel sind erwartete
  Negativtestausgaben.
- Chromium 150, tatsächliches IndexedDB und SQLCipher, synthetische Daten:
  zweimaliger Seitenreload bei zunächst aktiver Session, anschließend jeweils
  gesperrt; falsches Passwort abgewiesen, korrektes Passwort öffnet die
  Datenbank. NormalRestore ohne Kontext abgewiesen und nach Bootstrap
  bestanden; nach fehlgeschlagenem NormalRestore ist die Session geschlossen.
  Eine freigegebene Session verweigert weitere Operationen.
- Zwei gleich-originierte Fenster derselben Partition: gleichzeitige
  Entsperrversuche ergeben genau eine Session und einmal `STORAGE_BUSY`;
  Initialisierung, Upgrade, Commit und Retention des zweiten Fensters sind
  während gehaltener Sperre blockiert. Nach Freigabe und nach Schließen eines
  sperrhaltenden Fensters ist erneutes Öffnen möglich.
- Browser-Fault-Injection: fünf Init-Abbruchpunkte einschließlich
  Schlüsselpaket-Write und acht Commit-Abbruchpunkte; nach jedem Abbruch
  Prüfung über eine neu geöffnete Verbindung. Simuliertes Quota nach
  Schlüsselpaket-Write bleibt atomar. Uint8Array-Views mit Offset,
  Sentinel-Bytes und sofortiger Mutation bestehen für Init und Commit.
  Idempotenz, zwei konkurrierende CAS-Commits, bestätigte Commit-Auflösung,
  explizite Wiederholung nach Abbruch und `Commit_Unknown` ohne
  automatischen Retry bestehen. Auch die frühere konsistente
  Head-/Snapshot-Leseregression besteht.
- Browser-Negativtests: manipulierte Snapshots, Envelope und Commit-Tag,
  kohärent ausgetauschte Commit-Operations-ID, Änderungen während Bootstrap,
  fehlende Head-/Snapshot-/Commit-Datensätze, widersprüchliche Revision oder
  Generation und sichtbare partielle Rollbacks werden abgewiesen. Ein
  beschädigter Bestand wird nicht automatisch überschrieben; fehlende Web
  Locks sperren den Bootstrap. Ein regulärer Commit des zweiten Fensters
  während des Bootstraps wurde mit `STORAGE_BUSY` abgewiesen.
- Vollständiger konsistenter Rollback wurde praktisch **nicht erkannt**.
  Vollständiger Dataset-Austausch wurde ohne unabhängige Identitätsreferenz
  ebenfalls akzeptiert; mit mitgegebener unabhängiger Referenz wurde er
  abgewiesen. Diese Ergebnisse sind keine Anti-Rollback-Garantie.
- Reproduzierbare Browserprüfungen liegen in
  `tests/phase0452e-storage-atomic.mjs` und
  `tests/phase0452e-browser-integration.mjs`. Als Testseite
  `examples/browser/Phase0452b_IndexedDBValidationTest.html` über den lokalen
  Testserver laden. Das Integrationsmodul `prepareReload()` ausführen, die
  Seite neu laden, `resumeBeforeSecondReload()` ausführen, erneut neu laden
  und `verifyAfterReload()` ausführen. Die übrigen Exporte
  `runAtomicEnvelopeRegression()` und `runCommitFailureRegression()` laufen
  ohne Reload. Die Testseite benötigt gegebenenfalls Popup-Freigabe.
- Nicht erneut geprüft: realer Browser-Quota-Fehler, vollständiger
  Browser-Neustart, erzwungener Prozessabbruch, mobile Geräte und große
  Speichermatrix; diese Nachweise bleiben spätere Aufgaben. Kein Passwort-
  wechsel, Recovery oder öffentliche SpiderBasic-API wurde ergänzt.
- SQLCipher-JavaScript-Hash
  `57522152F9C1A0094346599F4301A4A16197B82551068F59A3949FC658B5013F`
  und der direkt aus diesem JavaScript dekodierte Embedded-WASM-Hash
  `29F23A15901BE98F9A42731EA42D9D903A89DA9FFE8858C5A27F4311E9801A44`
  stimmen mit den Vorgaben überein. Syntaxprüfungen und `git diff --check`
  bestanden; da das Evaluationsverzeichnis untracked ist, wurden die zwölf
  betroffenen Dateien zusätzlich mit `git diff --no-index --check` geprüft.

Getesteter Quellstand SHA-256:

| Datei | SHA-256 |
|---|---|
| `src/phase0452/indexeddb-storage-engine.mjs` | `F9C5C0154A0387A27189548E52FF5D0851120BDCDFE6E6233FEDB75A35C813CC` |
| `src/phase0442a5/sqlcipher-adapter.mjs` | `B06744198D30D295EE8302C27E2BA70C6DED6A0D4FD4F55AF2A2E4118935A08D` |
| `src/phase0442a5/key-manager.mjs` | `89F347104DFFE0697E2E0E8FF7E68403DBED740CC588FB320E2F493562B05419` |
| `src/phase0452e/persistent-session.mjs` | `783B5CD65D988DDB778AFA1FA6D0454CF16C97670CA5D283420ABE3F85126EB5` |

**Keine Produktionsfreigabe.**

## Phase 0.4.6 – Passwortwechsel und explizites Locken

`persistentSession.changePassword({ currentPassword, newPassword })`
authentifiziert zunächst das aktuelle 124-Byte-Key-Envelope erneut und
vergleicht den entsperrten DEK über eine zufällige Commit-HMAC-Challenge mit
dem Schlüssel der aktiven SQLCipher-Session. Der DEK wird nicht exportiert,
ersetzt oder rotiert. Ein neuer KEK wird weiterhin mit PBKDF2-HMAC-SHA-256
und 600.000 Iterationen abgeleitet; eine frische Salt-/Nonce-Kombination und
die vollständige Header-AAD schützen das Re-Wrap des bestehenden DEK.

Die IndexedDB-Änderung ist ein einzelner strikter Read/Write-CAS auf dem
vorhandenen Key-Package unter der gehaltenen Web-Locks-Namespace-Sperre.
Paketrevision, Head, Commit, Snapshot und Datenrevision bleiben unverändert.
Das Commit-Management wird nicht künstlich vorangetrieben. Ein
`STORAGE_COMMIT_UNKNOWN` wird durch erneutes Lesen des gesamten Bootstrap-
Zustands aufgelöst: der neue Envelope bestätigt den Erfolg, der alte Envelope
bestätigt die Nichtausführung, und ein widersprüchlicher oder nicht lesbarer
Zustand sperrt und bereinigt die Session bestmöglich. Es gibt keinen
automatischen Retry.

`session.lock()` beendet eine saubere Session und gibt die Sperre erst nach
erfolgreichem Close und Ressourcenbereinigung frei. Bei offenem SQLite-
Transaktionszustand, abweichender Datenrevision oder ungeklärtem Commit wird
das Locken abgewiesen, ohne Datenänderungen zu verwerfen. Ein erneutes
Entsperren verwendet ausschließlich `openPersistentDataset()` und damit den
bestehenden Passwort-, Snapshot-, Commit- und SQLCipher-Bootstrap. Die
bestehende `release()`-Methode bleibt ein Cleanup-/Teardown-Pfad; sie erzeugt
keinen Commit.

Die gezielte Sicherheitsprüfung und die getesteten negativen Pfade sind in
[Phase046_PasswordChange.md](Phase046_PasswordChange.md) und
[Phase046_TestReport.md](Phase046_TestReport.md) festgehalten. Historische
Envelope-Kopien sind weiterhin separat mit ihrem jeweiligen Passwort
entsperrbar; der Passwortwechsel ist keine Schlüsselrotation und erzeugt
keinen Anti-Rollback-Frischeanker.

## Phase 0.4.7 – Verschlüsselter Backup-Export und Import

Das interne Format `SBBACK01`/Version 1 serialisiert Dataset- und
Schlüsselidentität, aktuelle Revisionen, Commit-Vorgängerinformationen,
Operations-ID, Key-Envelope, Commit-Tag und den vollständigen
SQLCipher-verschlüsselten Snapshot. Eine dedizierte
HKDF-SHA-256-Domain,
`SecurityLibrary/v1/backup-package-authentication/hmac-sha256`, authentifiziert
sämtliche Paketbytes außer dem Paket-Tag selbst. Struktur, Integer und
Abschnittslängen werden vor KDF oder Datenbanköffnung begrenzt und
validiert.

Export ist auf einen bestätigten und unveränderten Sessionzustand begrenzt;
er ändert Snapshotgeneration, Datenrevision und Commit-Historie nicht.
`validatePersistentBackup()` prüft Paket-, Snapshot- und Commit-
Authentisierung und öffnet die Datei in einer isolierten temporären
SQLCipher-Session für Identitäts-, Revisions-, Cipher-, SQLite- und
Foreign-Key-Prüfungen. `importPersistentBackup()` verlangt eine vollständig
leere Namespace-Storage-Instanz und schreibt Head, einzelnen aktuellen
Snapshot, aktuellen bestätigten Commit und Key-Package in einer atomaren
IndexedDB-Transaktion. Danach wird weiterhin ausschließlich über
`openPersistentDataset()` entsperrt.

Die aktuelle Bootstrap-Policy benötigt für die Wiederöffnung nur den
aktuellen Head, Snapshot, bestätigten Commit samt authentisierten
Vorgängerrevisionen und Envelope; frühere Commit-Datensätze oder Snapshots
werden nicht für die Bootstrap-Authentifizierung gelesen. Eine Ersetzung
vorhandener Daten ist aus Sicherheitsgründen zurückgestellt. Der vollständige
Rollback lokaler Daten bleibt ohne unabhängigen Frischeanker unerkennbar;
Backup-Authentizität beweist nicht, dass die Datei aktuell ist.

Die gezielte Sicherheitsprüfung und die reduzierten Edge-/Node-Nachweise sind
in [Phase047_BackupRestore.md](Phase047_BackupRestore.md) und
[Phase047_TestReport.md](Phase047_TestReport.md) festgehalten. Es wurden
keine öffentlichen SpiderBasic-PBI-Dateien oder SQLCipher-/WASM-Binaries
geändert.

Geändert: `src/phase0452/indexeddb-storage-engine.mjs`,
`src/phase0442a5/key-manager.mjs`, `src/phase0442a5/sqlcipher-adapter.mjs`,
`src/phase0452e/key-envelope.mjs`, `storage-lock.mjs`, `commit-auth.mjs`,
`persistent-session.mjs` und `internal-test-hooks.mjs` in `src/phase0452e/`,
sowie `tests/phase0452e-key-envelope.test.mjs`,
`tests/phase0452e-storage-atomic.mjs`,
`tests/phase0452e-browser-integration.mjs` und dieses Dokument.
