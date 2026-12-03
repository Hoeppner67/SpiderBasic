# Phase 0.4.5.2g – gezielte Quellcodeprüfung

## Ergebnis

Gezielte Prüfung des Schlüsselbesitzes, Envelope-, Snapshot- und
Commit-Authentifizierungsflusses, der Web Locks, des Reload-Bootstraps,
der Fehlerpfade und der Speicherbereinigung. Im verbindlichen lokalen
Bedrohungsmodell wurde keine ungelöste sicherheitskritische Verletzung
gefunden. Eine externe unabhängige Prüfung ist gemäß angepasstem Auftrag
nicht erforderlich. Keine Produktionsfreigabe.

| # | Severity | File | Lines | Vulnerability | Confidence |
|---|----------|------|-------|---------------|------------|
| 1 | ⚪ LOW | [key-envelope.mjs](../src/phase0452e/key-envelope.mjs) | 112–140 | Die Kopie eines gültigen Envelope wurde vor der Korrektur bei Identitäts- oder Passwort/KDF-Validierungsfehlern nicht immer überschrieben. Behoben: alle Exit-Pfade bereinigen Envelope-, Klartext-DEK- und Identitätspuffer. Regressionstest prüft beide Fehlerpfade. | 10/10 |

### Geprüfte Funktionen

- **Schlüsselbesitz:** `KeyManager.create`, `adopt`, `release`,
  `wipeFailedKeys`, `authenticateSnapshot`, `verifySnapshot`,
  `authenticateStorageCommit` und `verifyStorageCommit` in
  `src/phase0442a5/key-manager.mjs`. Der Manager kopiert den DEK in eigenen
  Besitz, begrenzt Schlüsseloperationen über Generations-/Lifecycle-Checks,
  trennt HKDF-Verwendungszwecke und löscht kontrollierbare Bytepuffer bei
  Release bzw. Fehlern. JavaScript-Strings, Web-Crypto-Interna und
  Garbage-Collection-Kopien sind nicht zuverlässig löschbar.
- **Envelope:** `passwordBytes`, `deriveKek`,
  `copyValidatedKeyEnvelope`, `createKeyEnvelope` und `unlockKeyEnvelope`
  in `src/phase0452e/key-envelope.mjs`. Exakte 124-Byte-Länge, feste
  `SBKEY001`-Kennungen und 600.000 Iterationen werden vor PBKDF2 geprüft;
  der vollständige 76-Byte-Header ist AES-GCM-AAD. Salt und Nonce kommen aus
  Web Crypto; Passwortlänge ist begrenzt; der 32-Byte-DEK wird im
  KeyManager übernommen und der lokale Klartextpuffer überschrieben.
- **Commit-Authentisierung:** `encodeCommitAuthentication` und
  `commitAuthenticationFields` in `src/phase0452e/commit-auth.mjs`.
  Domänenpräfix, 16-Byte-Identität, sechs begrenzte Integer in Big-Endian,
  längenpräfixierte ASCII-Operations-ID und SHA-256 des vollständigen
  Snapshots werden authentisiert. Werte oberhalb des sicheren JavaScript-
  Integerbereichs werden abgewiesen.
- **Sperren:** `lockName`, `acquireStorageLock` und
  `withStorageMutationLock` in `src/phase0452e/storage-lock.mjs`.
  JSON-kodierter Namespace, exklusive Web Locks, kein Fallback, Sperre über
  Operationen und keine Freigabe bei unvollständiger Session-Bereinigung.
  Bootstrap und schreibende Storage-Methoden verwenden dasselbe
  Namespace-Protokoll; CAS bleibt zusätzlich erhalten.
- **Bootstrap und Bereinigung:** `openPersistentDataset`,
  `discardSession`, Session-`release`, `normalRestore` und Commit-/
  `resolveCommit`-Pfad in `src/phase0452e/persistent-session.mjs`;
  `openBootstrapSession` in
  `src/phase0442a5/sqlcipher-adapter.mjs`; `readBootstrapState`,
  `initializeDataset` und `commitSnapshot` in
  `src/phase0452/indexeddb-storage-engine.mjs`. Zuerst werden konsistente
  Daten gelesen; Envelope, Commit und Snapshot authentisiert; SQLCipher-
  Identität, Datenrevision, Integrität und Fremdschlüssel geprüft; danach
  wird der persistente Zustand unter weiter gehaltener Namespace-Sperre
  erneut gelesen. Erst anschließend wird die Session freigegeben.
  NormalRestore bleibt ein getrennter Pfad mit bestehenden privaten
  Vergleichsdaten; Fehler schließen die Session fail-closed.

### Legacy-Pfade und Test-Hooks

Die öffentlichen SpiderBasic-PBI-Dateien exportieren keinen neuen
Persistenzpfad. Adapter-`openExisting` ist kein IndexedDB-Reload und
rekonstruiert keine vertrauenswürdige persistente Historie. Kein regulärer
Legacy-Aufrufer der normalen API umgeht die von `createPasswordSession`,
`createPersistentDataset` und `openPersistentDataset` gehaltene Web-Locks-
Sperre.

Die internen Testmodule
`src/phase0452e/internal-test-hooks.mjs` und
`src/phase0452/internal-test-hooks.mjs` exportieren Testinstrumentierung.
`registerPersistentSessionTestEngine`/`getPersistentSessionTestEngine`
reichen Test-Fixtures den zugehörigen Storage-Engine-Zugriff; der Bootstrap-
Hook setzt einen kontrollierten Zustandswechsel ein; der Storage-Hook kann
Transaktionen gezielt abbrechen oder einen simulierten Quota-Fehler erzeugen.
Diese Hooks sind keine öffentlichen PBI-Exports und werden nur von Tests
direkt importiert. Low-Level-Storage-Fixtures prüfen Struktur, CAS und
Atomarität, nicht die Passwort-/HMAC-Vertrauensgrenze; diese wird separat
über den regulären Browser-Bootstrap-/Commit-Pfad geprüft. Hook-Importe
dürfen nicht als Schutz gegen beliebigen Code derselben Origin betrachtet
werden; Web Locks sind kooperativ. Die Testmodule sind aus einer
Produktionsauslieferung auszuschließen.

### Sicherheitsgrenzen

- Vollständiger lokaler Rollback ohne unabhängigen Frischeanker ist
  akzeptiert und weiterhin nicht erkennbar.
- Ein vollständiger Dataset-Austausch ohne unabhängig mitgegebene
  Identitätsreferenz ist kein Authentizitätsnachweis für das erwartete
  Dataset.
- Web Locks schützen nur kooperierende Kontexte derselben
  Storage-Partition, nicht beliebigen bösartigen Code derselben Origin.
- Tatsächlicher Browser-Quota/OOM und weitergehende externe Auditierung sind
  für diese private Entwicklungsphase nicht verpflichtend bzw. nicht
  Bestandteil des angepassten Umfangs.

Der korrigierte Envelope-Cleanup ist in
`tests/phase0452e-key-envelope.test.mjs` getestet. Keine neue kryptografische
Primitive, kein Abschwächen von KDF-Parametern, keine Wiederherstellung per
Fallback und keine Änderungen an SQLCipher/WASM/PBI.
