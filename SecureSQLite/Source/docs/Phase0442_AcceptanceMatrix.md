# Phase 0.4.4.2 – Abnahmematrix

Bewertung auf Basis des isolierten Prototyps. **BESTANDEN** bedeutet nur, dass
die angegebene Probe im VS-Code-Chromium 150 bestanden wurde; es ist keine
Produktionsfreigabe.

| Kriterium | Ergebnis | Nachweis |
|---|---|---|
| C-Authorizer-Allowlist erlaubt benötigte SQL-Aktionen und weist unsichere Aktionen ab | BESTANDEN | `A01`, `A02`: ATTACH/DETACH, Journalwechsel, `writable_schema`, temporäre Tabellen, Schlüsseländerung, Rekey, Export, Extension-Aufruf und `VACUUM INTO` |
| Transaktionszustand und aktive Statements werden über C geprüft | BESTANDEN | `A02`, `S01`, `C01`: Schreibtransaktion erkannt, Snapshot bei aktiver Transaktion abgelehnt, offenes Statement verhindert Close |
| Snapshot kopiert verschlüsselte Bytes und speichert kein Klartext/Passphrase | BESTANDEN | `S02`: kein Klartextmarker/SQLite-Header, Passphrase-Metadaten fehlen |
| IndexedDB-Generationen werden atomar geschrieben und geprüft | BESTANDEN | `S02`, `S03`, `F01`: Read-back, vorherige Generation erhalten, ungültige Eingabe ändert Head nicht |
| Wiederherstellung und Passphrasefehler | BESTANDEN | `R01`: frische WASM-Instanz liest Zeilen und BLOB; falsche Passphrase wird abgelehnt |
| SQLCipher-/SQLite-/OpenSSL-Laufzeitversion aus geladenem WASM | BESTANDEN | `V01`/`A02`: SQLite 3.49.2, SQLCipher 4.9.0, OpenSSL 3.5.9 |
| Externe Netzwerkressourcen | BESTANDEN | `N01`: keine externen Requests; tatsächlich geladene lokale Ressourcen im JSON-Bericht |
| Anti-Rollback | ERWARTETE EINSCHRÄNKUNG | `B01`: älterer gültiger Head wird gemäß `NoAntiRollback` akzeptiert |
| Separate Validierung in Microsoft Edge | AUSSTEHEND | Lauf erfolgte im integrierten VS-Code-Chromium 150 |
| Quota/OOM/Abbruch/Crash, Multi-Tab/Worker, Bereinigung und Produktionsintegration | NICHT NACHGEWIESEN | Nicht Teil der verifizierten Probe |
| Build-Provenienz / OpenSSL-Eingabe | TEILWEISE NACHGEWIESEN | Passender Checkout-Pin und Input-Hashes identifiziert; absolute Eingabepfade/Aufrufzeile fehlen im Log, kein Clean-Build |
| Produktionsfreigabe | NICHT ERTEILT | Build-Provenienz und Sicherheits-/Lieferkettenprüfung sind unvollständig |

Der ursprüngliche maschinenlesbare Lauf:
[phase0442-chromium-result.json](../tests/phase0442-chromium-result.json).
Der ergänzte Lauf mit Laufzeitversionsnachweis:
[phase0442a-chromium-inventory.json](../tests/phase0442a-chromium-inventory.json).
Für den manuellen Lauf in Edge ist die konkrete Datei
`evaluation\sqlcipher-wasm\examples\browser\Phase0442_SnapshotProbe.html`.
