# Phase 0.4.4.3.5b - Gezielte Abschlussvalidierung

## Candidate

- JavaScript SHA-256: `57522152f9c1a0094346599f4301a4a16197b82551068f59a3949fc658b5013f`
- Eingebettetes WASM: 3.216.436 Byte
- Eingebettetes WASM SHA-256: `29f23a15901be98f9a42731ea42d9d903a89da9ffe8858c5a27f4311e9801a44`
- WASM-Magic: `0061736d01000000`
- SQLCipher/SQLite: 4.20.0 community / 3.54.1

Der eingebettete Hash wurde durch Abfangen des tatsächlichen
`WebAssembly.instantiate`-Binärarguments und Validierung extrahiert.

## Backup-Fault-Injection

8 Fälle bestanden: init, vorerstem step, partieller step, busy/locked,
finish, target metadata, target verify und cleanup. Die source database blieb
in jedem Fall identisch/revisionsstabil.

## Schlüsselberechtigungen

`duplicateForHistoricalRestore` ist jobgebunden. Die temporären Kontexte
verweigern Transfer, Exec, Query und Snapshot. Wiederholung und falsche
Generationen werden abgewiesen.

## Edge

Edge 158.0.4370.45 bestand 6 Checks einschließlich NormalRestore der
historischen Zieldatenbank B. Die Datei war 24.664 Byte groß und hatte
SHA-256 `ab1cc809eeed27ac239b295a478d6467081e336f573ae100d0fb9a2a9ef9d5a0`.
15/15 unabhängige Strukturprüfungen bestanden.

## Regression

- Gesamte Node-Suite: 85/85
- Bestehende C-Fault-Injection: 4/4
- Neue Backup-Fault-Injection: 8/8
- Schlüssel-/Bridge-/Kompatibilität: 4/4

## Einschränkungen

Der vollständige A1/A2/B1-Konsolidierungsablauf und vier tatsächliche
Kandidat/HMAC-Kreuzkombinationen bleiben offen. Die 64-MiB-Browser-Matrix
bleibt DEFERRED für 0.4.4.M.
