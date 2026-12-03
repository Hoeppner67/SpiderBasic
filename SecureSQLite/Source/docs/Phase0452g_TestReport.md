# Phase 0.4.5.2g – Testbericht

## Status: PASS – isolierte Entwicklungsphase

Ausführung auf Windows, Node 24.18.0 und Microsoft Edge 158.0.4370.45 in
einem temporären, persistenten Edge-Profil mit ausschließlich synthetischen
Daten. Keine Produktionsfreigabe.

| Prüfung | Ergebnis |
|---|---|
| Vollständige Node-Regression | PASS, 94 Tests (93 vorhandene + Envelope-Cleanup-Regression) |
| Passwort-Reload-Bootstrap, falsches Passwort, NormalRestore, Ownership | PASS, tatsächliche Reloads in Edge |
| Regulärer Browserneustart | PASS, wieder geöffnet und bestätigte Daten gelesen |
| Atomare IndexedDB-Operationen und Fault-Injection | PASS; Quota-Fehler simuliert, keine reale Quota-Erschöpfung |
| Idempotenz, CAS und Commit-Auflösung | PASS; bestehender Zweischreiber-CAS-Test erneut bestanden |
| Konkurrierende Entsperrversuche | PASS, 5 Durchläufe × 5 gleichzeitige Versuche; je genau ein Gewinner |
| Sperren/Entsperren | PASS, dieselben fünf Zyklen erwarben und gaben die Session-Sperre frei |
| Konkurrierende Initialisierung | PASS, 3 Durchläufe × 3 Initialisierungen; je genau eine Initialisierung |
| Commit-Aufrufe | PASS, 5 Durchläufe × 5 gleichzeitige reguläre Session-Aufrufe; alle Commits bestätigt, alle Daten erhalten |
| Reload bei gehaltener Sperre | PASS, 3 tatsächliche Reloads; danach erfolgreiche Entsperrung und bestätigte Daten |
| Commit-Abbruch und expliziter Retry | PASS, 3 Durchläufe über regulären Session-Pfad |
| Erzwungener Edge-Prozessabbruch während entsperrter Session | PASS; danach Passwortpflicht, Lock-Verfügbarkeit, bestätigte Daten und Snapshot-Generation geprüft |
| Erzwungener Edge-Prozessabbruch während eines laufenden Commits | PASS; Prozess am `commit_after_snapshot_put` innerhalb der noch offenen IndexedDB-Transaktion beendet; alter bestätigter Head und Daten erfolgreich wieder geöffnet |
| Tatsächlicher Browser-QuotaExceededError | NOT TESTED; optional; simulierter Fehler deckt atomare Rollback-Behandlung ab |
| 64-MiB-Bridge-Nachweis | Wiederverwendet: vorhandener Phase-0.4.4.1-Edge-Probebericht, 64-MiB-Nutzlast/68.521.984 Byte Datei. Kein Beleg einer vollständig unterstützten 64-MiB-SQLite-Datenbank |
| Repräsentativer SQLite-End-to-End-Nachweis | Wiederverwendet: Phase-f-Edge-Test mit 25-MiB-SQLite-BLOB, drei Commits, Bootstrap und Inhaltsprüfung in drei Läufen |

Der Prozessabbruch verwendete einen eigenen Edge-Prozess und ein
transient erzeugtes Profil. Beendet wurden ausschließlich der durch diesen
Profilpfad identifizierte Browserprozess und seine Kindprozesse, jeweils
über `Stop-Process -Id <PID>`. Der Commit-Test pausierte über einen internen
Fault-Hook innerhalb der regulären Commit-Transaktion unmittelbar nach dem
Snapshot-Write. Der Hook stoppte nicht die Authentifizierung oder die
reguläre Commit-/CAS-Logik.

64 MiB bezieht sich auf den früheren Bridge-/Snapshot-Kopiernachweis, nicht
auf den vollständigen SQLite-Commit-/Bootstrap-Pfad. Der separate 25-MiB-
End-to-End-Test beweist keine 64-MiB-SQLite-Unterstützung. Die später
verbindlichen SpiderBasic-Kernnachweise bleiben offen: kompilierter
64-MiB-Bridge-Test, vollständiger SQLite-End-to-End-Test, Mehrtab-Prüfung
und PBKDF2 mit 600.000 Iterationen im tatsächlich kompilierten
SpiderBasic-Kontext. Es wurden dafür keine öffentlichen PBI-Dateien geändert.

## Gezielte Quellprüfung

Geprüfte Funktionen und Grenzen sind in
[Phase0452g_SecurityReview.md](Phase0452g_SecurityReview.md) dokumentiert.
Keine offene sicherheitskritische Verletzung wurde festgestellt. Ein
Bereinigungsfehler der temporären Envelope-Kopie wurde gezielt korrigiert und
durch einen neuen Regressionstest abgedeckt.

## Integrität und Reproduktion

Unverändert gegenüber Phase 0.4.5.2e:

- SQLCipher-JavaScript SHA-256:
  `57522152F9C1A0094346599F4301A4A16197B82551068F59A3949FC658B5013F`
- Direkt aus dem JavaScript dekodiertes Embedded-WASM (3.216.436 Bytes)
  SHA-256:
  `29F23A15901BE98F9A42731EA42D9D903A89DA9FFE8858C5A27F4311E9801A44`

Reproduktion im Projektverzeichnis:

```powershell
npm test
node tests\phase0452f-browser-runner.mjs
```

Der Browserrunner deckt die Browser-Fixtures, fünf Stressfamilien, drei
Commit-Retry-Läufe und beide erzwungenen Prozessabbrüche ab. Für alle
Fehlertests und Prozessabbrüche werden synthetische Daten verwendet.
`node --check` für beide geänderten Testmodule und `git diff --check`
bestanden.

Das Evaluationsverzeichnis war bereits vor Phase g vollständig untracked;
zu Beginn dieser Phase 547 Git-Status-Einträge, nach den Phase-g-Artefakten
551. Das Repository hat keinen Commit auf dem aktuellen Branch. Git-Diff
allein erfasst diese Dateien nicht; `git diff --check` wurde deshalb
zusätzlich für jede geänderte/untracked Datei einzeln ausgeführt.

Geändert: `src/phase0452e/key-envelope.mjs`,
`tests/phase0452e-key-envelope.test.mjs`,
`tests/phase0452f-browser-runner.mjs`,
`tests/phase0452g-stress.mjs` und die Phase-g-Dokumentation. Keine Änderung
an SQLCipher, WASM oder öffentlichen SpiderBasic-PBI-Dateien.
