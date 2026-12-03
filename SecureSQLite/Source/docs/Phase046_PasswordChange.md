# Phase 0.4.6 – Passwortwechsel und Session-Lock

## Status: PASS – isolierte Entwicklungsphase

Implementiert im internen Persistenzpfad. Keine Produktionsfreigabe,
Sicherheitszertifizierung, öffentliche SpiderBasic-API oder Änderung an
öffentlichen PBI-Dateien.

## Protokoll

`session.changePassword({ currentPassword, newPassword })` serialisiert sich
mit den übrigen Session-Aufrufen. Ein wartender Session-Aufruf wird erst nach
Abschluss des Passwortwechsels ausgeführt; ein anderer kooperierender
Session-Prozess kann wegen der gehaltenen Web-Locks-Sperre nicht parallel
entsperren oder schreiben.

1. Der aktuelle Bootstrap-Zustand wird unter der Session-Sperre gelesen und
   gegen den aktiven Head und die Datenbankidentität geprüft.
2. `currentPassword` entsperrt das bestehende Envelope. Eine zufällige
   Commit-HMAC-Challenge vergleicht den so entsperrten Schlüssel mit dem
   DEK der aktiven Session. Klartext-DEK und Schlüssel werden nicht
   exportiert. Bei gültigem Passwort, aber abweichendem DEK wird die Session
   geschlossen.
3. `newPassword` wird mit den unveränderten Parametern abgeleitet:
   PBKDF2-HMAC-SHA-256, 600.000 Iterationen, zufälliger Salt,
   AES-256-GCM und vollständige Header-AAD. Der vorhandene DEK wird durch
   eine KeyManager-Operation direkt in das neue Envelope verschlüsselt.
4. `replaceKeyEnvelope()` tauscht das Envelope in genau einer strikten
   IndexedDB-Transaktion atomar aus. Verglichen werden Package-Key,
   Datenbankidentität, Package-Revision und vollständige erwartete
   Envelope-Bytes. Format, Key-Identität und Package-Revision bleiben gleich.
   Head, Snapshot, Commit-Historie und Datenrevision werden nicht verändert.
5. Der persistente Bootstrap wird anschließend erneut gelesen. Ein
   unbekannter Schreibausgang gilt nur bei exakt bestätigtem neuem Envelope
   als Erfolg. Bei unverändertem altem Envelope wird der Schreibfehler
   offengelegt; es gibt keinen impliziten Retry. Ein dritter Zustand oder ein
   nicht auflösbarer Ausgang sperrt die Session und versucht Close,
   Ressourcenbereinigung und Lock-Freigabe. Fehler dieser Bereinigung werden
   ausdrücklich aggregiert, nicht als Erfolg behandelt.

Eine separate Envelope-Managementrevision ist nicht erforderlich: Alle
regulären Änderungen sind durch das exklusive Namespace-Lock serialisiert;
der CAS auf den vollständigen alten Envelope-Inhalt erkennt zusätzlich
veraltete oder widersprüchliche Pakete. Die feste Package-Revision 1 wird
nicht zweckentfremdet und die Commit-Managementrevision bleibt unverändert.

`session.lock()` sperrt neue Session-Aufrufe, wartet bereits eingereihte
Aufrufe ab und prüft dann den SQLite-Autocommit-/Transaktions-/Statement-
Zustand sowie die Revision gegen den letzten persistent bestätigten Head.
Bei uncommitted Daten, aktivem Transaktionszustand oder pending Commit wird
das Locken abgewiesen und die Session bleibt nutzbar. Es wird nicht
automatisch committet oder verworfen. Ein erfolgreich gesperrtes Dataset
wird ausschließlich über `openPersistentDataset()` wieder entsperrt.
`release()` bleibt das bestehende explizite Cleanup-/Teardown-Verhalten.

## Gezielte Sicherheitsprüfung

