# Phase 0.4.4.2a.5 - Abnahmematrix

Statuswerte: `PASS` = nachweislich geprüft; `PARTIAL` = Kernverhalten geprüft,
aber geforderte Fehler-Injektion fehlt; `NOT EXECUTED` = nicht ausgeführt;
`OUT OF SCOPE` = ausdrücklich keine Freigabe/Implementierung.

| # | Abnahmekriterium | Status | Nachweis |
|---:|---|---|---|
| 01 | Änderungen bleiben im isolierten Evaluationsbereich | PASS | Phase-.5-Quellen, Tests, Kandidat und Berichte unter `evaluation/sqlcipher-wasm`; keine Vendor-/Produktionsschnittstellen geändert. |
| 02 | Ausschließlich synthetische Testdaten | PASS | Node- und Browserfixtures verwenden nur künstliche Schlüssel, Tabellen und Werte. |
| 03 | Gepinnte SQLCipher-/SQLite-/OpenSSL-/Compiler-Versionen | PASS | SQLCipher 4.20.0 / Commit `355d4db92d3404e71faa8088d071a71d767807f4`, SQLite 3.54.1, OpenSSL 3.5.9, Emscripten 7.0.1. |
| 04 | Clean Builds verwenden getrennte frische Ausgaben und Compiler-Caches | PASS | Zwei vorher nicht vorhandene Output-Verzeichnisse und zwei getrennte leere `EM_CACHE`-Verzeichnisse. |
| 05 | Finale Build-Ergebnisse und WASM-Implementierung verglichen | PASS | JS-Bundle und eingebetteter WASM-Stream byteidentisch; Zwischenobjekte weichen ab und werden nicht als bitidentisch behauptet. |
| 06 | Preupdate-Hook ist eingebaut und tatsächlich nutzbar | PASS | `sqlite3_preupdate_hook` im Objekt; Runtime `ENABLE_PREUPDATE_HOOK`; effektive Schreibtests. |
| 07 | Bridge-Exporte und SQLite-Compile-Optionen geprüft | PASS | Adapter prüft erforderliche Exporte; `PRAGMA compile_options` bestätigt Hook-Option; Laufzeitversionen geprüft. |
| 08 | Interne Tabelle ist STRICT, Singleton, versioniert und schema-validiert | PASS | Schema-/Initialisierungs- und Open-Tests. |
| 09 | Identität ist 16 Byte, randomisiert und in SQLite gespeichert | PASS | Erstellt, snapshot-authentifiziert, Close/Reopen-Vergleich. |
| 10 | Identität ist bei gewöhnlichem SQL unveränderlich | PASS | Direkte Metadatenmutation und DDL-Zugriffsversuche scheitern; Restore vergleicht Identität. |
| 11 | Reads, Null-Zeilen-Schreibvorgänge und wirkungslose DDL ändern Revision nicht | PASS | Fokussierte Read-/No-op-Transaktionstests. |
| 12 | Mehrere Daten-/DDL-Änderungen in einer äußeren Transaktion erhöhen Revision einmal | PASS | Mehrere Inserts, Update und Index-DDL; ein Commit-Inkrement. |
| 13 | Datenänderung und Revision sind innerhalb der Transaktion gekoppelt | PASS | Vollrollback und fehlgeschlagene Statements lassen weder Daten noch Revision bestehen. |
| 14 | Nested SAVEPOINT, RELEASE, ROLLBACK TO und doppelte Namen | PASS | Nested-/duplicate-name-Tests einschließlich named-savepoint retention. |
| 15 | Autocommit- und äußerer Savepoint-Commit erhöhen Revision korrekt | PASS | Einzelstatement und äußerste Savepoint-Freigabe; RELEASE unter äußerem BEGIN committet nicht selbst. |
| 16 | Konfliktmodi und partielle Fehlerwirkungen | PASS | `ABORT`, `FAIL`, `IGNORE`, `REPLACE`, `ROLLBACK`; partielle FAIL-Wirkungen werden zurückgerollt. |
| 17 | Deferred-FK-Commitfehler und Commit-Retry erhöhen nicht doppelt | PASS | Commit scheitert, Retry gelingt; separater voller Rollback bleibt revisionsneutral. |
| 18 | Revision ist begrenzt; Überlauf verhindert Datenänderung | PASS | Metadatenrevision `Number.MAX_SAFE_INTEGER`; DDL wird atomar abgewiesen. |
| 19 | Ungültige gespeicherte Metadaten werden abgewiesen | PASS | Verschlüsselte Testfixture mit korrektem Tabellenschema, aber Revision 0. |
| 20 | Tatsächliche Schemaänderungen werden erkannt | PASS | CREATE TABLE und CREATE INDEX; `CREATE INDEX`-/`SQLITE_REINDEX`-Allowlist korrigiert und getestet. |
| 21 | Direkte, PRAGMA-, DDL-, TEMP- und ATTACH-Pfade auf Metadaten blockiert | PASS | Explizite Angriffs-/Umgehungsversuche in Node-Tests. |
| 22 | View-/Trigger-Zugriff kann keine Metadaten offenlegen | PASS | View-/Triggerreferenz wird bei SELECT bzw. Triggerausführung abgewiesen. |
| 23 | Privilegierte Metadatenoperationen haben keinen öffentlichen Bypass | PASS | Nur feste interne C-Aufrufe setzen `internal_operation`; kein exportierter Toggle. Statische Prüfung plus direkte Zugriffsregressionen. |
| 24 | Privilegierter Zustand bei absichtlich injiziertem C-Fehler zurückgesetzt | PASS | Testbuild injiziert Metadaten-Read- und Revision-Stage-Fehler nach Setzen des internen Zustands; Retry/Snapshot bestätigen Fehlerbehandlung. |
| 25 | Snapshot erstellt konsistente, revisionsneutrale Daten | PASS | Kontrollierter Read-Lock; Revision vor/nach Snapshot identisch; HMAC nach Freigabe des Locks. |
| 26 | Restore bindet authentifizierten Header an interne Identität/Revision und Integrität | PASS | Authentifizierter Restore-Rundlauf; Identität/Revision, SQLCipher/SQLite/FK-Integrität und Ownership werden validiert. |
| 27 | Phase-.4-Snapshotkompatibilität bleibt explizit und sicher begrenzt | PASS | Phase-.4-Format/HMAC-Node-Tests bestehen; gültiges Profil 0 wird vom Phase-.5-Restore abgewiesen, ohne Fallback. |
| 28 | Node-Regressionen einschließlich bestehender Phase-.4-Tests | PASS | `npm.cmd test`: 53 bestanden; zusätzlicher Testbuild: 4 bestanden; insgesamt 57, 0 fehlgeschlagen, 0 übersprungen. |
| 29 | Phase-.5-Modul in echter Browserumgebung geprüft | PASS | Microsoft Edge 158.0.4370.45: 7/7; kein externer Request; Page-Reload und MEMFS-Verhalten geprüft. |
| 30 | Zweite Browserengine (integriertes Chromium) | NOT EXECUTED | Für Phase `.5` nicht ausgeführt; Edge ist der tatsächliche Browsernachweis. |
| 31 | Fehler-Injektion in Metadaten-, Commit- und Rollback-Cleanup-Pfade | PASS | Isolierter Testbuild: Metadaten-Read/Stage-Fehler, Commit-Fehler nach Revision-Stage mit anschließendem Rollback, Cleanup-Fehler mit Fail-closed bis Close/Reopen; 4/4 Tests. Keine Test-Exports im normalen Bundle. |
| 32 | Produktionsfreigabe oder Phase `.6` | OUT OF SCOPE | Diese Phase erteilt keine Produktionsfreigabe und startet keine Folgephase. |

