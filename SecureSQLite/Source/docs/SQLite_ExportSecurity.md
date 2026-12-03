# Export- und Schlüsselsicherheit

## Nachgewiesenes und Grenzen

Die isolierte [Edge-Probe](../tests/phase0441-edge-result.json) `S01`
kopiert eine verschlüsselte MEMFS-Hauptdatei; ein normaler SQLite-Dateikopf
und der künstliche Klartextmarker wurden nicht gefunden. In einer zweiten,
unabhängig initialisierten SQLCipher-WASM-Instanz werden Schema, sämtliche
erwarteten Zeilen, Unicode, BLOB und Fremdschlüssel mit dem richtigen
256-Bit-Rohschlüssel geprüft. Ein anderer Schlüssel und fehlender Schlüssel
scheitern beim tatsächlichen Zugriff. Manipulation von Seite 1 und Kürzung um
eine Seite werden erkannt; eine separate Manipulation von Seite 2 ergibt Fehler
bei `cipher_integrity_check`.

Die separate Node-24-Prüfung
[`phase0441-plain-engine.mjs`](../tests/phase0441-plain-engine.mjs) verwendet
die **unverschlüsselte** `node:sqlite`-Engine und scheitert nach Übernahme der
verschlüsselten Bytes beim Datenzugriff. Das ist ein Node-Nachweis, kein
Browsernachweis für eine zweite unverschlüsselte Engine.

`integrity_check` prüft SQLite-Struktur und Konsistenz, aber keine
Fremdschlüssel; diese prüft `foreign_key_check`. Laut
[SQLCipher-Dokumentation](https://www.zetetic.net/sqlcipher/sqlcipher-api/)
prüft `cipher_integrity_check` die HMAC jeder Datenbankseite, sofern die
passenden HMAC-Einstellungen aktiv sind. Die gezielt manipulierte zweite Seite
belegt die Funktion im verwendeten Build, nicht jedes mögliche Schadensbild
oder den Schutz vor vollständigem Replay einer gültigen alten Datei. Keine
dieser Prüfungen allein beweist Vollständigkeit des logisch erwarteten
Datenbestands, Schutz vor bösartigem JavaScript oder Backup-Aktualität.
Dieselbe Prüfsequenz wurde auch für eine Kopie nach Schließen und für das
untersuchte `VACUUM INTO` durchgeführt; der separate Node-Test prüft alle
drei Dateitypen mit der unverschlüsselten Engine.

## Verfahren

| Verfahren | Eignung und Schlüssel/Fehler |
|---|---|
| Synchrone Kopie der offenen MEMFS-Hauptdatei | Bevorzugt unter den engen Bedingungen in [Architektur](./SQLite_SnapshotArchitecture.md). Eine zusätzliche JavaScript-Kopie, kein zusätzlicher Schlüsselvorgang; UI während Kopie blockiert. Fehler ergeben keinen Snapshot. |
| Kopie nach Schließen | Im Versuch lesbar, unterbricht Betrieb und braucht zum erneuten Öffnen den Schlüssel. Schließen darf offene Transaktionen nicht unbemerkt zurückrollen. Wrapper ignoriert bisher Close-Fehler; Wiederöffnung/Fehlerpfad nicht ausreichend geprüft. |
| SQLite Backup API | `sqlite3_backup_init/step/finish` sind in der aktuellen JavaScript-Moduloberfläche nicht exportiert; nicht praktisch geprüft. SQLCipher-Zielverschlüsselung und Schlüsselbehandlung müssten separat verifiziert werden. |
| `sqlcipher_export()` / ATTACH | Im Test ausführbar; ein mit leerem Schlüssel angehängtes Ziel wurde absichtlich als künstliche **Klartextdatei im flüchtigen MEMFS** erzeugt und danach entfernt. Für das interne Snapshot-Verfahren ausgeschlossen. |
| `VACUUM INTO` | Im Versuch ausführbar; Schlüssel, Daten, Integrität, Manipulation, Kürzung und unverschlüsselter Zugriff im konkreten Build geprüft. Erzeugt eine zusätzliche Zieldatei; Fehlerpfade, vollständiger Speicherbedarf und andere Cipher-Einstellungen nicht validiert; nicht als Snapshot freigegeben. |

## Schlüssel

Die Probe erzeugt zufällige 32 Byte mit `crypto.getRandomValues`, gibt sie
nicht aus, überträgt sie nicht an SpiderBasic und speichert sie nicht
persistent. Da `_sqlite3_key` nicht exportiert ist, muss der Test den
Rohschlüssel kontrolliert für `PRAGMA key` in einen temporären Hex-String
umwandeln. JavaScript-Strings, WASM-Kopien und Garbage Collection können
nicht zuverlässig gelöscht werden; `Uint8Array.fill(0)` ist nur best effort.
Der direkte Dateisnapshot behält den Schlüssel bei, ohne eine neue
Zieldatenbank zu erstellen.

**Blocker:** Der bestehende Adapter verwirft die ursprünglichen Schlüsselbytes
nach `Open`; er bietet keine verlässliche Wiederverwendung des Schlüssels für
eine spätere Wiederöffnung. Eine kontrollierte Schlüssel-Lebensdauer und
Entsperrung sind vor realem Import/Persistenz zu entwerfen. Ein zukünftiger
Build sollte `sqlite3_key` und gegebenenfalls `sqlite3_key_v2` als binäre API
exportieren, mit überprüfter Allokation, Speicherlöschung und Fehlerprüfung.
Dies garantiert trotzdem keine vollständige Löschung im Browser. Passwort-,
Recovery- und Schlüsselpakete sind nicht implementiert.

Öffentlicher Dateiexport, ExportMemory und produktiver Import existieren nicht.
Die getestete SQL-Schnittstelle ist keine Sicherheitsgrenze; Einzelheiten:
[Authorizer](./SQLite_SQLAuthorizerAssessment.md).