| Bereich | Geprüfte Funktionen | Befund |
|---|---|---|
| Schlüsselverwaltung | `KeyManager.encryptKeyEnvelope()`, `authenticateStorageCommit()`, `Phase0442a5Adapter.matchesSessionKey()` | Kein DEK-Export. Schlüsselgleichheit wird über zufällige HMAC-Ausgaben verglichen; Tags und Challenge werden überschrieben. |
| Key-Envelope | `rewrapKeyEnvelope()`, `unlockKeyEnvelope()` | KDF-Parameter und Format bleiben fest; die gesamte Header-AAD ist authentisiert. Das Re-Wrap verwendet den aktiven DEK und eine neue Salt-/Nonce-Kombination. Falsches aktuelles Passwort ändert keinen Speicherzustand. |
| Snapshot-/Commit-Authentifizierung | `encodeCommitAuthentication()`, `authenticateStorageCommit()`, `openBootstrapSession()` | Unverändert. Passwortwechsel erzeugt weder Snapshot noch Commit und verändert keine Commit-Authentisierung. |
| Web Locks / atomarer Austausch | `withStorageMutationLock()`, `IndexedDBStorageEngine.replaceKeyEnvelope()` | Namespace-Lock plus Mutation-Lock; ein strikt atomarer CAS ändert nur den Key-Package-Envelope. IndexedDB-Abbruch nach `put` ließ den alten Envelope bestehen. |
| Reload-Bootstrap | `openPersistentDataset()`, `readBootstrapState()` | Re-Entsperren nutzt unverändert Passwortprüfung, Commit-/Snapshot-Authentisierung und SQLCipher-Verifikation; kein Testschlüssel oder Legacy-Fallback. |
| Fehlerbehandlung / unbekannter Ausgang | `persistentSession.changePassword()` | Nach `STORAGE_COMMIT_UNKNOWN` wird persistent gelesen. Neuer Envelope = bestätigter Erfolg, alter Envelope = keine automatische Wiederholung; unauflösbare oder widersprüchliche Zustände schließen die Session. |
| Ressourcenbereinigung | `unlockKeyEnvelope()`, `changePassword()`, `discardSession()` | Kontrollierbare Envelope-, Snapshot-, Tag-, Challenge-, Ciphertext- und temporäre Key-Reference-Pfade werden bereinigt. Ein Close-Fehler wird nicht als erfolgreiches Locken ausgegeben; die Sperre wird nicht vor Close/Bereinigung freigegeben. |
| Lock / Datenverlust | `assertSessionCanLock()`, `persistentSession.lock()` | Offene SQLite-Transaktionen, abweichende Datenrevisionen und pending Commits werden abgewiesen; keine implizite Commit- oder Verwerfungsoperation. |
| Legacy- und Testpfade | `openPersistentDataset()`, `internal-test-hooks.mjs` | Kein Legacy-Unlock-Fallback. Test-Hooks sind interne Quellmodule und werden nicht über öffentliche PBI-Dateien exportiert. Sie können als Same-Origin-Testcode absichtlich Storage verändern und sind kein Produktionsschutz. |

Es wurden keine konkreten ungeklärten Sicherheitsmängel in den geprüften
Passwortwechselpfaden festgestellt. Der Sicherheitsrahmen bleibt begrenzt:
Web Locks sind kooperativ, beliebiger bösartiger Code derselben Origin kann
die internen Storage-Module umgehen, und ein vollständiger lokaler Rollback
ist ohne unabhängigen Frischeanker nicht erkennbar. Alte Kopien eines
Key-Envelopes können weiterhin mit dem zugehörigen alten Passwort denselben
unveränderten DEK öffnen.

## Verhaltensgrenzen

- Passwortwechsel ist kein DEK-Wechsel und widerruft keine bereits kopierten
  Envelope- oder Datenbankstände.
- Die feste Envelope-/Package-Revision bleibt 1; eine neue
  Datenbank-/Commit-Revision wird nicht erzeugt.
- `session.lock()` lehnt nicht bestätigte Änderungen ab; `release()` bleibt
  der bestehende explizite Teardown-Pfad und committet nicht.
- SpiderBasic-Kernnachweise (kompilierter 64-MiB-Bridge-Test,
  SQLite-End-to-End, Mehrtab-Prüfung und PBKDF2 im kompilierten Kontext)
  bleiben zurückgestellt. Es wurden keine öffentlichen PBI-Dateien geändert.
- Siehe [Phase046_TestReport.md](Phase046_TestReport.md) für
  Regressionsergebnisse und Hash-Nachweise.
