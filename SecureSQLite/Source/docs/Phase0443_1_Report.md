# Phase 0.4.4.3.1 - Analyse und Konzept fuer verschlüsselten Import/Export

## Status

Phase 0.4.4.3.1 ist eine Analysephase. Es wurden keine Datei-Import-/Export-
Funktionen, keine historische Neuerstellung, keine Backup-Pakete und keine
oeffentlichen SpiderBasic-Schnittstellen implementiert. Keine Bibliothek wurde
aktualisiert.

Phase 0.4.4.2a.6b bleibt funktional akzeptiert; die vollstaendige Abnahmematrix
bleibt offen. Das NoAntiRollback-Restrisiko bleibt nur fuer synthetische
Evaluierung akzeptiert. Es besteht keine Produktionsfreigabe.

## 1. Bestandsaufnahme

Der konsolidierte Kandidat verwendet SQLCipher 4.20.0 Community, SQLite
3.54.1, OpenSSL 3.5.9 und Emscripten 7.0.1. Der aktuelle Kandidatenkopf ist
`dist/phase0442a5/sqlcipher.mjs`, SHA-256
`debff2e5f46fe5ba94273a04d27f8e9de6681a751eaf108acc772af65d3043b3`;
das eingebettete WASM ist 3.214.248 Byte gross, SHA-256
`2c3bd8d4b532a335a71005dbff9d3ac35da906d8a4033ec337bda4332b6f8655`.

Die vorhandene Snapshot-Spezifikation ist binar, authentifiziert und in
`src/phase0442a4/snapshot-format.mjs` implementiert. Sie traegt Magic,
Version, Profil, Identitaet, Generation, Revision, verschluesselte
Datenbankbytes und einen 32-Byte-HMAC-SHA-256-Tag.

Die bisherigen Gates verlangen:

- keine aktive Transaktion,
- keine konkurrierende Schreib-/Statement-Operation,
- Autocommit und geschlossener Statement-Zustand,
- bestaetigte Identitaet und Revision,
- keine SQLCipher-Aux-Datei,
- Integritaets- und HMAC-Pruefung.

## 2. Snapshot als Dateiformat

Ja, das bestehende Format kann unveraendert als Snapshot-Dateiformat verwendet
werden. Empfohlen:

- Erweiterung `.sbsnap`
- MIME `application/vnd.securitylibrary.sbsnapshot`
- Download-Fallback `application/octet-stream`

Das Format bleibt auf 72 MiB verschluesselte Datenbank plus Header und Tag
begrenzt. Weitere Profilversionen oder Flags werden nicht still akzeptiert.
Das Format ist eine Dateiform für einen geschluesselten, authentifizierten
Zustand. Es ist kein eigenstaendig wiederherstellbares Backup.

## 3. Browser-Dateischnittstellen

Die empfohlene browseruebergreifende Grundlage ist:

1. HTML-Dateiauswahl fuer Import,
2. `File.arrayBuffer()` oder `File.stream()` nur nach Groessencheck,
3. `Blob` und `Uint8Array` fuer Datenhaltung,
4. `URL.createObjectURL()` fuer Download,
5. `URL.revokeObjectURL()` nach Download-Start.

Die File System Access API ist optional. Ein Browser-Download ist kein
Speicherbestaetigungsnachweis. Dateiauswahl-Abbrueche, Berechtigungsfehler,
Speicherfehler und Asynchronitaet werden als eigene Jobs behandelt.

## 4. Speicher und Kopien

Es muss eine zusaetzliche verschluesselte Vollkopie vermieden werden:

- Die verschluesselte Datenbank wird im Export einmal aus MEMFS gelesen.
- Header und HMAC werden direkt in einem Snapshot-Puffer erzeugt.
- Keine JSON-/Base64-Datenbankkopie.
- Der Import verifiziert HMAC bevor verschluesselte Bytes in MEMFS geschrieben
  werden.
- Der Browser-Blob soll aus dem vorhandenen authentifizierten Puffer erzeugt
  werden und keine zweite große Kopie vorhalten.

Die genaue Zahl gleichzeitiger Kopien ist in Browser-/File-API-Jobs erst nach
einer Instrumentierungsphase belastbar. Diese Phase leitet daraus kein
Produktions-Speicherbudget ab.

## 5. Öffentliche Funktionen

Die Sicherheitsschnittstellen werden als `Security::` vorgeschlagen:

- `Security::StartSnapshotExport()`
- `Security::StartSnapshotImport()`
- `Security::CancelFileJob()`
- `Security::GetFileJobStatus()`
- `Security::GetFileJobError()`

