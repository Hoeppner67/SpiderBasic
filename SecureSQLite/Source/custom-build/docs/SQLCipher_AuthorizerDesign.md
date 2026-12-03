# Authorizer, Statementkontrolle und Browsergrenzen

Konzeptstand 25.11.2026; nicht implementiert oder praktisch nachgewiesen.

## Authorizer-Alternativen

| Variante | Eigenschaften | Bewertung |
|---|---|---|
| JS-Callback über `addFunction` | flexible JS-Policy; benötigt Function-Table-Eintrag, Callback-/Kontextlebensdauer, UTF-8-Dekodierung und Fehler-/Reentranzkonzept | größere Angriffs- und Fehleroberfläche |
| Feste C-Policy | prüft Aktionen ohne JS-Callback; kleine Schnittstelle, feste Regeln | bevorzugter Anfang |
| C-Policy mit kontrollierter JS-Konfiguration | Flexibilität über begrenzte, validierte Flags | erst nach Bedarfs- und Sicherheitsprüfung; kein offener Ersatz-/Disable-Aufruf |

Pro Verbindung beim Öffnen eine C-Policy installieren; Registrierungsfehler
beenden das Öffnen. Policy und Callback-Kontext bleiben während
`prepare`, `step` und möglichem automatischem Reprepare aktiv. SQLite hat
nur einen Authorizer pro Verbindung; eine weitere Registrierung ersetzt
die erste. Keine ungeprüfte öffentliche Funktion zum Deaktivieren oder
Ersetzen. Callback darf die betreffende Verbindung nicht verändern und
insbesondere kein SQL auf ihr ausführen. `NULL`-Argumente, leere Namen,
Trigger-/View-Kontext und ASCII-groß-/kleinschreibungsunabhängige
Funktions-/PRAGMA-Namen berücksichtigen.

## Sicherheitsmodell

Gewöhnliches SQL bekommt eine explizite Allowlist für benötigte Aktionen;
sicherheitsrelevante und unbekannte Aktionen werden mit `SQLITE_DENY`
abgelehnt, nicht durch Textfilter. Mindestprüfung:

| Aktion | Konzeptionelle Regel für gewöhnliches SQL |
|---|---|
| `ATTACH`, `DETACH` | verweigern; auch leere Schlüssel und URI-Varianten testen |
| `PRAGMA key`, `rekey`, `journal_mode`, `writable_schema`, SQLCipher-Konfiguration | verweigern; nur dokumentierte ungefährliche PRAGMAs gezielt erlauben |
| `sqlcipher_export()` und gefährliche/ unbekannte Funktionen | verweigern; Schreibweisen, Schemaqualifikation und indirekte Nutzung prüfen |
| `VACUUM INTO` | verweigern; intern ausgelöste Aktionen tatsächlich beobachten, nicht nur auf erwarteten Aktionscode vertrauen |
| `load_extension` | bereits Build-seitig weglassen; Policy soll nicht darauf allein vertrauen |
| Trigger und Views | Kontext und ausgelöste Aktionen prüfen; vorbereitete Statements und Reprepare mit Policy testen |
| DDL/`ALTER TABLE` | abhängig von erforderlichem API-Verhalten explizit festlegen; bei spaltenbezogener Geheimhaltung `ALTER TABLE` verweigern |

Vertrauenswürdige Initialisierung darf notwendige Schlüssel-/Journal-
Einstellungen nur über eng begrenzte interne C-Operationen vor der Freigabe
für Anwendungs-SQL oder über eine explizit entworfene privilegierte
Ausführung durchführen. Kein frei wählbares privilegiertes SQL, keine
über JS erreichbare Policy-Abschaltung und keine unbeabsichtigte
Privilegienweitergabe bei Fehlern/Reentranz. Wie notwendige interne SQLite-
Aktionen dabei zugelassen werden, ist vor Implementierung empirisch zu
ermitteln. Ein Änderungswunsch an der Policy erfordert Regressionen und
separate Entscheidung über Auswirkungen auf die 35 Funktionen.

