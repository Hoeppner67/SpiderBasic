# Evaluationsarchitektur

```text
Browser (manueller Edge-Test)
  └─ examples/browser/SQLCipher_IntegrationTest.html
       └─ src/browser-test.js
            └─ vendor/sqlcipher-wasm/lib/sqlite-api.mjs
                 └─ vendor/sqlcipher-wasm/dist/sqlcipher.mjs
                      └─ eingebettetes WebAssembly + OpenSSL
                           └─ SQLCipher 4.9.0 / SQLite 3.49.2
```

`init()` initialisiert WebAssembly asynchron. Nach erfolgreichem Abschluss
arbeiten `open`, `exec`, `query` und `queryTyped` synchron. Der Browser-ESM-
Build wird mit Emscripten `SINGLE_FILE=1` erstellt; er enthält das WASM und
fordert daher zur Laufzeit keine separate `.wasm`-Datei an. Der npm-Paketumfang
enthält zusätzlich einen CJS-Build und ein separates WASM für Node.js.

Die Testanwendung bindet ausschließlich lokale Dateien ein. Der PowerShell-
Starthelfer bindet den HTTP-Server an `127.0.0.1`. SQLCipher verwendet ein
Emscripten-MEMFS für die Datenbankdatei; Browser-Speicher wie IndexedDB,
LocalStorage, Server oder Netzwerkdienste werden nicht konfiguriert.

Export und Import erfolgen im JavaScript über `sqlite.module.FS.readFile()` und
`FS.writeFile()` als `Uint8Array`. Für einen Reload muss die Datei manuell
exportiert und nach dem Neuladen manuell ausgewählt werden.

Die Rohkopie der Hauptdatei ist keine allgemeine Snapshot-API: Im Headless-
Edge-Test fehlte bei aktiviertem WAL eine bereits bestätigte Zeile in der
allein kopierten Hauptdatei, während sie in der geöffneten Datenbank sichtbar
war. Bei einer aktiven Rollback-Transaktion wurde ein Journal beobachtet; die
Hauptdateikopie enthielt die unbestätigte Änderung nicht. Das belegt keine
allgemeine Konsistenzgarantie. Spätere Exportlösungen müssen Transaktionen und
WAL-Checkpoint/Journal sicher behandeln und Fehler explizit melden.

## SpiderBasic-Bewertung

Ein späterer Adapter kann `init()` einmal asynchron abwarten und danach die
synchronen Datenbankmethoden hinter `SQLite::` abbilden. Die Datei, Schlüssel
und Binärdaten müssen dafür im JS-/WASM-Bereich verbleiben. Der Adapter müsste
SpiderBasic-Callbacks für Initialisierung/Fehler bereitstellen und darf keine
64-Bit-Werte verlustbehaftet über `Number` abbilden. Ein vollständiges
`SQLite.pbi`-Modul wird in dieser Phase nicht implementiert.

`SQLiteDatabase.setKey()` nimmt nur einen Passphrase-String. Rohschlüssel
werden in der Evaluation über das dokumentierte SQLCipher-PRAGMA-Format
`x'…'` gesetzt; dies ist keine besondere binäre Schlüssel-API des Wrappers.

## Speichergrenzen

Die Compile-Option `TEMP_STORE=2` verwendet standardmäßig Speicher für
temporäre Daten; `PRAGMA temp_store` meldete `0`, also den Compile-Default.
Nach einer TEMP-Tabelle wurde im Node-Probe keine zusätzliche Datei im
MEMFS-Wurzelverzeichnis beobachtet. Während einer Rollback-Transaktion erschien
eine `-journal`-Datei, bei WAL erschienen `-wal` und `-shm`; nach `close()`
waren sie in diesem Probe-Lauf nicht mehr sichtbar. Daraus folgt weder ein
generelles Fehlen temporärer Dateien noch das Löschen von Speicherresten.

Die Portierung verwendet MEMFS ohne konfigurierte persistente Browser-Speicher.
Datenbankinhalte und Schlüssel existieren während der Verarbeitung in
JavaScript-/WASM-Speicher. Ein garantiertes Löschen aller Speicherabbilder nach
`close()` ist nicht nachgewiesen; `close()` ist keine Secure-Erase-Garantie.
Die High-Level-Abfragen materialisieren Zeilen und finalisieren Statements vor
der Rückgabe; dort bleibt kein aktiver Query-Handle für den Export. Low-Level-
Statements wurden dabei nicht untersucht.

