# C-Schnittstellen, Schlüssel und WASM-Exports

Stand 25.11.2026. Die [SQLCipher-4.20.0-Headerdatei](https://github.com/sqlcipher/sqlcipher/blob/v4.20.0/src/sqlite.h.in)
und [Authorizer-Quelle](https://github.com/sqlcipher/sqlcipher/blob/v4.20.0/src/auth.c)
enthalten die folgenden Schnittstellen. **Quelltext vorhanden** bedeutet nicht,
dass ein zukünftiges Amalgamat sie definiert, verlinkt oder exportiert.
Die Bestands-Spalte bezieht sich auf die dokumentierte explizite
[1.4.0-Exportliste](https://github.com/7mind/sqlcipher-wasm/blob/v1.4.0/build-wasm.sh).

| Funktion | Im Bestand exportiert | Zweck / geplanter Umgang |
|---|---|---|
| `sqlite3_set_authorizer` | nein | intern in C registrieren; nicht als frei ersetzbarer öffentlicher JS-Export |
| `sqlite3_get_autocommit` | ja | Transaktionszustand, allein kein Snapshot-Beweis |
| `sqlite3_txn_state` | nein | zusätzliche Kontrolle aller Schemas; `NULL` wählt höchsten Zustand |
| `sqlite3_next_stmt` | nein | alle noch existierenden Statements einer Verbindung erkennen |
| `sqlite3_stmt_busy` | nein | ungefähren Ausführungszustand eines Statements prüfen; kein Ersatz für `next_stmt` |
| `sqlite3_finalize` | ja | Statement freigeben, Rückgabecode prüfen |
| `sqlite3_close` | ja | Erfolg muss geprüft werden; offene Objekte können `SQLITE_BUSY` bewirken |
| `sqlite3_close_v2` | nein | nicht als Beweis sofortiger Schließung verwenden: Zombie-Lebensdauer möglich |
| `sqlite3_key`, `sqlite3_key_v2` | nein | `SQLITE_HAS_CODEC`; gezielt intern über C-Wrapper verwenden |
| `sqlite3_rekey` | nein | `SQLITE_HAS_CODEC`; Re-Key nicht in dieser Phase implementieren |
| `sqlite3_db_filename` | ja | Dateiname als geliehener Pointer; vor Verbindungsänderung kopieren, nie freigeben |
| `sqlite3_db_status`, `sqlite3_status64` | nein | diagnostische Ressourcenwerte; 64-Bit-Werte über geeignete WASM-BigInt-/Speicherbehandlung |

Für interne C-Verwendung müssen Symbole verlinkt und gegen Dead-Code-
Eliminierung erhalten werden; nur JS-aufrufbare Adapter benötigen
`EXPORTED_FUNCTIONS` mit `_`-Präfix. Bereits bestehende Exporte, malloc/free,
`FS`, `HEAPU8` und die benötigten Runtime-Hilfen müssen erhalten bleiben.
`SQLITE_OMIT_AUTHORIZATION` darf nicht gesetzt sein. `SQLITE_HAS_CODEC`,
OpenSSL-Provider und dieselben Compile-/Link-Flags für Amalgamation und
Wrapper sind zu prüfen. `addFunction` wäre nur für die JS-Callback-Variante
nötig, nicht bei vollständig C-seitiger Policy. Exporte nicht unnötig
öffentlich machen. [Emscripten-Aufrufkonventionen](https://emscripten.org/docs/porting/connecting_cpp_and_javascript/Interacting-with-code.html).

## Binäre Schlüsselübergabe

Die bisherige Schnittstelle nutzt Schlüssel als JS-Strings/PRAGMA. Künftig
`Uint8Array` im JavaScript-Adapter an einen allokierten WASM-Puffer kopieren;
SpiderBasic erhält weder Schlüssel noch Schlüsselstring. Länge, DB-Zustand,
Allokation und SQLite-Returncode explizit prüfen; `finally` soll den Puffer
bestmöglich überschreiben und freigeben. Nach Speicherwachstum neue
`HEAPU8`-Sicht beziehen und alte Views nicht weiterverwenden.

**Wichtige Unterscheidung:** `sqlite3_key_v2(db, schema, p, 32)` mit 32
beliebigen Bytes übergibt nicht automatisch denselben SQLCipher-Rohschlüssel
wie das dokumentierte ASCII-Format `x'` + 64 Hexzeichen + `'`. SQLCipher
erkennt dieses **67-Byte**-Format als 256-Bit-Rohschlüssel; sonst verarbeitet
es Eingabe als Passwortmaterial für die KDF. Ein kleiner C-Wrapper kann
exakt 32 Rohbytes in einen temporären 67-Byte-Puffer im dokumentierten Format
umwandeln und mit expliziter Länge an `sqlite3_key_v2` übergeben, ohne einen
JS-Hexstring zu erzeugen. Einen explizit getrennten Passwortpfad mit Länge
beibehalten; keine stillschweigende Format- oder NUL-Konvertierung.
[SQLCipher API](https://www.zetetic.net/sqlcipher/sqlcipher-api/),
[Quellverarbeitung](https://github.com/sqlcipher/sqlcipher/blob/v4.20.0/src/sqlcipher.c).

Temporären C-Puffer mit geeignetem nicht wegoptimierbarem Wipe löschen,
Returncodes und Fehlerpfade prüfen. Ein sicherer Wipe muss für die gewählte
Toolchain tatsächlich nachgewiesen werden; SQLCipher, JS-Engine, Browser und
WASM können weitere Kopien besitzen. Garantierte Löschung ist nicht
behauptbar. 32 Byte, falsche Längen, korrekt/falsch, Passwort gegenüber
Raw-Key, Salt-/Formatvarianten und Kompatibilität zum bestehenden
`PRAGMA key`-Rawformat in beiden Richtungen testen.

## Lebensdauer und Fehler

Verbindungspointer nur zwischen erfolgreichem Öffnen und erfolgreichem
Schließen, Statementpointer nur bis `finalize`, Callback-Kontext solange
registriert halten. Pointer und 64-Bit-Werte nicht durch unpassende JS-
Zahlenkonvertierung verstümmeln. Alle SQLite-/Wrapper-Rückgabewerte und
fehlgeschlagene Speicherzuweisungen explizit melden; `finalize` kann einen
früheren Ausführungsfehler zurückgeben. Die bestehende Wrapper-Implementierung
ignoriert beim Schließen den SQLite-Returncode; das muss vor einem sicheren
Snapshot/Close intern geändert und regressionsgeprüft werden.
