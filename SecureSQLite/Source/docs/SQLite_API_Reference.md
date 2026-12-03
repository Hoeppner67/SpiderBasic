# SQLite-Modul: API-Referenz, Phase 0.4.3

Nur für künstliche Testdaten. Die vollständige native Befehlsliste steht in
der [Bestandsaufnahme](./SQLite_NativeInventory.md), die Einstufung in der
[Kompatibilitätsmatrix](./SQLite_API_Compatibility.md). A bedeutet funktional
kompatibel, B eine dokumentierte Abweichung, C eine Erweiterung und D nicht
unterstützt. Eine Einstufung ist keine Aussage über ungetestete Randfälle.

Die folgenden Beispiele setzen, außer bei der Initialisierung, ein
erfolgreich initialisiertes Modul und gegebenenfalls die Datenbankkennung 0
voraus. `DB` ist eine ganzzahlige Kennung, `Spalte` und `Index` beginnen bei
0. Aufrufe mit Status liefern 1 bei Erfolg und 0 bei Fehler. Ein Wert 0 oder
`""` kann auch ein gültiges Ergebnis sein; in diesem Fall unmittelbar danach
`SQLite::Error()` oder `SQLite::ErrorCode()` prüfen. Fehler und Rücksetzen
sind in [SQLite_ErrorCodes.md](./SQLite_ErrorCodes.md) beschrieben.

| Syntax | Funktion und Rückgabe | Beispiel | Stufe |
|---|---|---|---|
| `StartInitialize()` | Startet Initialisierung asynchron; Status | `SQLite::StartInitialize()` | C |
| `IsReady()` | 1, wenn initialisiert, sonst 0 | `SQLite::IsReady()` | C |
| `GetInitializeStatus()` | 0 nicht gestartet, 1 läuft, 2 bereit, 3 fehlgeschlagen | `SQLite::GetInitializeStatus()` | C |
| `Open(DB [, *Buffer])` | Verschlüsselte temporäre DB; Status oder bei `#PB_Any` Kennung; Puffer ungleich 0 abgelehnt | `SQLite::Open(0)` | B |
| `Close(DB)` | Schließt DB; `#PB_All` schließt alle; Status | `SQLite::Close(0)` | B |
| `IsOpen(DB)` | 1 bei offener Kennung, sonst 0 | `SQLite::IsOpen(0)` | B |
| `Update(DB, SQL$)` | Eine Anweisung ohne Ergebnisspalten; Status | `SQLite::Update(0, "CREATE TABLE t(n INTEGER)")` | B |
| `Query(DB, SQL$ [, Flags])` | Eine Anweisung mit Ergebnisspalten; Status; Flags 0 oder 1, Standard 0 | `SQLite::Query(0, "SELECT n FROM t")` | B |
| `AffectedRows(DB)` | Anzahl der beim letzten erfolgreichen `Update` geänderten Zeilen | `SQLite::AffectedRows(0)` | B |
| `FirstRow(DB)` | Positioniert auf die erste Zeile; 0 bei leerem Ergebnis | `SQLite::FirstRow(0)` | B |
| `NextRow(DB)` | Positioniert auf nächste Zeile; 0 am Ende | `SQLite::NextRow(0)` | B |
| `PreviousRow(DB)` | Positioniert auf vorherige Zeile; 0 vor Beginn | `SQLite::PreviousRow(0)` | C |
| `FinishQuery(DB)` | Gibt materialisiertes Ergebnis frei; Status | `SQLite::FinishQuery(0)` | B |
| `Columns(DB)` | Anzahl der Spalten der aktuellen Zeile | `SQLite::Columns(0)` | B |
| `ColumnName(DB, Spalte)` | Spaltenname oder Alias als Text | `SQLite::ColumnName(0, 0)` | B |
| `ColumnIndex(DB, Name$)` | Erster exakt passender Index, bei Fehler -1 | `SQLite::ColumnIndex(0, "name")` | B |
| `ColumnType(DB, Spalte)` | SQLite-Speicherklasse der aktuellen Zelle, nicht deklarierter SQL-Typ | `SQLite::ColumnType(0, 0)` | C |
| `CheckNull(DB, Spalte)` | 1 für NULL, sonst 0 | `SQLite::CheckNull(0, 0)` | B |
| `GetString(DB, Spalte)` | Textzelle als String | `SQLite::GetString(0, 0)` | B |
| `GetLong(DB, Spalte)` | Ganzzahliger Wert im 32-Bit-Bereich | `SQLite::GetLong(0, 0)` | B |
| `GetQuad(DB, Spalte)` | Ganzzahl nur im exakt darstellbaren JavaScript-Number-Bereich | `SQLite::GetQuad(0, 0)` | B |
| `GetFloat(DB, Spalte)` | Numerischer Wert auf Float32 gerundet | `SQLite::GetFloat(0, 0)` | B |
| `GetDouble(DB, Spalte)` | Darstellbarer numerischer Wert als Double | `SQLite::GetDouble(0, 0)` | B |
| `SetString(DB, Index, Wert$)` | Text für den nächsten SQL-Aufruf binden; Status | `SQLite::SetString(0, 0, "ä😀")` | B |
| `SetLong(DB, Index, Wert)` | 32-Bit-Ganzzahl binden; Status | `SQLite::SetLong(0, 0, -42)` | B |
| `SetQuad(DB, Index, Wert.q)` | Exakt darstellbare Ganzzahl binden; Status | `SQLite::SetQuad(0, 0, 42)` | B |
| `SetFloat(DB, Index, Wert.f)` | Endlichen, auf Float32 gerundeten Wert als SQLite REAL binden; Status | `SQLite::SetFloat(0, 0, 1.25)` | B |
| `SetDouble(DB, Index, Wert.d)` | Endlichen Double als SQLite REAL binden; Status | `SQLite::SetDouble(0, 0, 2.5)` | B |
| `SetNull(DB, Index)` | SQL-NULL binden; Status | `SQLite::SetNull(0, 0)` | B |
| `BeginTransaction(DB)` | Führt `BEGIN` aus; Status | `SQLite::BeginTransaction(0)` | C |
| `CommitTransaction(DB)` | Führt `COMMIT` aus; Status | `SQLite::CommitTransaction(0)` | C |
| `RollbackTransaction(DB)` | Führt `ROLLBACK` aus; Status | `SQLite::RollbackTransaction(0)` | C |
| `IsTransactionActive(DB)` | 1 bei deaktiviertem SQLite-Autocommit, sonst 0 | `SQLite::IsTransactionActive(0)` | C |
| `Error()` | Letzter Fehlertext, ohne ihn zurückzusetzen | `SQLite::Error()` | B |
| `ErrorCode()` | Numerische Kategorie des letzten Fehlers, ohne Rücksetzen | `SQLite::ErrorCode()` | C |