## Mögliche Wiederverwendung

Die bisherigen PoC-Komponenten für IndexedDB-Transaktionen, Metadaten,
Generation und Konflikte sowie Schlüsselpakete und WebCrypto sind mögliche
Ausgangspunkte für eine spätere Integration, aber keine produktiv freigegebenen
Bausteine. Die SpiderBasic-Bridge und SQL-Parameter-/Cursor-Konzepte können
ebenfalls als Vorbild dienen; ihre SQL.js-spezifischen Handles lassen sich
nicht unverändert auf den SQLCipher-Wrapper übertragen.
Die bisherige separate SQLite-Snapshot-Verschlüsselung könnte bei SQLCipher
redundant sein; eine Entscheidung erfordert eine neue Format- und
Sicherheitsbewertung. Atomarität, Datenbankidentität, Generation,
Konflikterkennung, Schlüsselschutz und Rollback-Risiken entfallen nicht.

## Phase 0.4.4.2a.5/.6: aktuelle isolierte Kandidatenarchitektur

Die nachfolgende Phase-.5-Implementierung ist ein isolierter Evaluationskandidat
und keine Produktionsintegration:

```text
Phase0442a5Adapter
  ├─ Phase0442a5Database ── C bridge / managed SQLite handle
  │    ├─ authorizer + private statement savepoint
  │    ├─ preupdate/schema change tracking
  │    ├─ protected STRICT metadata singleton
  │    └─ transactional revision staging
  ├─ KeyManager ── raw-key transfer / HKDF / HMAC
  └─ Phase .4 snapshot format + authenticator (Phase .5 profile opt-in)
```

The `main.__phase0442a5_meta` singleton stores schema version `1`, one random
16-byte database identity, and a data revision in
`1..Number.MAX_SAFE_INTEGER`. The C authorizer denies ordinary SQL reads,
writes, DDL, and PRAGMA access to that reserved table. Internal operations use
short-lived C-only privilege state; there is no exported privilege toggle.
Unknown SQLite authorizer actions are denied. Reads of `sqlite_schema` remain
allowed under the generic read policy, so the application API wrapper is not a
security boundary against compromised same-origin JavaScript.

Preupdate events and real main-schema version changes mark a transaction dirty.
One revision is staged in the same SQLite transaction immediately before the
outer commit. Statement-local private savepoints roll back partial effects from
failed statements (including `ON CONFLICT FAIL`). Nested `SAVEPOINT`,
`ROLLBACK TO`, and `RELEASE` preserve SQLite semantics while the C bridge
tracks dirty state and commits at the correct outer boundary. Full rollback
discards the revision together with the data. A read-only/no-op transaction
does not increment the revision; exhaustion fails closed.

Snapshot creation requires an exclusive managed connection, autocommit,
no live statements/savepoints, DELETE journal mode, and no auxiliary WAL or
journal files. The bridge opens a read snapshot, returns identity/revision,
and the adapter copies the encrypted file before releasing the read lock.
Authentication happens after the database lock is released. Restore verifies
the explicit Phase .5 profile and HMAC before importing bytes, then checks
identity, revision, SQLCipher integrity, and ownership before transferring the
key/session.

Authentication does not provide anti-rollback protection. The security review
confirmed that a previously captured, valid snapshot can be replayed and
restore older committed data. A trusted monotonic freshness anchor outside the
snapshot is required to prevent that behavior. Also, MEMFS is volatile: page
reload starts with a new filesystem; persistent browser storage, worker/VFS
coordination, secure erasure, crash-consistent host-file writes, and production
SpiderBasic integration are not established by this candidate.

The Phase .6 consolidated Node and Microsoft Edge evidence, current component
inventory, API inventory, and outstanding acceptance items are recorded in
[`Phase0442a6_Report.md`](./Phase0442a6_Report.md) and
[`Phase0442a6_AcceptanceMatrix.md`](./Phase0442a6_AcceptanceMatrix.md).
