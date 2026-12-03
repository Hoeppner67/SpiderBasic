# Phase 0.4.4.3.5 - Konsolidierte Gesamtprüfung

## Zusammenfassung

Der Kandidat `dist/phase0443_5/sqlcipher.mjs` konsolidiert die import/export/
HistoricalRestore-Komponenten und härtet die Schlüssel- und C-Bridge-Semantik.

## Candidate

- SHA-256: `57522152f9c1a0094346599f4301a4a16197b82551068f59a3949fc658b5013f`
- SQLite: 3.54.1
- SQLCipher: 4.20.0 community
- Emscripten: 7.0.1
- Preupdate hook: present
- Test-Fault-Export: absent

Two clean builds with separate cache/output directories produced identical
final JS SHA-256.

## KeyManager

General duplication was replaced by `duplicateForHistoricalRestore`. The
temporary key context is historicalScoped, cannot transfer, snapshot or execute
application SQL/queries, and is invalidated on release.

## C Bridge

The bridge marks historical source/target and copy operations in C. It requires
distinct handles/paths, open key contexts, autocommit and no active statements.

## Tests

- Node: 73/73
- C-Fault: 4/4
- Historical + copy: 2/2
- Conflict matrix: 9/9
- Edge HistoricalRestore: 5/5
- External requests: 0

## Remaining blockers

- No dedicated backup init/step/finish/target-verification fault-injection suite.
- No comprehensive 64-MiB browser memory matrix.
- Target NormalRestore is now Edge-verified as H05.
- Full A1/A2/B1 and candidate cross-HMAC matrices remain open.
- Historical SpiderBasic suites remain out of scope.
