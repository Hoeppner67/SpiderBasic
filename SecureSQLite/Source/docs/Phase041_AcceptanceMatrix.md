# Phase 0.4.1 – Abnahmematrix

Der korrigierte Browser-Test wurde am 25.11.2026 manuell in Edge ausgeführt.
Alle 16 gemeldeten Prüfungen bestanden. Ein zusätzlicher Edge-Test nach
vollständigem Seitenneuladen bestätigt die Wiederherstellung per Dateiimport.
Nach späterer Erweiterung bestanden zusätzlich 18/18 Kernprüfungen in
Headless Edge; die manuellen Dateiaktionen waren darin nicht enthalten.

| Nr. | Abnahmepunkt | Status | Nachweis / offener Punkt |
|---:|---|---|---|
| 1 | Bibliothek und Abhängigkeiten identifiziert | bestanden | npm 1.4.0; Runtime SQLCipher 4.9.0, SQLite 3.49.2, OpenSSL 3.3.2 |
| 2 | Lizenzbedingungen geprüft | bestanden | MIT, SQLCipher Community BSD-style, SQLite Public Domain, OpenSSL Apache 2.0, Emscripten MIT/NCSA dokumentiert |
| 3 | Lokale Integration erfolgreich | bestanden | lokale Vendor-Dateien, Lockfile und Node-Smoke-Test |
| 4 | SQLCipher-Initialisierung in Edge erfolgreich | bestanden | Manueller Edge-Bericht: I-01 bestanden |
| 5 | SQLCipher-Version zur Laufzeit nachgewiesen | bestanden | Node und Edge: SQLite 3.49.2; SQLCipher 4.9.0 community |
| 6 | Synchrone SQL-Operationen nach Initialisierung | bestanden | Node.js und Edge |
| 7 | Echte Parameterbindung | bestanden | Prepared INSERT/SELECT und typisierte Resultate in Edge |
| 8 | Unicode-Verarbeitung | bestanden | Emoji-/Unicode-Daten in Edge wiederhergestellt |
| 9 | SQL-Transaktionen | bestanden | COMMIT und ROLLBACK in Edge |
| 10 | Verschlüsselter Export | bestanden | 16-KiB-Datei, kein SQLite-Kopf und kein Marker im Klartext |
| 11 | Verschlüsselter Import | bestanden | Manuelle Dateiauswahl; Testdaten und Unicode wiederhergestellt |
| 12 | Wiederherstellung nach Neuladen | bestanden | Manueller Edge-Test nach vollständigem Reload: I-01 initialisiert; X-02 importiert Testdaten und Unicode erfolgreich |
| 13 | Richtiges Passwort | bestanden | Schema und gespeicherte Testdaten erfolgreich gelesen |
| 14 | Falsches Passwort abgelehnt | bestanden | Authentifizierter Zugriff abgelehnt |
| 15 | Zugriff ohne Passwort abgelehnt | bestanden | Authentifizierter Zugriff abgelehnt |
| 16 | Manipulierte Datenbank erkannt | bestanden | Manipulierte Seite beim Zugriff abgelehnt |
| 17 | Datenbankintegrität geprüft | bestanden | `integrity_check=ok`, keine FK- oder Cipher-Integritätsfehler |
| 18 | 256-Bit-Rohschlüssel nachgewiesen | bestanden | `crypto.getRandomValues()` mit 32 Byte; richtiger Schlüssel öffnet, anderer wird abgelehnt |
| 19 | Keine externen Laufzeitressourcen | bestanden | lokal vendorter ESM-Build; WASM eingebettet |
| 20 | Manuelle Browser-Testanwendung funktionsfähig | bestanden | 16/16 gemeldete Edge-Prüfungen bestanden |
| 21 | Sicherheitsrelevante Einschränkungen dokumentiert | bestanden | Security Assessment, CVE-2026-119591, MEMFS, Speicher und Rollback-Risiken dokumentiert |
| 22 | SpiderBasic-Integrationsmöglichkeiten bewertet | bestanden | Architektur-/Kompatibilitätsdokument |
| 23 | Reproduzierbarer Testablauf dokumentiert | bestanden | `README.md`, `npm ci`, `npm test`, `Start-BrowserTest.ps1` |
| 24 | Abschlussbericht vollständig | bestanden | Abschlussbericht mit bedingter Bewertung und ausdrücklich offenen Sicherheits- und Produktionsfragen |

Die Edge-Ergebnisse stammen aus den manuell übermittelten Testberichten
(Edge 158.0.0.0, SQLite 3.49.2, SQLCipher 4.9.0 community), einschließlich
des Reload-Tests vom 25.11.2026 17:02:42 UTC.
Der Abschluss der Evaluation ist keine Produktionsfreigabe; ein aktueller
reproduzierbarer Build und vollständiger Entropie-/Advisory- und
Provenienzaudit bleiben offen.
