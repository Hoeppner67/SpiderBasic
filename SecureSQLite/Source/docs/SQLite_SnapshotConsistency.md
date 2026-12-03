# Snapshot-Konsistenz und Fehler

Die Phase-0.4.4.1-Probe
[`phase0441-probe.mjs`](../tests/phase0441-probe.mjs) implementiert nur einen
kleinen Testablauf, keinen produktiven Snapshot-Manager. Die Ergebnisse stehen
in [phase0441-edge-result.json](../tests/phase0441-edge-result.json).

Phase 0.4.4.2 ergänzt einen internen Snapshot-Manager und IndexedDB-Prototyp.
Die ergänzenden Transaktions-, Statement-, Persistenz- und Restore-Nachweise
stehen in [phase0442-chromium-result.json](../tests/phase0442-chromium-result.json)
und [Phase0442_Report.md](./Phase0442_Report.md). Sie liefen in VS-Code-
Chromium 150, nicht in Edge, und ersetzen keine der folgenden offenen
Produktionsanforderungen.

| Prüfung | Nachweis |
|---|---|
| Nach Erstellen | `C01`: leeres Schema nach initialem Create/Drop, dann erzeugtes Testschema |
| Bestätigtes INSERT, mehrere Transaktionen | `C02`: Inhaltsvergleich in zweiter WASM-Instanz |
| Offene Transaktion | `C03`: BEGIN, IMMEDIATE, EXCLUSIVE werden abgelehnt; kein eigenständiger COMMIT |
| ROLLBACK | `C03`: nach Rollback erneut geöffnet und Inhalt verglichen |
| SAVEPOINT/RELEASE/ROLLBACK TO | `C04`: Zustand nach ROLLBACK TO und innerem RELEASE bleibt offen; äußeres RELEASE bestätigt |
| Aktive Abfrage | `C06`: materialisierte Zeilen bleiben nutzbar; echtes vorbereitetes, auf ROW stehendes Statement wird durch expliziten Testzähler gesperrt |
| SQL-Fehler | `C05`: Constraintfehler lässt BEGIN offen; `INSERT OR ROLLBACK` beendet es automatisch |
| Wiederholung und mehrere Datenbanken | `C07`: unabhängig verglichen; zusätzlich Kopie nach Schließen |
| Import, Unicode, BLOB, Tabellen, Fremdschlüssel | `C02`, `C04`, `C07`, `S01`: Zeilen mit `hex(payload)`, Schema und Beziehung sowie Integritätsprüfungen |
| Dateifehler | `F01`: geschlossene/fehlende Referenz, fehlende Datei und falscher Journalmodus werden abgelehnt; Original anschließend lesbar |

`sqlite3_get_autocommit()` ist eine echte Engine-Abfrage und erkennt auch
automatische Transaktionsabbrüche. Sie erkennt **nicht** alle impliziten
Lesezustände: `C06` beobachtet Autocommit 1 bei einem noch aktiven Statement.
`sqlite3_txn_state()` wäre differenzierter, ist aber im aktuellen Modul nicht
exportiert. [SQLite-Dokumentation](https://www.sqlite.org/c3ref/get_autocommit.html).

Ein vorhandenes materialisiertes JavaScript-Ergebnis ist kein aktives
SQLite-Statement; es darf nicht unbemerkt gelöscht werden. Der Testzähler in
`C06` simuliert kontrollierte Registrierung und beweist **keine** lückenlose
Statementkontrolle des bestehenden Moduls.

## Verbindliche Fehlerregeln für die spätere Implementierung

Ungültige/nicht offene Kennung, aktive Transaktion oder Statement, unbekannter
Modus, fehlende Datei, Lese-/Speicherfehler, nicht bestandene Integrität und
fehlgeschlagene Authentifizierung: expliziter Fehler, kein erfolgreicher oder
partieller Snapshot und keine Änderung der Ursprungstransaktion. Bestehende
Sicherung unverändert lassen. Mehrfachanforderungen und Schließen während
asynchroner Arbeit müssen durch den einen Datenbestand-Lebenszyklusmechanismus
explizit serialisiert oder abgelehnt werden; keine stillen Erfolge.
Vorhandene Resultate bleiben erhalten.

OOM, reale Quota-/IndexedDB-Fehler, gleichzeitige Aufträge/Worker,
kontrollierte Close-/Reopen-Fehler, Dateisystemstörungen und
Integritätsfehlerbehandlung im zukünftigen Produktablauf wurden **nicht**
injiziert. Eine ungültige numerische Adapterkennung wurde für Snapshot nicht
geprüft, weil keine produktive Snapshot-API existiert. Die jetzigen Tests
belegen keine atomare persistente Speicherung und keine Crash-Sicherheit.