Authorizer prüft beim Kompilieren, nicht jede Operation zur Laufzeit.
SQLite beschreibt Grenzen bei generierten Spalten; eine
[Meldung zu 3.54.1](https://sqlite.org/bugs/forumpost/e4d515be3bca3664301290702537de784c61bb523a2e20cc7a602d475e9a128b)
zeigt indirekten Spaltenzugriff nach erlaubtem `ALTER TABLE`; SQLite
betrachtet dies als beabsichtigte Grenze. Keine spaltenbezogene
Vertraulichkeit durch Authorizer allein versprechen. Darüber hinaus
[Ressourcenlimits](https://www.sqlite.org/c3ref/limit.html),
maximale Datenbankgröße, vertrauenswürdiges Schema und Dateigrenzen prüfen.
Beliebiges bösartiges JS derselben Origin kann Speicher und Schnittstellen
manipulieren; dagegen bietet dieses Konzept keinen Schutz.

## Statements und Snapshots

`sqlite3_stmt_busy()` erfasst nur Statements, die bereits gestept wurden
und weder `SQLITE_DONE` erreichten noch zurückgesetzt wurden. Ein
vorbereitetes, noch nicht gestartetes oder zurückgesetztes Statement ist
damit nicht ausgeschlossen. Ein konservativer Snapshot-Gate verlangt
`sqlite3_next_stmt(db, NULL) == NULL` für **jede kontrollierte Verbindung**;
selbst vorbereitete, momentan nicht busy Statements blockieren.

Alle Adapter-Statementpfade finalisieren in `finally` und werten den
Returncode aus; Fehler dürfen nicht in Erfolg verwandelt werden. Ein
materialisiertes JS-Ergebnis kann nach erfolgreichem Finalize weiterleben,
ein SQLite-Statement nicht. Vor Snapshot: exklusives synchrones
Operations-/Reentranz-Gate, zugelassener `DELETE`-Modus, Autocommit,
`sqlite3_txn_state(db, NULL) == SQLITE_TXN_NONE`, keine Statements,
Blobs, Backups oder unkontrollierten anderen Verbindungen zur Datei.
Der Iterator erfasst **keine** offenen Blob- oder Backup-Handles; diese
separat ausschließen/verwalten und beim `sqlite3_close`-Returncode prüfen.
Kein JS-Zähler oder `get_autocommit` allein genügt. `close_v2` kann ein
Zombie-Handle hinterlassen und beweist kein sofortiges Schließen.

`sqlite3_txn_state` prüft die jeweilige Verbindung, nicht konkurrierende
Verbindungen; vollständige Verbindungskontrolle ist daher Voraussetzung.
Die Bedingungen während des synchronen Kopiervorgangs aufrechterhalten,
nicht nur vorher prüfen. Die Umsetzung in der Engine, Cross-Worker-
Isolation, Fehler bei Finalize/Close, mögliche Seiteneffekte und
Dateikonsistenz müssen später praktisch getestet werden.

## Browser-Sicherheitsanforderungen

| Ebene | Geplante Forderung / offener Nachweis |
|---|---|
| Build | `SQLITE_OMIT_LOAD_EXTENSION`; `SQLITE_TEMP_STORE=2` als Ausgangspunkt, tatsächliche temp-Datei-/PRAGMA-Pfade dennoch prüfen; keine unbekannten Provider oder Netzmodule |
| Kryptographie | Emscripten-/OpenSSL-Entropiepfad im Zielbrowser bis `crypto.getRandomValues` prüfen; Fehlen/Fehler explizit scheitern lassen, nie auf schwache Zufallswerte ausweichen |
| Runtime/Adapter | nur lokale JS-/WASM-Ressourcen, keine versteckten Netzabfragen; MEMFS-Pfade und temporäre Dateien begrenzen und nach Fehlern aufräumen |
| Speicher | Begrenzung/Fehler bei `ALLOW_MEMORY_GROWTH`, 2-GiB-Buildmaximum und zusätzliche JS-Dateikopien berücksichtigen; stale Views nach Wachstum vermeiden, OOM explizit testen |
| Browser | Edge und tatsächlich unterstützte Umgebungen prüfen, Web Crypto und sicherer Kontext beachten, CSP mit tatsächlichem WASM-Setup testen; `wasm-unsafe-eval` nur soweit notwendig, kein pauschales `unsafe-eval` |
| IDE | vorhandene F5-Ressourcenkopien und MIME-Verhalten kontrollieren; keine Laufzeit-CDNs |

Keine dieser Maßnahmen ist bereits für einen neuen Build nachgewiesen.
[SQLite Authorizer](https://www.sqlite.org/c3ref/set_authorizer.html),
[Statement-Iterator](https://www.sqlite.org/c3ref/next_stmt.html),
[Statementzustand](https://www.sqlite.org/c3ref/stmt_busy.html).
