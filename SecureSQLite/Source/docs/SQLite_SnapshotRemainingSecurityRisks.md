# Verbleibende Sicherheitsrisiken

- Vollständiger lokaler Rollback ohne externen Frischeanker bleibt NoAntiRollback-Risiko.
- Same-Origin-JavaScript und modifizierte WASM-Module liegen außerhalb der kontrollierten Grenze.
- Speicherlöschung im Browser ist nicht garantiert vollständig.
- Keine dauerhafte IndexedDB-Persistenz oder Gerätewiederherstellung.
- Historische SpiderBasic-Suiten und 64-MiB-Speichermatrix bleiben zurückgestellt.