## Test- und Artefaktstatus

- Vollständige Node-Suite: 53/53 bestanden; zusätzlich 4/4 Testbuild-
  Fehler-Injektionstests; insgesamt 57 bestanden, 0 fehlgeschlagen,
  0 übersprungen.
- Fokussierte Phase-.5-/Phase-.4-Snapshot-Auswahl: 28/28 bestanden.
- Phase-.5-Edge-Browserseite: 7/7 bestanden, zusätzlich ein Page-Reload-Probe.
- Externe Browserressourcen: 0.
- Build-Fingerprints: siehe
  [`phase0442a5-build-result.json`](../tests/phase0442a5-build-result.json).
- Browser-Fingerprints: siehe
  [`phase0442a5-edge-result.json`](../tests/phase0442a5-edge-result.json).

## Gesamtstatus

Alle verbindlichen QA-Kriterien sind erfüllt. Die Phase `.5` ist für den
isolierten Evaluationsumfang **abgeschlossen**. Die nicht ausgeführte zweite
Browser-Engine sowie echte VFS-/Host-Dateisystemfehler und Crash-Konsistenz
bleiben zusätzliche Evidenz bzw. technische Einschränkungen, keine
Produktionsfreigabe. Keine Produktions- oder Phase-.6-Freigabe ableiten.
