# Phase 0.4.4.2a – Abnahmematrix

Die Nachweise unterscheiden Erstbuild, zweite Reproduktion und Vendor.
Kandidatenspezifische Ergebnisse sind jeweils verlinkt; der Vendor-Node-Lauf
ist ausdrücklich kein Kandidatennachweis.

| Kriterium | Ergebnis | Nachweis |
|---|---|---|
| Geladene Buildversionen | BESTANDEN | Chromium 150 meldet SQLCipher 4.20.0 community, SQLite 3.54.1, OpenSSL 3.5.9 |
| Erforderliche SQL-Operationen und Authorizer-Grenzen | BESTANDEN | `A01`, `A02`; unsichere ATTACH/DETACH-, PRAGMA-, Extension- und Exportpfade werden abgewiesen |
| Transaktionsstatus und Snapshotblockade | BESTANDEN | `A02`, `S01`; aktiver Schreibvorgang wird erkannt, Snapshot abgelehnt, kein implizites Rollback |
| Verschlüsselte Speicherung ohne Passphrase-Metadaten | BESTANDEN | `S02`; Klartextmarker und SQLite-Header fehlen, keine Passphrase-Metadaten |
| Generationen, Wiederherstellung und falsche Passphrase | BESTANDEN | `S03`, `R01`; vorherige Generation erhalten, frische Instanz stellt Daten wieder her |
| Statement-Lifecycle und geprüfter Close | BESTANDEN | `C01`; offenes Statement führt zu `SQLITE_BUSY`, Close nach Finalize erfolgreich |
| Ungültige Eingabe ändert committed Head nicht | BESTANDEN | `F01` |
| NoAntiRollback-Verhalten | ERWARTETE EINSCHRÄNKUNG | `B01`; älterer gültiger Head wird akzeptiert, Anti-Rollback ist nicht implementiert |
| Externe Requests | BESTANDEN | `N01`; 0 externe Requests |
| Microsoft Edge | BESTANDEN | Headless Edge 158.0.4370.33; gleiche Versionen und Prüfergebnisse |
| SpiderBasic-Regressionssuite auf dem ersten Kandidaten | BESTANDEN | Edge: 134/134; [Resultat](../tests/phase0442a-spiderbasic-edge-result.json) |
| Browserkern-Regressionen auf dem ersten Kandidaten | BESTANDEN | Edge: 18/18; [Resultat](../tests/phase0442a-core-edge-result.json) |
| Snapshot-Regressionen auf dem ersten Kandidaten | BESTANDEN | Edge: 12/12; [Resultat](../tests/phase0442a-snapshot-edge-result.json) |
| Zweiter unabhängiger Build – funktionale Regressionen | BESTANDEN | Edge: 18/18, 12/12 und 134/134; [Kern](../tests/phase0442a-repro-core-edge-result.json), [Snapshot](../tests/phase0442a-repro-snapshot-edge-result.json), [SpiderBasic](../tests/phase0442a-repro-spiderbasic-edge-result.json) |
| Bitidentische Clean-Reproduktion | BESTANDEN | Beide Builds stimmen über 985 `libcrypto.a`-Mitglieder, SQLCipher-/Brückenobjekte, CJS/ESM/WASM, normalisiertes ZIP und Bridge-Modul überein; [Manifest](../custom-build/phase0442a/build-manifest.json) |
| Node-Regression auf dem aktuellen vendorten Paket | BESTANDEN, NICHT KANDIDATENSPEZIFISCH | `npm test`: 12/12; der Lauf nutzt den bestehenden Vendor-Build |
| Node-Pakettests im Kandidaten-Quellcheckout | BESTANDEN | Beide Kandidaten-Checkouts: 6/6 Gruppen nach Korrektur des VFS-Initialisierungstests und Bereitstellung der Cross-Platform-Fixture |
| Node-Adaptertests mit dem Kandidaten-CJS-Artefakt | BLOCKIERT | CJS-Ausgabe stellt die von der Browser-`SQLiteAPI` benötigten Low-Level-Funktionen nicht bereit (`_malloc` fehlt); nicht mit Browser-ESM-Ergebnissen gleichzusetzen |
| Raw-Key-Lifecycle, Snapshot-Authentifizierung und Anti-Rollback | NICHT IMPLEMENTIERT | Nicht Teil des Kandidaten |
| OpenSSL-3.5.9-Sicherheitsfreigabe | BLOCKIERT | OpenSSL-Advisory vom 17.11.2026 nennt 3.5 als betroffen; 3.5.10 für 01.12.2026 geplant |
| Produktionsfreigabe | NICHT ERTEILT | OpenSSL-Eignung, CJS-Evaluationsadapter und Architekturprüfungen für Raw-Key, authentifizierte Snapshots und unabhängigen Anti-Rollback-Trust-Anchor offen |

Ergebnisdatei:
[phase0442a-chromium-result.json](../tests/phase0442a-chromium-result.json).
Build-Provenienz:
[build-manifest.json](../custom-build/phase0442a/build-manifest.json).
