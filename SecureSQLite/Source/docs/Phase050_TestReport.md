# Phase 0.5.0 – Testbericht

## Status: PASS – isolierte Entwicklungsphase

Windows, Node 24.18.0, SpiderBasic 4.00 (`sbcompiler.exe`), Microsoft Edge
158.0.4370.45 in einem temporären, persistenten Profil, ausschließlich
synthetische Daten. Keine Produktionsfreigabe. Die Edge-Ergebnisse stehen in
[`tests/phase050-spiderbasic-edge-result.json`](../tests/phase050-spiderbasic-edge-result.json).

## Verbindliche Kernnachweise im kompilierten SpiderBasic-4.00-Kontext

Die Anwendung [`Phase050_IntegrationTest.sb`](../examples/spiderbasic/Phase050_IntegrationTest.sb)
bindet `SecureSQLite.pbi` ein, wird mit `sbcompiler.exe` kompiliert und läuft
als erzeugtes HTML in Edge. Jeder Lauf bestand.

| Nachweis | Ergebnis |
|---|---|
| 1. 64-MiB-Bridge-Test | PASS. 67.108.864 Byte großer SpiderBasic-Speicher (`AllocateMemory`), Bridge-Kopie byteidentisch (`CompareMemory`), unabhängig im Node-Runner berechneter SHA-256 stimmt mit dem Digest der Bridge überein (`6a977cb81a0a90abd339d456141b8c07d5d7c73253dbd458e5051dcbed2262ca`), Kopie unabhängig vom Original. Dauer ca. 0,9 s. **Kein Nachweis einer 64-MiB-SQLite-Datenbank.** |
| 2. Repräsentativer SQLite-End-to-End-Test | PASS, 44 Prüfungen, ca. 13 s. Passwortgeschütztes Anlegen, Tabellen mit Fremdschlüssel, 100 + 200 Zeilen mit Unicode (Umlaute, Nicht-BMP-Zeichen), Fließkomma und NULL, 25-MiB-BLOB (26.214.400 Byte, SHA-256 `efb98fb8…0032`), Commit, fünfmalige Rückprüfung nach Anlegen, Sperren/Öffnen, Passwortwechsel, Import und abgewiesenem Import. Backup-Export (26.788.248 Byte), Validierung, Import in neuen Namespace, Passwortwechsel (altes Passwort wird abgewiesen, `ERR_ENVELOPE_AUTH`). |
| Reload und Browserneustart | PASS. Neue Seite nach Reload und nach vollständigem Schließen/Neustart des Edge-Kontexts öffnete den Datensatz mit dem neuen Passwort und las alle Daten (inkl. BLOB) korrekt. |
| 3. Mehrtab-Prüfung | PASS. Tab 1 hielt die Sitzung; Tab 2 wurde dreimal mit `STORAGE_BUSY` abgewiesen, öffnete nach `StartLock()` in Tab 1 erfolgreich und las die bestätigten Daten. |
| 4. PBKDF2-HMAC-SHA-256, 600.000 Iterationen | PASS. Ein Recorder auf `SubtleCrypto.deriveKey/deriveBits` sah im kompilierten e2e-Lauf 14 PBKDF2-Ableitungen; alle mit SHA-256 und 600.000 Iterationen. Keine andere PBKDF2-Konfiguration. Zusätzlich 35 HKDF-Ableitungen. |

## Backup und Wiederherstellung (öffentliche API)

| Prüfung | Ergebnis |
|---|---|
| `StartExportBackup()`, `TakeBuffer()` | PASS (25-MiB-Datensatz) |
| `StartValidateBackup()` gültig / falsches Passwort / manipuliertes Paket | PASS / `ERR_ENVELOPE_AUTH` / `ERR_BACKUP_AUTH` |
| `StartImportBackup()` in leeren Namespace | PASS; Inhalt nach `StartOpen()` identisch |
| `StartImportBackup()` in belegten Namespace | `STORAGE_CONFLICT`; vorhandener Datensatz danach vollständig unverändert lesbar |
| Ersetzung vorhandener Datenbestände | **Nicht implementiert und nicht Teil der API** |

## Regressionen und Quellprüfungen

| Prüfung | Ergebnis |
|---|---|
| Node-Gesamtsuite | PASS, 104/104 (99 verbindliche Regressionstests aus Phase 0.4.7 + 5 neue Bridge-Tests) |
| Neue Node-Tests | `tests/phase050-bridge-core.test.mjs`: Initialisierungsschutz, Parameterbindung/-kopie/-bereinigung, Ergebniszugriff, Einmalpuffer, Importkopie und Fehlercodes, Handle-Lebenszyklus |
| SQLCipher-JavaScript SHA-256 | `57522152F9C1A0094346599F4301A4A16197B82551068F59A3949FC658B5013F` (Quelle und kopiertes Build-Artefakt) |
| Embedded WASM | 3.216.436 Byte, SHA-256 `29F23A15901BE98F9A42731EA42D9D903A89DA9FFE8858C5A27F4311E9801A44`, aus der Build-Kopie extrahiert und validiert |
| Syntaxprüfung | `node --check` für alle neuen Module, Tests und den Runner |
| Gezielte Quellprüfung | siehe [Phase050_SpiderBasicIntegration.md](Phase050_SpiderBasicIntegration.md); ein Befund (Ergebnis-BLOBs nicht überschrieben) wurde behoben |

Die einzigen protokollierten Browser-Konsolenfehler waren 404-Antworten für
`/favicon.ico`.

## Nicht ausgeführt (reduziertes Prüfkonzept)

Keine zusätzlichen Stress-, Last- oder Sicherheitsphasen. Die Prozessabbruch-,
Quota-, Stress- und Mehrfenster-Nachweise der Phasen 0.4.5.2g und 0.4.7
wurden nicht wiederholt, da die zugrunde liegenden Module unverändert sind.
Nicht im kompilierten Kontext ausgeführt: `StartResolveCommit()`, Auslieferung
über den IDE-Webserver, andere Browser als Edge, mobile Browser.

## Reproduktion

```powershell
npm test
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\Build-Phase050.ps1
node .\tests\phase050-spiderbasic-runner.mjs
```

Manueller Test in Edge: `Start-BrowserTest.ps1` mit der Datei
`dist\phase050\Phase050_IntegrationTest.html`, z. B.

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\Start-BrowserTest.ps1 -StartPage 'dist/phase050/Phase050_IntegrationTest.html#scenario=e2e&db=manuell-0050'
```

Weitere Szenarien über den Hash-Parameter: `scenario=bridge64`, `scenario=verify&db=…`
(nach `e2e`), `scenario=hold&db=…` und `scenario=contend&db=…` (zwei Tabs;
Befehle `__phase050Command = 'lock'` bzw. `'retry'` in der jeweiligen
Browserkonsole).
