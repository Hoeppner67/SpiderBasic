# Phase 0.4.4.2a.3 – KeyManager und Rohschlüsselbrücke (historisch)

> Historischer Bericht zum ursprünglichen `.3`-Kandidaten. Der Abschluss für
> `.3b` enthält die aktualisierten Implementierungs- und Testergebnisse:
> [Phase0442a3b_Report.md](Phase0442a3b_Report.md). Das damalige Browserresultat
> bleibt unter
> [phase0442a3-browser-result-phase-3.json](../tests/phase0442a3-browser-result-phase-3.json)
> erhalten.

Stand: 2026-11-26. Dies ist ein isolierter Evaluationskandidat, keine
Produktionsfreigabe. Alle Änderungen befinden sich unter
`evaluation/sqlcipher-wasm`; Vendor-Dateien, die ursprüngliche
SecurityLibrary und die öffentliche `SQLite.pbi`-Schnittstelle wurden nicht
geändert.

## Implementierung

- Interner `KeyManager` für kryptografisch zufällige 32-Byte-DEKs, isolierte
  Adoption, Generationen, parallele scoped Operations, kontrolliertes Release
  und Fehlerzustände bei fehlgeschlagenem Close.
- Vorbereitung eines nicht exportierbaren HKDF-abgeleiteten HMAC-Keys;
  keine Persistierung oder produktive Verwendung.
- C-Handle-Registry mit getrennten Create-/Existing-Pfaden und 32-Byte-
  Rohschlüsselbrücke. Der C-Code kodiert das SQLCipher-Format
  `x'<64 hex chars>'` und bereinigt den temporären Puffer.
- VFS-Existenzprüfung vor neuem Datei-Create. Der Browsertest belegte, dass
  `SQLITE_OPEN_EXCLUSIVE` allein in der getesteten WASM-VFS-Konfiguration eine
  vorhandene Datei nicht zurückwies.
- Isolierter Adapter mit Datenbankverifikation, Integritätsprüfungen,
  Snapshot-Wiederherstellung und KeyManager-Lebenszyklus.

## Build und Artefakte

Der Build verwendete SQLCipher 4.20.0 aus Commit
`355d4db92d3404e71faa8088d071a71d767807f4`, SQLite 3.54.1, OpenSSL 3.5.9
und Emscripten 7.0.1 (Commit
`ac0578743420bcbe9a4f77d0b6599c25f8d43702`). Das Buildskript prüft die
erwartete Emscripten-Version vor dem Kompilieren.

| Artefakt | SHA-256 |
|---|---|
| `phase0442a3-bridge.o` | `e62b78c020ff4fe9861b38ad7315b6bf17897837f7095a2028abd523bd084bb7` |
| `sqlcipher.mjs` | `784999008634b6cf213930aa489f8e5daced62be5fdc60a183d286ad2e3d5c48` |

Das Kandidatenmodul liegt lokal unter `dist/phase0442a3/sqlcipher.mjs`
(ignoriertes Build-Artefakt). Der Build war erfolgreich. Emscripten meldete
die bestehende Deprecation-Warnung zu `$allocateUTF8`; sie blockierte den
Build nicht.

## Verifikation

- Fokussierte KeyManager- und Transfer-Tests: **11/11 bestanden**.
- Gesamte Node-Evaluationssuite: **23/23 bestanden**.
- Phase-0.4.4.2a.3-Browserprobe in integriertem VS-Code-Chromium 150:
  **7/7 bestanden**, **0 fehlgeschlagen**, **0 externe Requests**.
- Bestehende Snapshot-/Authorizer-Probe mit dem neuen Kandidaten:
  **12 bestanden**, **1 erwartete NoAntiRollback-Einschränkung**,
  **0 fehlgeschlagen**, **0 externe Requests**.
- Rohschlüssel-Kompatibilität bestand in beiden Richtungen. Falscher Schlüssel,
  Klartext-/beschädigte Dateien, parallele Datenbankisolation,
  Snapshot-Wiederherstellung, ungültige Handles und Create auf bestehendem
  Pfad wurden geprüft.

Die beiden absichtlich falschen Schlüsselversuche erzeugen erwartete
SQLCipher-HMAC-Fehlerlogs; beide wurden korrekt abgewiesen und nicht als
erfolgreiches Öffnen gewertet.

Maschinenlesbarer Browserbericht:
[phase0442a3-browser-result-phase-3.json](../tests/phase0442a3-browser-result-phase-3.json).
Abnahmeübersicht:
[Phase0442a3_AcceptanceMatrix.md](./Phase0442a3_AcceptanceMatrix.md).

## Nicht ausgeführte Prüfungen und Freigabegrenzen

Der Headless-Edge-Lauf wurde versucht, aber der installierte Edge-CLI-Aufruf
mit `--dump-dom` lieferte keinen DOM-Output; daher ist kein Edge-Testresultat
verifizierbar. Eine zweite unabhängige Build-Reproduktion sowie die getrennten
18-Core- und 134-SpiderBasic-Edge-Suiten wurden nicht erneut ausgeführt. Der
integrierte Chromium- und Node-Lauf ersetzt diese Nachweise nicht. Außerdem
wurden OpenSSL 3.5.9 und dessen Lieferkette nicht neu sicherheitsbewertet. Die
Implementierung bleibt daher Evaluationscode; es gibt keine
Produktionsfreigabe.

Weitere Architekturgrenzen sind in
[Phase0442a3_KeyManagement.md](./Phase0442a3_KeyManagement.md) dokumentiert.
