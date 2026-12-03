# Phase 0.4.4.2a.3 – Abnahmematrix (historisch)

> Diese Matrix dokumentiert ausschließlich den ursprünglichen `.3`-Stand.
> Die aktualisierte Abnahmematrix für `.3b` steht in
> [Phase0442a3b_AcceptanceMatrix.md](Phase0442a3b_AcceptanceMatrix.md).
> Historisches Testergebnis:
> [phase0442a3-browser-result-phase-3.json](../tests/phase0442a3-browser-result-phase-3.json).

| Kriterium | Ergebnis | Nachweis |
|---|---|---|
| DEK ist exakt 32 Byte und nutzt Web Crypto ohne Fallback | BESTANDEN | Unit-Tests: Entropieanforderung, fehlende Crypto-API und Fehlerbereinigung |
| Adopt validiert Länge und kopiert den Quellpuffer | BESTANDEN | Unit-Test: Änderung des Quellpuffers ändert den internen DEK nicht |
| Scoped Operationen, Generationen und Release | BESTANDEN | Unit-Tests: parallele Nutzung, Drain aktiver Operationen, stale-result Ablehnung und Close-Fehlerzustand |
| HKDF-Vorbereitung ist nicht exportierbar | BESTANDEN | Unit-Test: nicht exportierbarer HMAC-`CryptoKey` mit begrenzten Nutzungen |
| WASM-Transfer prüft Bounds und bereinigt nach Speicherwachstum | BESTANDEN | Unit-Tests: aktuelle Heap-View, Pufferbereinigung, Fehler- und Trap-Pfad |
| SQLCipher-Rohschlüsselkonvertierung und bidirektionale Kompatibilität | BESTANDEN | Browser K01/K02: C-Brücke ↔ SQLCipher-`PRAGMA key` mit synthetischem 32-Byte-Key |
| Neue Datenbank überschreibt keinen vorhandenen Pfad | BESTANDEN | Browser F02: VFS-Existenzprüfung und erneuter Exclusive-Open |
| Falscher Schlüssel lehnt vorhandene Datenbank ab und erhält Datei | BESTANDEN | Browser K02 |
| Mehrdatenbank-Isolation und Snapshot-Wiederherstellung | BESTANDEN | Browser K03: zwei unabhängige Datenbanken und Wiederherstellung aus verschlüsseltem Snapshot |
| Klartext- und beschädigte Datei werden abgewiesen, Dateien bleiben erhalten | BESTANDEN | Browser F01 |
| SQLCipher-/SQLite-Version, Snapshot- und Authorizer-Regression | BESTANDEN | Integriertes Chromium: 12 bestanden, 1 erwartete NoAntiRollback-Einschränkung, 0 fehlgeschlagen |
| Gesamte Node-Evaluationssuite | BESTANDEN | `node --test tests\*.test.mjs`: 23/23 |
| Externe Requests in den Browserproben | BESTANDEN | 0 externe Requests |
| Headless Microsoft Edge-Lauf für Phase 0.4.4.2a.3 | BLOCKIERT | Edge-CLI-Aufruf mit `--dump-dom` lieferte keinen DOM-Output; kein Edge-Testresultat verifizierbar |
| Separate 18-Core- und 134-SpiderBasic-Edge-Regressionen | NICHT AUSGEFÜHRT | Keine Phase-0.4.4.2a.3-spezifischen Runner in dieser isolierten Evaluation vorhanden |
| Zweiter unabhängiger Build/Reproduktion | NICHT AUSGEFÜHRT | Nur ein Kandidatenbuild erstellt |
| Produktionsfreigabe | NICHT ERTEILT | Sicherheits-, Lieferketten-, Snapshot- und Anti-Rollback-Schranken bleiben offen |

Der historische Browser-Kandidatenlauf ist unter
[phase0442a3-browser-result-phase-3.json](../tests/phase0442a3-browser-result-phase-3.json)
protokolliert. Der vollständige Bericht beschreibt Build, Artefakthashes und
offene Kriterien.
