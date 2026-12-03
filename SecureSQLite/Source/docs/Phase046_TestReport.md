# Phase 0.4.6 – Testbericht

## Status: PASS – isolierte Entwicklungsphase

Ausführung mit Node.js und Microsoft Edge 158.0.4370.45, ausschließlich
synthetische Daten. Keine Produktionsfreigabe.

| Prüfung | Ergebnis |
|---|---|
| Vollständige Node-Regression | PASS, 95 Tests |
| Key-Envelope-Re-Wrap | PASS; neues Passwort entsperrt denselben DEK, altes Envelope bleibt separat gültig, neues Envelope weist falsches altes Passwort ab |
| Passwortwechsel-Edge-Integration | PASS; falsches aktuelles Passwort, ungültiges neues Passwort, atomarer IDB-Abbruch, Unknown-Outcome-Auflösung und kein automatischer Retry |
| Unveränderter Datenzustand | PASS; Head, Commit, Snapshot und Datenrevision nach Passwortwechsel identisch; Package-Revision bleibt 1 |
| Session-Key-Abgleich | PASS; gültiges Envelope mit abweichendem DEK wird abgewiesen und Session geschlossen |
| Session-Serialisierung | PASS; Query während gehaltenem Passwortwechsel wird erst danach ausgeführt |
| Lock-/Unlock-Lifecycle | PASS; dirty/pending-Zustände werden nicht verworfen; saubere Session sperrt und öffnet erneut über Passwort-Bootstrap |
| Vorhandene Browserregressionen | PASS; atomare IndexedDB-Operationen, CAS, Commit-Auflösung, NormalRestore, Ownership, Mehrfenster, Reload, Neustart und Prozessabbrüche |
| Microsoft Edge-Stresstests | PASS; vorhandene reduzierte Durchläufe: 5 konkurrierende Entsperrungen, 3 Initialisierungen, 5 Commit-Batches; 3 Reloads bei gehaltenem Lock und 3 Commit-Abbruch-/Retry-Läufe |
| Erzwungener Edge-Prozessabbruch | PASS; während entsperrter Session und laufendem Commit; danach Passwortpflicht, Lock-Verfügbarkeit und bestätigte Daten geprüft |
| 64-MiB-Bridge / repräsentativer SQLite-End-to-End-Test | Phase-g-Nachweise wiederverwendet; 64-MiB-Bridge ist kein Nachweis einer 64-MiB-SQLite-Datenbank |
| SQLCipher-/Embedded-WASM-Integrität | PASS; Prüfsummen unverändert gegenüber Phase 0.4.5.2g |
| Syntax / Whitespace | PASS; `node --check` für geänderte JavaScript-Module, `git diff --check` bzw. `git diff --no-index --check` für untracked Dateien |

Die Unknown-Outcome-Fälle sind getrennte Simulationen: Ein tatsächlich
gespeicherter neuer Envelope wird durch erneutes Lesen als Erfolg erkannt.
Ein simulierter Unknown-Ausgang bei unverändertem altem Envelope wird genau
einmal versucht, als nicht bestätigt zurückgegeben und nicht wiederholt.
Der IndexedDB-Abbruch nach `put` ist eine Fault-Injection, kein echter
Browser-Quota-Fehler.

Hashes:

- SQLCipher-JavaScript SHA-256:
  `57522152F9C1A0094346599F4301A4A16197B82551068F59A3949FC658B5013F`
- Direkt aus dem JavaScript dekodiertes Embedded-WASM SHA-256:
  `29F23A15901BE98F9A42731EA42D9D903A89DA9FFE8858C5A27F4311E9801A44`

Reproduktion im Projektverzeichnis:

```powershell
npm test
node tests\phase0452f-browser-runner.mjs
```

Die gezielte Sicherheitsprüfung, konkreten Funktionen und verbleibenden
Grenzen dokumentiert [Phase046_PasswordChange.md](Phase046_PasswordChange.md).
Die späteren SpiderBasic-Kernnachweise und externe unabhängige Prüfung sind
keine Voraussetzung für den Abschluss dieser isolierten Entwicklungsphase.
