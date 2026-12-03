# Phase 0.4.5.2c – notwendige Abschlussprüfungen

## Umfang und Ergebnis

Gezielte Abschlussprüfungen für Phase 0.4.5.3, ausschließlich mit synthetischen
Daten. Keine umfassende Browser-Suite und keine zurückgestellten Prüfungen
wurden erneut ausgeführt.

Die reguläre Engine wurde in integriertem VS-Code-Chromium 150 geprüft.
Ownership- und Idempotenzfälle wurden direkt gegen
`IndexedDBStorageEngine` ausgeführt; Persistenz-Readbacks erfolgten über neu
geöffnete Engine-Verbindungen. **Die geänderte App-Fixture selbst konnte nicht
aktualisiert werden und bleibt offen**; der direkte Browsernachweis ersetzt
nicht die verlangte Korrektur des bestehenden Fixtures.

## Prüfungen

| Prüfung | Erwartung | Tatsächliches Ergebnis | Status |
|---|---|---|---|
| `initializeDataset` mit Offset-View, externen Sentinels und sofortiger Quellmutation | Genau der ursprüngliche View-Inhalt; kein zugrunde liegender Puffer; Readback über neue Verbindung | 216 Bytes bytegenau; gespeicherter ArrayBuffer 216 Bytes; Quelle hatte 260 Bytes; keine Extra-Bytes | PASS |
| `commitSnapshot` mit Offset-View, externen Sentinels und sofortiger Quellmutation | Genau der ursprüngliche View-Inhalt; kein zugrunde liegender Puffer; Readback über neue Verbindung | 216 Bytes bytegenau; gespeicherter ArrayBuffer 216 Bytes; Quelle hatte 292 Bytes; Head Generation 2 | PASS |
| Gleiche Op-ID mit identischer vollständiger Commit-Eingabe | Idempotente Bestätigung ohne zusätzlichen Commit | `reused: true`; Head blieb Generation 2; Snapshotzahl blieb 2 | PASS |
| Gleiche Op-ID, abweichendes `expectedDataRevision` | Kontrollierter Konflikt, persistenter Zustand unverändert | Vor Fix ohne Fehler akzeptiert; nach Fix `STORAGE_CONFLICT`; Head 2 und Snapshotzahl 2 | PASS nach Fix |
| Gleiche Op-ID, abweichendes `newDataRevision` | `STORAGE_CONFLICT` | `STORAGE_CONFLICT`; persistenter Head unverändert | PASS |
| Wiederholung eines bestätigten Commits nach Fortschritt auf Generation 3 | Idempotente Bestätigung, kein Überschreiben des neuen Heads | `reused: true`; Head blieb 3; Snapshot der alten Op-ID blieb bytegenau | PASS |
| Gleiche Op-ID mit abweichenden Snapshot-Bytes | `STORAGE_CONFLICT` | `STORAGE_CONFLICT`; Head blieb 3 | PASS |
| Persistenter Head hinter bestätigtem Commit zurückgesetzt | `resolveCommit` liefert `Commit_Unknown` | `Commit_Unknown` (`CommitRecordAheadOfHead`); persistenter Head Generation 1 | PASS |
| Integration in vorhandenes Browser-Ownership-Fixture | Fixture übergibt die tatsächliche View direkt | Nicht geändert; bisheriger Helper verwendet weiterhin ein neu erzeugtes Snapshot-Array | BLOCKED |

Der erste gezielte Idempotenzlauf deckte den Fehler auf: `expectedDataRevision`
war nicht im Commit-Datensatz persistiert und konnte deshalb beim Op-ID-Replay
nicht verglichen werden. Der Fix ergänzt `previousDataRevision` im regulären
Commit-Datensatz und in der Wiederverwendungsprüfung. Der neue Browserlauf mit
cache-busting Import des geprüften Moduls bestand danach.

## Übernommene Nachweise aus 0.4.5.2b

Die Transaktionsreihenfolge und atomaren Store-Operationen wurden durch die
zusätzliche Metadaten-Eigenschaft nicht geändert. Daher bleiben folgende
bereits praktisch nachgewiesenen Ergebnisse gültig und wurden nicht unnötig
wiederholt:

- Vier Init-Fault-Punkte und acht Commit-Fault-Punkte; Readback nach Abbruch
  über neue Verbindung: PASS.
- Simuliertes Quota mit persistentem Erhalt des alten Heads: PASS.
- Zwei-Tab-CAS mit gleichen Ausgangsständen, verschiedene/gleiche Op-IDs:
  jeweils genau ein Gewinner und kontrollierter Konflikt: PASS.
- Retention, Lifecycle und 24 Commit-Zyklen mit Integritätsprüfung: PASS.
- Binäre Speichermatrix 64 KiB bis 64 MiB mit drei Wiederholungen und
  Readback-Prüfung: PASS (Chromium; Messwerte siehe Vorbericht).

Diese übernommenen Ergebnisse sind keine Edge-, Neustart-, Prozessabbruch-
oder echten Quota-Nachweise.

## Regressionen und Artefakte

- `npm test`: **87/87 PASS**, nach der Engine-Änderung; bestehende Snapshot/
  Restore-, C-Fault- und Backup-Fault-Tests enthalten.
- `node --check src/phase0452/indexeddb-storage-engine.mjs`: PASS.
- `git diff --check`: PASS.
- Geprüfter Engine-Quellstand SHA-256:
  `0262B4345FC08DBE9258E23F791072C6B8CF00BF457EB8C50B9D2C18AC5FE807`.
- Maschinenlesbarer gezielter Bericht:
  `tests/phase0452c-targeted-result.json`.
- JavaScript SQLCipher SHA-256 unverändert:
  `57522152F9C1A0094346599F4301A4A16197B82551068F59A3949FC658B5013F`.
- Embedded WASM SHA-256 unverändert:
  `29F23A15901BE98F9A42731EA42D9D903A89DA9FFE8858C5A27F4311E9801A44`.

Keine WASM-, Bibliotheks- oder öffentlichen SpiderBasic-Moduländerungen.

## Zurückgestellt

Wie beauftragt nicht erneut ausgeführt: vollständiger Edge-E2E-Lauf,
vollständiger Browserneustart, erzwungener Prozessabbruch, tatsächlicher
browserseitiger Quota-Fehler, weitere Performance-Messungen und große
Speichermatrix, große SQLCipher-Restore-Operationen, mobile Geräte sowie
historische SpiderBasic-Kompatibilitätssuiten. Edge/Neustart/Prozess/echte
Quota bleiben BLOCKED; zusätzliche Performance- und Kompatibilitätsnachweise
bleiben DEFERRED. Übernahme insbesondere nach Phase 0.4.5.6.

## Empfehlung

**Eingeschränkte Entwicklungsfreigabe Phase 0.4.5.3: NEIN – noch nicht
vollständig abgenommen.** Die Engine-Funktionalität und Regressionen sind
bestanden; die ausdrücklich geforderte Korrektur des vorhandenen
Browser-Ownership-Fixtures ist jedoch BLOCKED und damit Freigabekriterium 1
nicht erfüllt. Nach Korrektur und erfolgreichem Lauf genau dieses Fixtures
kann die isolierte Entwicklungsfreigabe neu bewertet werden. Das ist keine
Produktionsfreigabe. Phase 0.4.5.3 wurde nicht begonnen.
