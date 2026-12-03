# Phase 0.4.4.3.4 - Historische Wiederherstellung

## Ergebnis

HistoricalRestore erzeugt aus einem authentifizierten historischen Snapshot eine
neue eigenständige Datenbank. Der aktuelle Datenbestand bleibt erhalten.

## Verfahren

`sqlite3_backup()` wurde mit einem isolierten C/WASM-Candidate praktisch
nachgewiesen. Das Ziel erhält einen neuen unabhängigen DEK und die neue
Zufallsidentität. Danach wird die kopierte `__phase0442a5_meta`-Zeile auf
Revision 1 aktualisiert.

## Build

Der historische Kandidat liegt unter `dist/phase0443_4/sqlcipher.mjs`.
SHA-256: `ab0e6ed9898912a4c8fa8a2a9c35c01da988c0b6d9c3538a6bb696a26f18e279`.
Zwei unabhängige Clean Builds mit getrennten Cache-/Output-Verzeichnissen
erzeugten denselben SHA-256.

## Browser

Microsoft Edge 158.0.4370.45 führte den Datei-Roundtrip erfolgreich aus:

- Historischer Download: 24.664 Byte
- SHA-256: `9b97a7f005bfa8b03187f534063b2fa4b1bea74d657183956899243e0d26e964`
- Historische Revision: 9
- Datenbank A blieb `aktueller-stand`
- Datenbank B erhielt `historisch-neuer-stand`
- Fremdschlüssel und Integrity: PASS
- externe Requests: 0

## Regression

- Node: 72/72
- C-Fault-Injection: 4/4
- Machbarkeit und HistoricalRestore Node: 2/2
- Edge HistoricalRestore: 5 Checks/5 bestanden

## Grenzen

Keine dauerhafte Browser-Neustart-Persistenz, keine IndexedDB-Produktion,
kein DEK-Export, keine öffentliche PBI-Integration und keine vollständige
große Speicher-/Performance-Matrix. NoAntiRollback bleibt unverändert.
