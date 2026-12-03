# Phase 0: Abnahmematrix

Stand: 30.11.2026. **Bestanden** bedeutet nur den konkret beschriebenen Umfang; **offen** bedeutet nicht implementiert oder nicht ausreichend geprüft. Phase 1 wurde anschließend ausdrücklich beauftragt; ergänzende Ergebnisse stehen im [Phase-1-Testbericht](Phase01_TestReport.md).

| ID | Kriterium | Ergebnis | Evidenz / noch nötig |
|---|---|---|---|
| P0-01 | Vorbestand einschließlich Risiken analysiert | Bestanden, statisch | [Untersuchungsbericht](Phase00_InvestigationReport.md), Abschnitt 2; keine vollständige Sicherheitsprüfung. |
| P0-02 | Tatsächliche SpiderBasic-Version festgestellt | Bestanden | Compiler und IDE: 4.00 Windows x86. |
| P0-03 | PureBasic-Compiler ermittelt und praktisch geprüft | Bestanden, begrenzt | PureBasic 6.41 Windows x64; Probe kompiliert und als Konsolenprogramm ausgeführt. |
| P0-04 | Offizielle Quellen auf Abrufbarkeit und Inhalt geprüft | Bestanden, begrenzt | URLs und Dokumentations-/Versionsgrenzen im Bericht. |
| P0-05 | Minimale Web-App tatsächlich exportiert | Bestanden | Brücken- und SQLite-Export mit lokalen Bibliotheken; Ausgaben außerhalb des Projektbaums. |
| P0-06 | Statische und dynamische Ressourcen untersucht | Teilweise | HTML und Browser-Netzwerkliste untersucht; vollständige Ressourcen aller Feature-/Sprachpfade offen. |
| P0-07 | Modul/externes JS, Zahl, Unicode, asynchron | Bestanden, begrenzt | Browserprobe: `42`, `Grüße ✓`, Ereignisse `17,18`; normal und `--optimizejs`. Callback und breitere Browser offen. |
| P0-08 | SQLite/WASM-Bedarf untersucht | Teilweise | Online-SQLite-Abfrage `42`; dynamisches `sql.min.js`; kein separates WASM in der untersuchten Installation. Offline und andere Versionen offen. |
| P0-09 | IDE-Postprocessing dokumentarisch untersucht | Bestanden, begrenzt | Create-App und External-Tools laut offiziellen Seiten; lokale Funktion daraus nicht garantiert. |
| P0-10 | IDE-Postprocessing praktisch geprüft | Offen | Menüautomatisierung scheiterte; Erfolg, Fehlversuch, Argumente, Arbeitsverzeichnis, Exit-Code und Timing prüfen. |
| P0-11 | PureBasic für JSON, Dateien, Hash, Bilder bewertet | Teilweise | JSON-Typen und Fehler, Unicodepfad/UTF-8, SHA-256, PNG 192 × 192 und Exit-Codes praktisch geprüft; Windows-Reparse-Points und fehlende Schreibrechte offen. |
| P0-12 | Architektur und öffentliche Schnittstellen festgelegt | Entwurf | [Architecture.md](Architecture.md); Zustände und Risikoentscheidungen sind noch nicht implementiert oder abgenommen. |
| P0-13 | Bericht, Matrix und Projektstatus vorhanden | Bestanden | Bericht, diese Matrix, [Projektstatus](../PROJECT_STATUS.md). |
| P0-14 | Offline-Start, kontrolliertes Update, Mehrfenster | Teilweise | Phase-1-Browserprobe offline erfolgreich; kontrolliertes Update und Mehrfenster-End-to-End-Test fehlen. |
| P0-15 | Phasengrenze eingehalten | Bestanden | Nur Probeprogramme und Dokumentation; keine produktive Bibliothek oder Builder gebaut. |

## Übergang zu Phase 1

Phase 1 wurde durch den Nutzer ausdrücklich freigegeben und trotz der verbleibenden Risiken begonnen. P0-10, die vollständige Offline-Ressourcenermittlung einschließlich SQLite/WASM sowie Pfad-/Transaktionsfragen bleiben offen. Vollständige PWA-, GUI-, Sicherheits-, Installations-, Update- und Browserabnahmen stehen getrennt aus.
