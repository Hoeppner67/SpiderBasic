# JavaScript-API und Kompatibilität

> Diese API-Bewertung bezieht sich auf den historischen vendorten
> SQLCipher-4.9.0-/SQLite-3.49.2-Build. Das SecureSQLite-RC-Paket verwendet
> einen separaten SQLCipher-4.20.0-/SQLite-3.54.1-Build; siehe
> [Dependencies](SQLCipher_Dependencies.md).

## Verifizierte API der Portierung

| API | Verhalten / Einschränkung |
|---|---|
| `init()` | Asynchron; liefert `SQLiteAPI` |
| `open(path, key)` | Synchron; legt bei Schlüssel-String eine Passphrase per `PRAGMA key` fest |
| `exec(sql)` | Synchron, führt SQL aus, liefert keine Zeilen |
| `query(sql, params)` | Synchron, vorbereitete Einzelanweisung und Parameterbindung; Werte als Strings/NULL |
| `queryTyped(sql, params)` | Synchron; typisierte Resultate inkl. exakter `bigint`-Werte und eigener BLOB-Kopien |
| `close()` | Schließt die Verbindung; kein nachgewiesenes Löschen des gesamten WASM-Speichers |
| `module.FS.readFile/writeFile` | Rohdatei als `Uint8Array`; MEMFS-Datei ist nicht über Reload persistent |

Die Quellcodeprüfung zeigt echte SQLite-Prepared-Statements und
`sqlite3_bind_*`-Aufrufe. Die Parameterliste unterstützt String, Number und
NULL, aber weder `Uint8Array`- noch BigInt-Eingabe. BLOBs müssen derzeit als
SQL-Literal/über einen zusätzlichen Low-Level-Adapter eingebracht werden.
`queryTyped` liest INTEGER über `sqlite3_column_int64` und liefert außerhalb
des sicheren Number-Bereichs `BigInt`.

Für exakte 64-Bit-Eingaben darf ein außerhalb des sicheren Integerbereichs
liegender JS-`Number` nicht als Bind-Parameter verwendet werden: Er ist bereits
vor dem Aufruf möglicherweise gerundet und wird vom Wrapper als `double`
gebunden. In der Testanwendung wird der Grenzwert deshalb als SQL-INTEGER-
Literal gespeichert; exaktes BigInt-Binding wird vom Wrapper explizit als
nicht unterstützter Parametertyp abgelehnt und bleibt eine API-Lücke.

Die Browseroberfläche und der Node-Smoke-Test prüfen derzeit die Kernpfade.
Nicht abgedeckt sind vollständige SQL.js- oder SpiderBasic-Parität, wieder-
verwendbare Statement-Handles, eine direkte Binärschlüssel-API,
vollständiges WAL-/Mehrverbindungs-Verhalten sowie vollständige SQL-Funktions-
parität. Die High-Level-Abfragen finalisieren ihr Statement synchron vor der
Rückgabe und materialisieren ihre Ergebnisse. Für `NextRow()` wäre daher
eine Adapter-Zeilenliste oder eine gesondert untersuchte Low-Level-API nötig;
SQL.js-Statement-Handles sind nicht direkt übertragbar. WAL wurde gezielt
auf unvollständige Hauptdateikopien untersucht, nicht umfassend validiert.

## SQLCipher-Aufrufe

- `PRAGMA cipher_version` liefert zur Laufzeit `4.9.0 community`.
- `PRAGMA cipher_provider` liefert `openssl`.
- `PRAGMA cipher_provider_version` liefert `OpenSSL 3.3.2`.
- `PRAGMA key = 'passphrase'` ist für ein Passwort dokumentiert.
- SQLCipher-Rohschlüssel werden offiziell als `PRAGMA key = "x'<64 hex chars>'"`
  gesetzt. Die Anwendung muss die 32 Schlüsselbytes sicher hex-kodieren.
- Ein erfolgreicher `open()` ist keine Passwortprüfung. Erst das Lesen von
  `sqlite_master` und der gespeicherten Zeilen belegt, dass die Entschlüsselung
  funktioniert.
- `PRAGMA cipher_status` ist in diesem Kern nicht als verfügbar vorausgesetzt;
  SQLCipher hat es erst später hinzugefügt. `cipher_version` allein ist kein
  Verschlüsselungsnachweis.
- `PRAGMA cipher_integrity_check` ist in SQLCipher seit 4.2 dokumentiert und
  liefert eine Zeile pro Seiten-/HMAC-Fehler; keine Zeilen bedeuten konsistente
  Seiten. Im file-backed Node-Probe kamen keine Zeilen. Auf `:memory:` kam
  dagegen `database file is undefined`, daher muss dieser Check gegen eine
  echte Datei laufen.
- `PRAGMA cipher_status` wurde in SQLCipher 4.12 hinzugefügt; der 4.9.0-Build
  lieferte hierzu keine Ergebniszeile.

## Bestehende SpiderBasic-Namenskonvention

Die künftig vorgesehene öffentliche Oberfläche bleibt `SQLite.pbi` / `SQLite::`
mit den vom Auftrag vorgegebenen Methoden. Diese Evaluation ändert keine
bestehenden produktiven Module und implementiert kein SpiderBasic-Modul.

Für einen späteren Adapter wären insbesondere diese Zuordnungen zu prüfen:

| Vorgesehene Methoden | Erforderliche Adapterarbeit |
|---|---|
| `Open`, `Close`, `IsOpen`, `Error` | Initialisierung abwarten, Verbindungen und Fehlerzustände verwalten; Schlüsselprüfung erst durch authentifizierten Lesezugriff |
| `Update`, `Query`, `NextRow`, `FinishQuery` | Synchrone Ausführung und materialisierte Zeilen verwalten; Aufräumen und Fehlergrenzen festlegen |
| `SetString`, `SetLong`, `GetString`, `GetLong` | Parameter und Zeilen typgerecht übersetzen; Integer-Grenzen prüfen, keine stille Rundung |
| `ExportMemory` | Verschlüsseltes Dateiabbild in JavaScript halten und sichere Exportgrenze einschließlich WAL/Transaktionen festlegen |

Die genauen Verträge und die Parität zur nativen SpiderBasic-4.00-Bibliothek
sind noch zu validieren; auch das spätere öffentliche Modul `Security.pbi`
bleibt erforderlich und wird hier nicht implementiert.
