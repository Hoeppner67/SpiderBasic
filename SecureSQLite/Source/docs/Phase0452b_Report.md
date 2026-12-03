# Phase 0.4.5.2b – IndexedDB storage validation report

## A. Ergebnis

Mit ausschließlich synthetischen Testdaten wurden Init-/Commit-Fehleratomarität,
Commit-Auflösung, Zwei-Tab-CAS, binäre Puffer-Eigentümerschaft, simuliertes
Quota, 24 Commit-Zyklen, Retention, Lifecycle und die Größenmatrix bis 64 MiB
praktisch in integriertem VS-Code-Chromium geprüft. Die vollständige Node-Suite
lief nach dem letzten Engine-Fix mit 87/87 Tests erfolgreich.

Dies ist keine Edge-Validierung und keine Produktionsfreigabe. Der vollständige
Browser-App-Lauf in dieser Fortsetzung lieferte keinen fertigen Report. Ein
Ownership-Test in der App benutzt zudem nicht die View, deren Bytes er
behauptet zu testen. Das wurde als Befund festgehalten; separate direkte
Browser-Ownership-Prüfungen lieferten die genannten Ergebnisse.

## B. Abnahmematrix

Siehe `Phase0452b_AcceptanceMatrix.md` (48 Einzelkriterien). Ergebnis:
browserbasierte Einzelprüfungen weitgehend PASS; echte Quota, Browserneustart
und Prozessabbruch BLOCKED; Performance-Min/Median/Max DEFERRED.

## C. Befunde und Fixes

1. **Späte Byte-Kopie** – `initializeDataset` und `commitSnapshot` kopieren die
   Eingabebytes vor dem ersten `await`. Reproduktion: Eingabe unmittelbar bzw.
   während des asynchronen Commit ändern. Direkte Browser-Regression bestätigt
   unveränderte gespeicherte Bytes.
2. **Op-ID-Wiederverwendung** – Init verifiziert nun die Commit-Auflösung und
   exakten gespeicherten Bytes; gleiche Bytes sind idempotent, andere Bytes
   führen zu `STORAGE_CONFLICT`.
3. **Dataset-Identität** – Commit validiert `databaseIdentity` vor dem
   asynchronen Ablauf.
4. **Verspätetes `onsuccess` nach `onblocked`** – spät geöffnete Verbindung
   wird geschlossen; Lifecycle-/Upgrade-Prüfung bestanden.
5. **Retentionfehler** – kein stilles Ignorieren; ein bestätigter Commit trägt
   einen expliziten `retentionWarning`, wenn nur die Nachbereinigung fehlschlägt.
6. **Commit-Auflösung bei Head-Regression** – ein Commit-Datensatz über einem
   zurückliegenden Head ist `Commit_Unknown`; erneuter Browserlauf mit frisch
   geladenem Modul bestätigte den Fix.
7. **Browser-Testfixture** – der App-View-Fall übergibt die falsche Eingabe.
   Änderung wurde in diesem Lauf verweigert und nicht erneut versucht; die
   App-Prüfung bleibt offen, direkte Ownership-Prüfung separat dokumentiert.
8. **Edge/Crash** – keine verifizierte Edge-Ausführung. Prozesszuordnung und
   Cleanup waren nicht sicher bestätigbar; keine Crash-Sicherheitsbehauptung.

Details einschließlich Ursache, Auswirkung und Regression sind in
`Phase0452b_CodeReview.md` aufgeführt.

## D. Testnachweise

- Node: `npm test` – **87/87 PASS**, einschließlich Snapshot/Restore,
  C-Fault-Injection und Backup-Fault-Injection.
- Chromium: fault injection 4 Init-Punkte + 8 Commit-Punkte; nach Abbruch
  persistenter Zustand via neuer Engine/Verbindung geprüft.
- Chromium: simuliertes Quota, Resolution-Fälle, zwei echte Tabs, Byte-Ownership,
  24 Commit-Zyklen, Retention, Lifecycle und 64-KiB-bis-64-MiB-Matrix.
- Edge: nicht bestanden/abgeschlossen; siehe `SQLite_IndexedDBRestartAndCrashEvidence.md`.
- Maschinenlesbare Evidenzzusammenfassung:
  `tests/phase0452b-evidence-summary.json`. Sie ist eine kuratierte
  Zusammenfassung der aufgezeichneten Ergebnisse, kein Edge-Runner-Output.

## E. SQLCipher-Kandidat

Unverändert und Hash-bestätigt:

- JS: `57522152F9C1A0094346599F4301A4A16197B82551068F59A3949FC658B5013F`
- Embedded WASM: `29F23A15901BE98F9A42731EA42D9D903A89DA9FFE8858C5A27F4311E9801A44`

Keine WASM-Neuerstellung, Dependency-Änderung oder Änderung öffentlicher
SpiderBasic-Module.

## F. Freigabeempfehlung

**Freigabe Phase 0.4.5.3: NEIN.** Die Engine-Fixes und Kernfälle sind
vielversprechend, aber Edge-E2E, vollständiger Browserneustart mit
unverändertem Profil, Prozessabbruch, echte Quota sowie vollständige
Performance-Rohwerte fehlen. Prozess-/Neustarttests sind für Phase 0.4.5.6
zu übernehmen. Keine Produktionsfreigabe.
