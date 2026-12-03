# Phase 0.4.5.3 – Abnahmematrix

Die Statuswerte beziehen sich ausschließlich auf tatsächlich ausgeführte
synthetische Prüfungen beziehungsweise klar markierte offene Arbeiten.
Die Prüfungen fanden in integriertem VS-Code-Chromium 150 statt, nicht Edge.

| Kriterium | Status | Nachweis oder Grenze |
|---|---|---|
| Vorprüfung: normaler IndexedDB-Commit | PASS | Commit bestätigt; Head 2 nach neuer Verbindung |
| Vorprüfung: Replay mit geänderter erwarteter Datenrevision | PASS | `STORAGE_CONFLICT`; persistenter Head unverändert |
| Vorprüfung: Abbruch nach Snapshot-Put | PASS | `STORAGE_TRANSACTION_ABORTED`; Head 2, kein Snapshot/Commit 3 nach neuer Verbindung |
| Konsistenter Head-/Snapshot-Lesevorgang | PASS | Eine readonly-Transaktion; Readback, fehlender Head/Snapshot und gleichzeitiger Commit im Browser geprüft |
| Adapter-Generation nach fehlgeschlagenem persistenten Commit | FAIL | Snapshot 2 abgebrochen, nachfolgender Snapshot hat Generation 3; CAS erwartet 2 |
| Bestehender NormalRestore im gleichen Session-Kontext | PASS | Synthetisches Unicode/BLOB/FK; `integrity_check` ok, `foreign_key_check` leer |
| Manipulierter Snapshot im bestehenden NormalRestore | PASS | `ERR_SNAPSHOT_AUTH`; kein `FS.writeFile` vor Ablehnung |
| Integrationskomponente und initiale authentifizierte Persistenz | BLOCKED | Komponente nicht implementiert |
| Persistenter authentifizierter Roundtrip | BLOCKED | Keine integrierte Implementierung |
| Folge-Commits und Retention über die Integrationskomponente | BLOCKED | Generationen und Commit-Bestätigung noch nicht koordiniert |
| Manipulation im persistenten Integrationspfad | NOT EXECUTED | Kein Integrationspfad vorhanden |
| Falscher Schlüssel im persistenten Integrationspfad | NOT EXECUTED | Kein Integrationspfad vorhanden |
| Manipulierte externe Metadaten | NOT EXECUTED | Kein Integrationspfad vorhanden |
| Fehlgeschlagener Commit über die Integrationskomponente | NOT EXECUTED | Kein Integrationspfad vorhanden |
| CAS-Konflikt über die Integrationskomponente | NOT EXECUTED | Kein Integrationspfad vorhanden |
| Unklarer Commit über die Integrationskomponente | NOT EXECUTED | Kein Integrationspfad vorhanden |
| Reload-Wiederherstellung mit NormalRestore | BLOCKED | Vergleichszustand und geschlossene Quellsitzung gehen beim Reload verloren |
| Ressourcen/Vertraulichkeit des Integrationspfads | NOT EXECUTED | Kein Integrationspfad vorhanden |
| Node-Gesamtsuite nach Engine-Leseergänzung | PASS | 87/87; kein Ersatz für die fehlenden Integrationstests |
| Node-Gesamtsuite nach vollständiger Integration | NOT EXECUTED | Keine vollständige Integration implementiert |
| SQLCipher-JS-Hash | PASS | Sollwert bestätigt |
| Extrahiertes WASM: Hash und Größe | PASS | Sollwert und 3.216.436 Bytes bestätigt |
| Vollständiger Edge-Lauf, Browserneustart, Prozessabbruch, reales Quota | DEFERRED | Spätere Prüfphase, insbesondere 0.4.5.6 |
| Große Matrix/Restore, Performance, Mobile, historische Suiten | DEFERRED | Auftragsgemäß nicht erneut ausgeführt |
| Ursprüngliches Browser-Ownership-Fixture | BLOCKED | Für 0.4.5.6 übernommen; vorhandene Berechtigungsbeschränkung nicht umgangen |

**Freigabe Phase 0.4.5.4: NEIN.** Keine Produktionsfreigabe.
