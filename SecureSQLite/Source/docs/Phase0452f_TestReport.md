# Phase 0.4.5.2f – Testbericht

## Ergebnis: PARTIAL

Ausführung am 30.11.2026 auf Windows, Node 24.18.0, Edge 158.0.4370.45
headless mit isoliertem temporärem Profil und synthetischen Daten. Zusätzlich
wurden die bestehenden Browser-Fixtures in integriertem VS-Code-Chromium
150.0.7871.250 ausgeführt. Es handelt sich nicht um eine Produktionsfreigabe.

| Prüfung | Ergebnis |
|---|---|
| Bestehende Node-Suite | PASS: 93/93; erwartete SQLCipher-Fehlermeldungen bei Negativtests |
| Edge und integriertes Chromium: tatsächliche Reloads, Bootstrap, Fehlpasswort, Manipulation, NormalRestore, zwei Fenster | PASS |
| Ownership, Idempotenz, CAS, Commit-Auflösung und simulierte Init-/Commit-Transaktionsabbrüche | PASS über vorhandene Browser-Fixtures |
| Simulierter Quota-Fehler beim Envelope | PASS; kein tatsächlicher QuotaExceededError |
| Regulärer Browserneustart mit persistentem isoliertem Profil und erneutem Öffnen bestätigter Daten | PASS in Edge |
| Erzwungener Tab-, Renderer- oder Browser-Prozessabbruch; Abbruch während Commit/Bootstrap | NOT TESTED |
| Reale Quota-/Speichererschöpfung | NOT TESTED |
| Wiederholter Mehrfenster-Stress, konkurrierende Initialisierung, Worker und fehlerhafte Session-Bereinigung | Nicht vollständig getestet |
| Unabhängige vollständige Sicherheitsprüfung und Legacy-Pfade | Nicht nachvollziehbar belegt |
| Snapshot-Erzeugung und Speicherbedarf separat | Nicht zuverlässig separat gemessen |

Der Neustarttest gibt die Session vor dem regulären Schließen frei. Er ist
kein Nachweis für Absturz oder automatisches Lock-Release bei Prozessverlust.
Der Fixture-Test zum Fensterschließen ist kein erzwungener Prozessabbruch.
Simulierte Fehler sind keine tatsächlichen Browser-Quota-Fehler.

## Performance

Je drei Durchläufe, synthetischer `zeroblob` der angegebenen Nutzdatengröße,
jeweils drei reguläre Commits und anschließender Bootstrap. Zeiten in ms,
Bereiche über drei Läufe; Initialisierung erfolgt vor dem Einfügen des Blobs.
Commit enthält Snapshot-Erzeugung und Persistenz. Der PBKDF2-Wert ist eine
separate Web-Crypto-Messung mit 600.000 Iterationen. IndexedDB-Zahl ist die
vom Browser geschätzte gesamte Origin-Nutzung nach drei Commits, nicht die
präzise Nettogröße der Datenbank oder ein Prozessspeicherwert.

| Nutzdaten MiB | PBKDF2 | Initialisierung | Commit 1 | Commit 2 | Commit 3 | Bootstrap | Snapshot Bytes | Origin-Nutzung Bytes |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 | 218–296 | 265–424 | 96–116 | 143–157 | 142–147 | 373–412 | 2.150.488 | 4.381.517–4.405.801 |
| 5 | 218–229 | 245–274 | 431–452 | 696–784 | 724–813 | 850–930 | 10.711.128 | 21.477.888–21.502.166 |
| 10 | 211–333 | 251–305 | 846–872 | 1.557–1.647 | 1.546–1.671 | 1.661–1.972 | 21.418.072 | 42.897.494–42.902.052 |
| 25 | 116–142 | 121–167 | 872–1.384 | 1.564–2.129 | 1.674–2.258 | 1.497–2.000 | 53.538.904 | 107.132.005–107.503.502 |

Die Werte schwankten während der Messung deutlich und sind keine
Leistungsgarantie. 50 und 100 MiB wurden angesichts der geringen freien
Speicherkapazität auf dem gemeinsam genutzten Rechner nicht ausgeführt.
Separate Snapshot-Zeiten, verlässlicher Peak-RAM und eine isolierte Messung
des Retention-Effekts fehlen.

## Reproduktion

Im Verzeichnis `SecureSQLite` nach `npm install`:

```powershell
npm test
node tests\phase0452f-browser-runner.mjs
$env:PHASE0452F_BENCHMARK = '1'
$env:PHASE0452F_SIZES_MIB = '1,5,10,25'
node tests\phase0452f-browser-runner.mjs
```

Der Runner startet einen eigenen Loopback-Server auf einem freien Port und
Edge mit einem neu erstellten isolierten temporären Profil. Er gibt JSON auf
stdout aus, räumt sein eigenes Profil auf und beendet sich bei Testfehlern
ungleich null. Mit `PHASE0452F_BROWSER` kann ein Chromium-kompatibles
Browser-Executable gewählt werden. Nur synthetische Daten verwenden; große
Messungen benötigen ausreichenden freien Speicher. Die Testseite ist
`examples/browser/Phase0452b_IndexedDBValidationTest.html`.

## Ausgangsstand und Integrität

Das Evaluationsverzeichnis war bereits vollständig untracked; 543
Git-Status-Einträge unter diesem Verzeichnis. Das Repository hat keinen
Commit auf dem aktuellen Branch. Git-Diff allein erfasst diese Dateien nicht.
Die vier in Phase 0.4.5.2e dokumentierten Quell-Hashes stimmten vor den
Änderungen überein. SQLCipher-JavaScript SHA-256:
`57522152F9C1A0094346599F4301A4A16197B82551068F59A3949FC658B5013F`.
Aus dem JavaScript direkt dekodiertes Embedded-WASM, 3.216.436 Bytes,
SHA-256:
`29F23A15901BE98F9A42731EA42D9D903A89DA9FFE8858C5A27F4311E9801A44`.

Geändert: `package.json`, `package-lock.json`,
`tests/phase0452f-browser-runner.mjs`, `docs/SQLite_AuthenticatedPersistence.md`
und die drei neuen Phase-0.4.5.2f-Berichte. Keine SQLCipher-, WASM-, PBI-
oder produktiven Quellcodeänderungen.
