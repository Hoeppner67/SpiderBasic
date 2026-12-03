const databasePath = '/phase041-evaluation.db';
const importedPath = '/phase041-imported.db';
const rawPath = '/phase041-raw-key.db';
const rawImportedPath = '/phase041-raw-key-imported.db';
const tamperedPath = '/phase041-tampered.db';
const truncatedPath = '/phase041-truncated.db';
const snapshotPath = '/phase041-snapshot.db';
const roundTripPath = '/phase041-roundtrip.db';
const walPath = '/phase041-wal.db';
const walCopyPath = '/phase041-wal-copy.db';
const password = 'Phase041 synthetic test password';
const marker = 'PHASE041-ONLY-SYNTHETIC-DATA-7B389AE1';
const elements = {
  initialize: document.querySelector('#initialize'),
  run: document.querySelector('#run-tests'),
  export: document.querySelector('#export'),
  import: document.querySelector('#import-file'),
  copy: document.querySelector('#copy-report'),
  status: document.querySelector('#init-status'),
  versions: document.querySelector('#versions'),
  summary: document.querySelector('#summary'),
  results: document.querySelector('#results')
};

let sqlitePromise;
let sqlite;
let db;
let versions;
const results = [];

async function initializeSqlcipher() {
  const candidate = new URLSearchParams(globalThis.location?.search ?? '').get('candidate');
  if (candidate !== 'phase0442a' && candidate !== 'phase0442a-repro' &&
      candidate !== 'phase0442a3') {
    const { init } = await import('../vendor/sqlcipher-wasm/lib/sqlite-api.mjs');
    return init();
  }
  const [{ SQLiteAPI }, { default: initCandidate }] = await Promise.all([
    import('../vendor/sqlcipher-wasm/lib/sqlite-api.mjs'),
    import(candidate === 'phase0442a3'
      ? '../dist/phase0442a3/sqlcipher.mjs'
      : candidate === 'phase0442a-repro'
        ? '../custom-build/phase0442a-repro/dist/sqlcipher.mjs'
        : '../custom-build/phase0442a/dist/sqlcipher.mjs')
  ]);
  return new SQLiteAPI(await initCandidate());
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function expectThrows(operation, message) {
  let threw = false;
  try {
    operation();
  } catch {
    threw = true;
  }
  assert(threw, message);
}

function timed(operation) {
  const started = performance.now();
  return Promise.resolve()
    .then(operation)
    .then(value => ({ value, elapsed: performance.now() - started }));
}

function addResult(id, description, expected, actual, status, elapsed, error = '') {
  const result = { id, description, expected, actual, status, elapsed, error };
  results.push(result);
  const row = document.createElement('tr');
  for (const value of [
    id,
    `${description}\nErwartet: ${expected}`,
    `${actual}${error ? `\nFehler: ${error}` : ''}`,
    status,
    `${elapsed.toFixed(2)} ms`
  ]) {
    const cell = document.createElement('td');
    cell.textContent = value;
    if (value === status) cell.className = status;
    row.append(cell);
  }
  elements.results.append(row);
  updateSummary();
  return result;
}

function updateSummary() {
  const passed = results.filter(result => result.status === 'BESTANDEN').length;
  const failed = results.filter(result => result.status === 'FEHLGESCHLAGEN').length;
  elements.summary.textContent =
    `Ausgeführt: ${results.length} · Bestanden: ${passed} · Fehlgeschlagen: ${failed}. ` +
    'Nicht angezeigte Prüfungen wurden nicht ausgeführt.';
}

async function getSQLite() {
  if (!sqlitePromise) {
    sqlitePromise = initializeSqlcipher().then(value => {
      sqlite = value;
      return value;
    }).catch(error => {
      sqlitePromise = undefined;
      throw error;
    });
  }
  return sqlitePromise;
}

async function runCheck(id, description, expected, operation) {
  const started = performance.now();
  try {
    const { value, elapsed } = await timed(operation);
    addResult(id, description, expected, String(value), 'BESTANDEN', elapsed);
    return value;
  } catch (error) {
    addResult(id, description, expected, 'Prüfung wurde ausgeführt, Ergebnis unerwartet',
      'FEHLGESCHLAGEN', performance.now() - started,
      error instanceof Error ? error.message : String(error));
  }
}

function getFileSystem() {
  assert(sqlite?.module?.FS, 'Emscripten-FS ist nicht verfügbar.');
  return sqlite.module.FS;
}

function unlinkIfPresent(path) {
  const fs = getFileSystem();
  if (fs.analyzePath(path).exists) fs.unlink(path);
}

function openAndAuthenticate(path, key) {
  const opened = sqlite.open(path, key);
  try {
    opened.query('SELECT count(*) AS count FROM sqlite_master');
    return opened;
  } catch (error) {
    opened.close();
    throw error;
  }
}

function asHex(bytes) {
  return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
}

async function initialize() {
  const started = performance.now();
  elements.initialize.disabled = true;
  elements.status.textContent = 'Initialisierung läuft …';
  try {
    const { value: instances, elapsed } = await timed(() =>
      Promise.all([getSQLite(), getSQLite()]));
    const [value, second] = instances;
    assert(value === second, 'Parallele Initialisierungsanforderungen liefern verschiedene Instanzen.');
    const probe = value.open(':memory:');
    try {
      const sqliteRow = probe.query('SELECT sqlite_version() AS version')[0];
      const cipherRow = probe.query('PRAGMA cipher_version')[0];
      versions = {
        sqlite: sqliteRow?.version ?? 'nicht verfügbar',
        cipher: cipherRow?.cipher_version ?? Object.values(cipherRow ?? {})[0] ?? 'nicht verfügbar'
      };
    } finally {
      probe.close();
    }
    elements.versions.textContent =
      `SQLite: ${versions.sqlite} · SQLCipher: ${versions.cipher}`;
    elements.status.textContent = `Initialisierung abgeschlossen (${elapsed.toFixed(2)} ms).`;
    elements.run.disabled = false;
    elements.export.disabled = !getFileSystem().analyzePath(databasePath).exists;
    addResult('I-01', 'JavaScript-Modul und WASM initialisieren',
      'Promise erfolgreich abgeschlossen; lokales WASM verfügbar',
      'Initialisierung abgeschlossen', 'BESTANDEN', elapsed);
    addResult('I-02', 'Mehrfache Initialisierungsanforderungen',
      'Gleichzeitige Anforderungen verwenden dieselbe Instanz',
      'Beide Anforderungen lieferten dieselbe Instanz', 'BESTANDEN', elapsed);
  } catch (error) {
    elements.status.textContent = 'Initialisierung fehlgeschlagen.';
    addResult('I-01', 'JavaScript-Modul und WASM initialisieren',
      'Promise erfolgreich abgeschlossen; lokales WASM verfügbar',
      'Initialisierung fehlgeschlagen', 'FEHLGESCHLAGEN', performance.now() - started,
      error instanceof Error ? error.message : String(error));
    elements.initialize.disabled = false;
  }
}

async function runCoreChecks() {
  if (!sqlite) await initialize();
  if (!sqlite) return;

  elements.run.disabled = true;
  db?.close();
  db = undefined;
  try {
    unlinkIfPresent(databasePath);
    let opened;
    let openElapsed;
    const openStarted = performance.now();
    try {
      ({ value: opened, elapsed: openElapsed } = await timed(() =>
        sqlite.open(databasePath, password)));
    } catch (error) {
      addResult('D-01', 'Verschlüsselte Datenbank erstellen',
        'Verbindung mit gesetztem Passwort wird geöffnet', 'Datenbank konnte nicht geöffnet werden',
        'FEHLGESCHLAGEN', performance.now() - openStarted,
        error instanceof Error ? error.message : String(error));
      throw error;
    }
    db = opened;
    addResult('D-01', 'Verschlüsselte Datenbank erstellen',
      'Verbindung mit gesetztem Passwort wird geöffnet', 'Datenbank geöffnet',
      'BESTANDEN', openElapsed);

    await runCheck('V-01', 'Laufzeitversionen abfragen',
      'sqlite_version() und cipher_version liefern Versionswerte', () => {
        assert(versions?.sqlite !== 'nicht verfügbar', 'SQLite-Version fehlt.');
        assert(versions?.cipher !== 'nicht verfügbar', 'SQLCipher-Version fehlt.');
        return `SQLite ${versions.sqlite}; SQLCipher ${versions.cipher}`;
      });

    await runCheck('S-01', 'SQL-Funktionalität und typisierte Parameter prüfen',
      'Prepared INSERT/SELECT, NULL, Emoji, Gleitkomma, exaktes 64-Bit-Ergebnis und BLOB; BigInt-Bindung wird explizit abgelehnt', () => {
        db.exec('PRAGMA foreign_keys = ON');
        db.exec(`CREATE TABLE probe (
          id INTEGER PRIMARY KEY,
          label TEXT NOT NULL,
          secret_marker TEXT NOT NULL,
          missing TEXT,
          value INTEGER,
          payload BLOB
        )`);
        db.exec(`CREATE TABLE classes(id INTEGER PRIMARY KEY, title TEXT NOT NULL);
          CREATE TABLE learners(
            id INTEGER PRIMARY KEY,
            class_id INTEGER NOT NULL REFERENCES classes(id),
            name TEXT NOT NULL
          )`);
        db.query('INSERT INTO classes(id, title) VALUES(?, ?)', [1, 'Mathematik']);
        db.query('INSERT INTO learners(id, class_id, name) VALUES(?, ?, ?)',
          [1, 1, 'Ada 🙂']);
        const joined = db.query(
          'SELECT classes.title, learners.name FROM learners ' +
          'JOIN classes ON classes.id = learners.class_id WHERE learners.id = ?', [1])[0];
        assert(joined?.title === 'Mathematik' && joined?.name === 'Ada 🙂',
          'Fremdschlüssel-/JOIN-Abfrage fehlgeschlagen.');
        expectThrows(() => db.query(
          'INSERT INTO learners(class_id, name) VALUES(?, ?)', [999, 'invalid']),
        'Ungültiger Fremdschlüssel wurde akzeptiert.');
        db.query('INSERT INTO probe(label, secret_marker, missing, value, payload) ' +
          'VALUES(?, ?, ?, 9223372036854775807, x\'00FF\')',
          ['Klasse 🙂', marker, null]);
        const row = db.queryTyped(
          'SELECT label, secret_marker, missing, value, payload FROM probe WHERE id = ?', [1])[0];
        assert(row.label.value === 'Klasse 🙂', 'Unicode/Emoji stimmen nicht.');
        assert(row.secret_marker.value === marker, 'Künstlicher Testmarker stimmt nicht.');
        assert(row.missing.type === 'null' && row.missing.value === null, 'NULL stimmt nicht.');
        assert(row.value.type === 'bigint' &&
          row.value.value === 9223372036854775807n, '64-Bit INTEGER nicht exakt.');
        expectThrows(() => db.query('SELECT ? AS value', [9223372036854775807n]),
          'Nicht unterstützte BigInt-Bindung wurde nicht explizit abgelehnt.');
        const floating = db.queryTyped('SELECT ? AS value', [1.25])[0].value;
        assert(floating.type === 'number' && floating.value === 1.25,
          'Gleitkomma-Bindung stimmt nicht.');
        assert(row.payload.type === 'blob' &&
          row.payload.value.length === 2 &&
          row.payload.value[0] === 0 && row.payload.value[1] === 255, 'BLOB stimmt nicht.');
        db.query('UPDATE probe SET label = ? WHERE id = ?', ['Klasse aktualisiert 🙂', 1]);
        const afterUpdate = db.queryTyped(
          'SELECT label FROM probe WHERE id = ?', [1])[0].label.value;
        assert(afterUpdate === 'Klasse aktualisiert 🙂', 'UPDATE oder Mehrfachbindung fehlgeschlagen.');
        db.query('INSERT INTO probe(label, secret_marker) VALUES(?, ?)', ['delete-me', marker]);
        db.query('DELETE FROM probe WHERE label = ?', ['delete-me']);
        assert(db.query('SELECT count(*) AS count FROM probe WHERE label = ?',
          ['delete-me'])[0].count === '0', 'DELETE fehlgeschlagen.');
        return 'SQL, NULL, Emoji, Gleitkomma, exaktes BigInt-Ergebnis, explizit abgelehnte BigInt-Bindung, BLOB, FK und JOIN korrekt';
      });

    await runCheck('T-01', 'Transaktionen mit COMMIT und ROLLBACK prüfen',
      'COMMIT bleibt erhalten und Änderung nach ROLLBACK ist nicht vorhanden', () => {
        db.exec('BEGIN');
        db.query('INSERT INTO probe(label, secret_marker) VALUES(?, ?)',
          ['commit-only', marker]);
        db.exec('COMMIT');
        assert(db.query('SELECT count(*) AS count FROM probe WHERE label = ?',
          ['commit-only'])[0].count === '1', 'Commit-Datensatz fehlt.');
        db.exec('BEGIN');
        db.query('INSERT INTO probe(label, secret_marker) VALUES(?, ?)',
          ['rollback-only', marker]);
        db.exec('ROLLBACK');
        const count = db.query('SELECT count(*) AS count FROM probe WHERE label = ?',
          ['rollback-only'])[0].count;
        assert(count === '0', 'Rollback-Datensatz ist noch vorhanden.');
        return 'COMMIT erhalten; ROLLBACK verworfen';
      });

    await runCheck('X-03', 'Dateikopie während aktiver Transaktion untersuchen',
      'Aktive Transaktion wird nicht als konsistente Exportgrenze verwendet; Verhalten dokumentieren', () => {
        unlinkIfPresent(snapshotPath);
        db.exec('BEGIN');
        let snapshot;
        try {
          db.query('INSERT INTO probe(label, secret_marker) VALUES(?, ?)', ['uncommitted', marker]);
          const journalExists = getFileSystem().analyzePath(`${databasePath}-journal`).exists;
          getFileSystem().writeFile(snapshotPath, getFileSystem().readFile(databasePath).slice());
          snapshot = openAndAuthenticate(snapshotPath, password);
          const count = snapshot.query('SELECT count(*) AS count FROM probe WHERE label = ?',
            ['uncommitted'])[0].count;
          assert(count === '0', 'Nicht bestätigter Datensatz war im Dateisnapshot sichtbar.');
          assert(journalExists, 'Erwartetes Rollback-Journal wurde nicht beobachtet.');
          return 'Rollback-Journal vorhanden; kopierte Hauptdatei enthielt den nicht bestätigten Datensatz nicht. Kein allgemeiner Snapshot-Nachweis.';
        } finally {
          snapshot?.close();
          db.exec('ROLLBACK');
          unlinkIfPresent(snapshotPath);
        }
      });

    await runCheck('W-01', 'Export der Hauptdatei bei aktivem WAL untersuchen',
      'Eine bestätigte WAL-Änderung kann in der allein kopierten Hauptdatei fehlen', () => {
        unlinkIfPresent(walPath);
        unlinkIfPresent(walCopyPath);
        let walDb;
        let copy;
        try {
          walDb = sqlite.open(walPath, password);
          walDb.exec('CREATE TABLE wal_probe(value TEXT NOT NULL)');
          const mode = walDb.query('PRAGMA journal_mode = WAL')[0]?.journal_mode;
          assert(mode === 'wal', `WAL-Modus wurde nicht aktiviert: ${mode}`);
          walDb.query('INSERT INTO wal_probe(value) VALUES(?)', ['committed-wal-row']);
          assert(walDb.query('SELECT count(*) AS count FROM wal_probe')[0].count === '1',
            'Bestätigter WAL-Datensatz fehlt in der geöffneten Datenbank.');
          assert(getFileSystem().analyzePath(`${walPath}-wal`).exists, 'WAL-Datei fehlt.');
          getFileSystem().writeFile(walCopyPath, getFileSystem().readFile(walPath).slice());
          copy = openAndAuthenticate(walCopyPath, password);
          const copiedCount = copy.query('SELECT count(*) AS count FROM wal_probe')[0].count;
          assert(copiedCount === '0', 'Der Test belegte keinen fehlenden WAL-Datensatz.');
          return 'Bestätigter Datensatz war im WAL, aber nicht in der isoliert kopierten Hauptdatei.';
        } finally {
          copy?.close();
          walDb?.close();
          unlinkIfPresent(walPath);
          unlinkIfPresent(walCopyPath);
        }
      });

    await runCheck('E-01', 'Verschlüsselten Export prüfen',
      'WASM-Datei hat keinen normalen SQLite-Dateikopf und enthält keine Testmarker im Klartext', () => {
        const bytes = getFileSystem().readFile(databasePath);
        assert(bytes.length > 100, 'Exportdatei ist unerwartet klein.');
        const header = new TextDecoder().decode(bytes.subarray(0, 16));
        assert(header !== 'SQLite format 3\u0000', 'Normaler SQLite-Dateikopf ist sichtbar.');
        const text = new TextDecoder().decode(bytes);
        assert(!text.includes(marker) && !text.includes('Klasse aktualisiert'),
          'Künstliche Testdaten sind im Export als Klartext auffindbar.');
        return `MEMFS-Datei mit ${bytes.length} Byte; Marker nicht als Klartext gefunden`;
      });

    const exported = getFileSystem().readFile(databasePath).slice();
    db.close();
    db = undefined;
    unlinkIfPresent(importedPath);
    getFileSystem().writeFile(importedPath, exported);
    await runCheck('E-02', 'Verschlüsselten Export erneut öffnen',
      'Richtiges Passwort authentifiziert Schema, Unicode, BLOB und Beziehungen in neuer Datei', () => {
        db = openAndAuthenticate(importedPath, password);
        const stored = db.queryTyped('SELECT label, payload FROM probe WHERE id = 1')[0];
        assert(stored?.label.value === 'Klasse aktualisiert 🙂', 'Importierte Unicode-Daten stimmen nicht.');
        assert(stored.payload.type === 'blob' && stored.payload.value.length === 2 &&
          stored.payload.value[0] === 0 && stored.payload.value[1] === 255,
        'Importiertes BLOB stimmt nicht.');
        const joined = db.query('SELECT classes.title, learners.name FROM learners ' +
          'JOIN classes ON classes.id = learners.class_id WHERE learners.id = ?', [1])[0];
        assert(joined?.title === 'Mathematik' && joined?.name === 'Ada 🙂',
          'Importierte Tabellenbeziehung stimmt nicht.');
        return 'Schema, Unicode, BLOB und JOIN in neuer Datei wiederhergestellt';
      });

    await runCheck('X-04', 'Wiederholten Export und Import prüfen',
      'Zwei weitere Datei-Rundläufe erhalten die gespeicherten Testdaten', () => {
        let source = getFileSystem().readFile(importedPath).slice();
        for (let i = 0; i < 2; i += 1) {
          unlinkIfPresent(roundTripPath);
          getFileSystem().writeFile(roundTripPath, source);
          const reopened = openAndAuthenticate(roundTripPath, password);
          try {
            const value = reopened.queryTyped('SELECT payload FROM probe WHERE id = 1')[0]?.payload;
            assert(value?.type === 'blob' && value.value.length === 2 &&
              value.value[0] === 0 && value.value[1] === 255, 'BLOB im Rundlauf verändert.');
            assert(reopened.query('SELECT name FROM learners WHERE id = 1')[0]?.name === 'Ada 🙂',
              'Unicode im Rundlauf verändert.');
          } finally {
            reopened.close();
          }
          source = getFileSystem().readFile(roundTripPath).slice();
        }
        unlinkIfPresent(roundTripPath);
        return 'Zwei verschlüsselte Datei-Rundläufe bestanden';
      });

    await runCheck('E-03', 'Falsches Passwort ablehnen',
      'Schema-/Datenzugriff nach falschem Passwort schlägt fehl', () => {
        let wrong;
        try {
          wrong = openAndAuthenticate(databasePath, 'incorrect test password');
        } catch {
          return 'Falsches Passwort abgelehnt';
        } finally {
          wrong?.close();
        }
        wrong.close();
        throw new Error('Datenbankzugriff mit falschem Passwort war möglich.');
      });

    await runCheck('E-04', 'Zugriff ohne Passwort ablehnen',
      'Schema-/Datenzugriff ohne Schlüssel schlägt fehl', () => {
        let unlocked;
        try {
          unlocked = openAndAuthenticate(databasePath, null);
        } catch {
          return 'Zugriff ohne Passwort abgelehnt';
        } finally {
          unlocked?.close();
        }
        unlocked.close();
        throw new Error('Datenbankzugriff ohne Passwort war möglich.');
      });

    await runCheck('E-05', 'Datenbankintegrität prüfen',
      'integrity_check ergibt ok; foreign_key_check liefert keine Zeilen', () => {
        const integrity = db.query('PRAGMA integrity_check')[0];
        const integrityValue = Object.values(integrity ?? {})[0];
        assert(integrityValue === 'ok', `integrity_check: ${integrityValue}`);
        const foreignKeys = db.query('PRAGMA foreign_key_check');
        assert(foreignKeys.length === 0, 'foreign_key_check meldet Verstöße.');
        return 'integrity_check=ok; foreign_key_check=keine Verstöße';
      });

    await runCheck('E-08', 'SQLCipher-Seitenintegrität prüfen',
      'cipher_integrity_check liefert keine Fehlerzeilen', () => {
        const issues = db.query('PRAGMA cipher_integrity_check');
        assert(issues.length === 0,
          `cipher_integrity_check meldet: ${JSON.stringify(issues)}`);
        return 'Keine HMAC-/Seitengrößenfehler gemeldet';
      });

    await runCheck('K-01', '256-Bit-SQLCipher-Rohschlüssel prüfen',
      'crypto.getRandomValues erzeugt 32 Byte; dokumentiertes x\'…\'-Raw-Key-Format öffnet den Datei-Export', () => {
        unlinkIfPresent(rawPath);
        unlinkIfPresent(rawImportedPath);
        const keyBytes = crypto.getRandomValues(new Uint8Array(32));
        const rawKey = asHex(keyBytes);
        let rawDb = sqlite.open(rawPath);
        try {
          rawDb.exec(`PRAGMA key = "x'${rawKey}'"`);
          rawDb.exec('CREATE TABLE raw_probe(value TEXT NOT NULL)');
          rawDb.query('INSERT INTO raw_probe(value) VALUES(?)', [marker]);
        } finally {
          rawDb.close();
          keyBytes.fill(0);
        }
        getFileSystem().writeFile(rawImportedPath, getFileSystem().readFile(rawPath).slice());
        rawDb = sqlite.open(rawImportedPath);
        try {
          rawDb.exec(`PRAGMA key = "x'${rawKey}'"`);
          assert(rawDb.query('SELECT value FROM raw_probe')[0]?.value === marker,
            'Identischer Rohschlüssel hat die Daten nicht geöffnet.');
        } finally {
          rawDb.close();
        }
        const wrongBytes = crypto.getRandomValues(new Uint8Array(32));
        let wrongDb = sqlite.open(rawImportedPath);
        try {
          wrongDb.exec(`PRAGMA key = "x'${asHex(wrongBytes)}'"`);
          expectThrows(() => wrongDb.query('SELECT count(*) FROM sqlite_master'),
            'Anderer Rohschlüssel wurde akzeptiert.');
        } finally {
          wrongDb.close();
          wrongBytes.fill(0);
        }
        unlinkIfPresent(rawImportedPath);
        return '256-Bit-Rohschlüssel: Datei-Export importiert, anderer Schlüssel abgelehnt';
      });

    await runCheck('E-06', 'Manipulierte authentifizierte Seite ablehnen',
      'Änderung an Chiffretext einer Datenbankseite wird beim Lesen erkannt', () => {
        unlinkIfPresent(tamperedPath);
        const changed = getFileSystem().readFile(databasePath).slice();
        assert(changed.length > 256, 'Exportdatei ist zu klein für Manipulationstest.');
        changed[100] ^= 0x01;
        getFileSystem().writeFile(tamperedPath, changed);
        let tampered;
        try {
          tampered = openAndAuthenticate(tamperedPath, password);
        } catch {
          return 'Manipulierte Seite beim authentifizierten Schemazugriff abgelehnt';
        } finally {
          tampered?.close();
        }
        tampered.close();
        throw new Error('Manipulierte Datenbankseite wurde akzeptiert.');
      });

    await runCheck('E-07', 'Abgeschnittene Datenbankdatei ablehnen',
      'Datenbank mit abgeschnittenem Inhalt wird beim Lesen kontrolliert abgelehnt', () => {
        unlinkIfPresent(truncatedPath);
        const original = getFileSystem().readFile(databasePath);
        getFileSystem().writeFile(truncatedPath, original.slice(0, 64));
        let truncated;
        try {
          truncated = openAndAuthenticate(truncatedPath, password);
        } catch {
          return 'Abgeschnittene Datei beim authentifizierten Schemazugriff abgelehnt';
        } finally {
          truncated?.close();
        }
        truncated.close();
        throw new Error('Abgeschnittene Datenbankdatei wurde akzeptiert.');
      });

    elements.export.disabled = false;
    elements.status.textContent = 'Kernprüfungen abgeschlossen. Ergebnisse siehe Tabelle.';
  } catch (error) {
    elements.status.textContent = 'Prüflauf beendet; mindestens eine Prüfung ist fehlgeschlagen.';
    console.error('SQLCipher evaluation test failure:', error);
  } finally {
    elements.run.disabled = false;
  }
}

function exportDatabase() {
  assert(sqlite && getFileSystem().analyzePath(databasePath).exists,
    'Es gibt keine exportierbare Testdatenbank.');
  const bytes = getFileSystem().readFile(databasePath).slice();
  const link = document.createElement('a');
  const objectUrl = URL.createObjectURL(new Blob([bytes], { type: 'application/octet-stream' }));
  link.href = objectUrl;
  link.download = 'sqlcipher-phase041-test.db';
  link.click();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
  addResult('X-01', 'Verschlüsselte Datei herunterladen',
    'Uint8Array wird als lokale Datei exportiert', `${bytes.length} Byte heruntergeladen`,
    'BESTANDEN', 0);
}

async function importDatabase(file) {
  if (!sqlite) {
    elements.status.textContent = 'Bitte zuerst SQLCipher initialisieren.';
    return;
  }
  const started = performance.now();
  let imported;
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    unlinkIfPresent(importedPath);
    getFileSystem().writeFile(importedPath, bytes);
    const suppliedPassword = window.prompt('Passwort für die importierte Testdatei:');
    if (suppliedPassword === null) return;
    imported = openAndAuthenticate(importedPath, suppliedPassword);
    const stored = imported.query('SELECT label, secret_marker FROM probe WHERE id = 1')[0];
    assert(stored?.label === 'Klasse aktualisiert 🙂' && stored?.secret_marker === marker,
      'Die erwarteten Testdaten wurden nicht wiederhergestellt.');
    const blob = imported.queryTyped('SELECT payload FROM probe WHERE id = 1')[0]?.payload;
    assert(blob?.type === 'blob' && blob.value.length === 2 &&
      blob.value[0] === 0 && blob.value[1] === 255, 'Das Test-BLOB wurde nicht wiederhergestellt.');
    const joined = imported.query('SELECT classes.title, learners.name FROM learners ' +
      'JOIN classes ON classes.id = learners.class_id WHERE learners.id = ?', [1])[0];
    assert(joined?.title === 'Mathematik' && joined?.name === 'Ada 🙂',
      'Die Test-Tabellenbeziehung wurde nicht wiederhergestellt.');
    addResult('X-02', 'Manuell ausgewählte Datei importieren',
      'Mit dem Passwort werden Schema und künstliche Testdaten lesbar',
      'Exportierte Testdaten, Unicode, BLOB und Beziehungen wiederhergestellt',
      'BESTANDEN', performance.now() - started);
    imported.close();
  } catch (error) {
    imported?.close();
    addResult('X-02', 'Manuell ausgewählte Datei importieren',
      'Mit dem eingegebenen Passwort lesbares Schema', 'Import/Authentifizierung fehlgeschlagen',
      'FEHLGESCHLAGEN', performance.now() - started,
      error instanceof Error ? error.message : String(error));
  }
}

async function copyReport() {
  const report = {
    testType: 'Tatsächlicher Browser-Test; manuell auszuführen',
    generatedAt: new Date().toISOString(),
    userAgent: navigator.userAgent,
    versions,
    results
  };
  try {
    await navigator.clipboard.writeText(JSON.stringify(report, null, 2));
    elements.status.textContent = 'Testbericht in die Zwischenablage kopiert.';
  } catch (error) {
    elements.status.textContent =
      `Kopieren nicht möglich: ${error instanceof Error ? error.message : String(error)}`;
  }
}

elements.initialize.addEventListener('click', initialize);
elements.run.addEventListener('click', runCoreChecks);
elements.export.addEventListener('click', exportDatabase);
elements.import.addEventListener('change', event => {
  const file = event.target.files?.[0];
  if (file) void importDatabase(file);
  event.target.value = '';
});
elements.copy.addEventListener('click', copyReport);