`StartInitialize()` darf je Seitenladung nur einmal gestartet werden; ein
fehlgeschlagener Versuch ist nicht erneut startbar. Die SQL-Operationen sind
nach Abschluss synchron. `Query` ersetzt eine vorherige Abfrage auf derselben
Kennung auch bei Fehlschlag. Beide Cursorflags materialisieren das vollständige
Ergebnis; `FirstRow` ist auch beim statischen Flag möglich. Spalten- und
Wertfunktionen benötigen eine aktuelle Zeile. `ColumnIndex` vergleicht exakt
und liefert bei doppelten Namen den ersten.

Parameterindizes 0–999 müssen für jeden Aufruf vollständig gesetzt sein;
fehlende, überzählige und negative Indizes werden abgelehnt. Nach jedem
`Update`/`Query`-Versuch auf einer geöffneten Datenbank werden die Parameter
gelöscht, auch nach Fehlern. Nummerierte Platzhalter mit Lücken erfordern
deshalb auch Bindungen der Lücken. Eine zweite SQL-Anweisung wird vor dem
Ausführen der ersten abgelehnt; auch Text nach der Anweisung wird nicht
akzeptiert.

`Query` ist **keine Read-only- oder Sicherheitsgrenze**: Anweisungen mit
Ergebnisspalten wie `INSERT ... RETURNING` und PRAGMAs können ändern.
SQLCipher-spezifische PRAGMAs, Schlüsseländerungen und Dateizugriffe sind
nicht durch einen vollständigen Autorisierungsmechanismus eingeschränkt.
Nur vertrauenswürdiges SQL und künstliche Daten verwenden. `ID`, `GetBlob`,
`SetBlob`, `Export` und `ExportMemory` sind nicht implementiert.