Die bestehenden SQLite-Exports bleiben fuer eine weitere API-Phase Vorschlag:

- `SQLite::Export()`
- `SQLite::ExportMemory()`

`SQLite::ExportMemory()` darf wegen der bisher nicht nachgewiesenen nativen
SpiderBasic-Binaerspeicherbruecke nicht als unterstuetzt bezeichnet werden.
Keine oeffentliche Signatur wurde in dieser Phase veraendert.

## 6. Historische Wiederherstellung

Eine historische Wiederherstellung soll:

- einen authentifizierten alten Snapshot pruefen,
- eine neue zufaellige 128-Bit-Identitaet erzeugen,
- einen neuen zufaelligen 256-Bit-DEK erzeugen,
- die interne Revision auf 1 setzen,
- eine eigene Generationsfolge beginnen,
- den neueren Datenbestand unveraendert lassen.

Der vorgeschlagene native Pfad ist `sqlite3_backup_init/step/finish`
zwischen kontrollierten SQLCipher-Verbindungen mit neuem Ziel-DEK. Die
aktuellen Kandidat-Exporte enthalten diese API nicht. Vor Implementierung
muss die gepinnte 4.20.0-Bruecke die Exporte und SQLCipher-Zielverschluesselung
nachweisen.

Alternativ waere ein kontrollierter SQL-Neuaufbau moeglich. Er muss Schema,
Tabellen, Indizes, Views, Trigger, Fremdschluessel, Unicode, BLOB und
Intermetadaten explizit uebertragen. Persistente Klartext-Zwischendateien
sind nicht erlaubt.

Der C-Authorizer darf nicht global deaktiviert werden. Privilegierte Schritte
sind eng begrenzt und von normalen SQL-Aufrufen getrennt.

## 7. Zurückgestellte Aufgaben

Bis zur vollstaendigen Passwort-/Recovery-Architektur bleiben zurueckgestellt:

- volle Backup-Paketimplementierung,
- Passwort-KDF und Paketmetadaten,
- Recovery-Schluesselpaket,
- Passwortverwaltung,
- Sitzungsverwaltung,
- Mehrgeraete-Abgleich,
- Klassenverwaltung,
- persistente IndexedDB-Produktspeicherung,
- produktives Speicherbudget.

## 8. Haupt-Risiken

- Vollstaendiger lokaler Rollback bleibt ohne externen Frischeanker unerkennbar.
- Der Verlust des DEK macht einen Snapshot nicht eigenstaendig wiederherstellbar.
- Manipulierte Dateien koennen HMAC oder Identitaetspruefung passieren, wenn
  der lokale Schlüsselkontext kompromittiert ist.
- Asynchrone Operationen koennen Close, Release oder Reload veralten.
- Gleichzeitige Import-/Exportoperationen koennen Speicher oder Lebenszyklen
  beschädigen.
- Kompromittiertes Same-Origin-JavaScript ist ausserhalb der C-Authorizer-
  Sicherheitsgarantie.
- Die Browserumgebung garantiert keine vollstaendige Speicherloeschung.

## 9. Empfohlene Teilphasen

1. **0.4.4.3.2:** Export des bestehenden authentifizierten Snapshotformats
   samt Browser-Download und Job/Lebenszyklus.
2. **0.4.4.3.3:** Kontrollierter Dateiparsing- und Importablauf mit
   NormalRestore.
3. **0.4.4.3.4:** Native historische Datenbankkopie mit neuer Identitaet,
   neuem DEK und Revision 1.
4. **0.4.4.3.5:** SpiderBasic-API-Bruecke und tatsächliche native
   Binaerspeicheruebergabe.
5. **0.4.4.3.6:** Vollstaendige Passwort-/Recovery- und Backup-Paketarchitektur
   erst nach eigener Freigabe.
6. **0.4.4.3.7:** Browser-, Integrations-, Speicher- und Sicherheitsnachweise.

## 10. Offene Entscheidungen

- Freigabe der `.sbsnap`-Dateiendung und des Vendor-MIME-Typs.
- Export-/Import-Job-Grenzen fuer Browser-Pufferspeicher.
- Persistente oder volatile Generationsbestaetigung fuer Exportkandidaten.
- Export-MIME-Fallback fuer Browser, die Vendor-MIME ablehnen.
- Tatsächliche Verfuegbarkeit und Semantik des `sqlite3_backup`-Pfads.
- Zeitpunkt fuer den public SpiderBasic-API-Entwurf.

Die Ausführung von 0.4.4.3.2 beginnt erst nach ausdrücklicher Freigabe dieses
Konzepts.
