XIncludeFile "../../../spiderbasic/SQLite.pbi"

Enumeration
  #Report
  #Run
  #Copy
EndEnumeration

Global Report.s, Passed.i, Failed.i, Started.i, LoadStarted.i

Procedure Check(Description.s, Ok.i, Expected.s, Actual.s)
  Protected Status.s, ErrorText.s = SQLite::Error()
  If Ok : Status = "BESTANDEN" : Passed + 1
  Else : Status = "FEHLGESCHLAGEN" : Failed + 1
  EndIf
  Report + Description + #CRLF$ + "Soll: " + Expected + #CRLF$ + "Ist: " + Actual + #CRLF$ + "Status: " + Status + #CRLF$
  If Not Ok And ErrorText <> "" : Report + "Fehler: " + ErrorText + #CRLF$ : EndIf
  Report + #CRLF$
  SetGadgetText(#Report, Report)
EndProcedure

Procedure CheckInt(Description.s, Expected.i, Actual.i)
  Check(Description, Bool(Expected = Actual), Str(Expected), Str(Actual))
EndProcedure

Procedure CheckError(Description.s, Result.i)
  Protected ErrorText.s = SQLite::Error()
  Check(Description, Bool(Result = 0 And ErrorText <> ""), "0 und Fehlermeldung", Str(Result) + "; " + ErrorText)
EndProcedure

Procedure CompatibilityTests()
  Protected Auto.i, Value.i, Text.s
  Value = SQLite::Open(0)
  CheckInt("C-01 | Feste Kennung öffnen", 1, Value)
  If Not Value : ProcedureReturn : EndIf
  Auto = SQLite::Open(#PB_Any)
  Check("C-02 | Automatische Kennung", Bool(Auto > 0), "positive Kennung", Str(Auto))
  If Auto <= 0 : SQLite::Close(0) : ProcedureReturn : EndIf
  CheckInt("C-03 | Zwei Datenbanken offen", 1, Bool(SQLite::IsOpen(0) And SQLite::IsOpen(Auto)))
  CheckInt("C-04 | Tabelle erstellen", 1, SQLite::Update(0, "CREATE TABLE t(n INTEGER)"))
  CheckInt("C-05 | Einfügen", 1, SQLite::Update(0, "INSERT INTO t VALUES (1), (2)"))
  CheckInt("C-06 | Betroffene Zeilen", 2, SQLite::AffectedRows(0))
  Value = SQLite::Query(0, "SELECT n AS Name, n AS Name FROM t ORDER BY n", #PB_Database_DynamicCursor)
  CheckInt("C-07 | Dynamische Abfrage", 1, Value)
  If Value
    CheckInt("C-08 | Erster Datensatz", 1, SQLite::FirstRow(0))
    CheckInt("C-09 | Spaltenzahl", 2, SQLite::Columns(0))
    Text = SQLite::ColumnName(0, 0)
    Check("C-10 | Spaltenalias", Bool(Text = "Name"), "Name", Text)
    CheckInt("C-11 | Doppelter Spaltenname", 0, SQLite::ColumnIndex(0, "Name"))
    CheckInt("C-12 | Groß-/Kleinschreibung", -1, SQLite::ColumnIndex(0, "name"))
    CheckInt("C-13 | Nächster Datensatz", 1, SQLite::NextRow(0))
    CheckInt("C-14 | Zweiter Wert", 2, SQLite::GetLong(0, 0))
    CheckInt("C-15 | Vorheriger Datensatz", 1, SQLite::PreviousRow(0))
    CheckInt("C-16 | Erster Wert", 1, SQLite::GetLong(0, 0))
    CheckInt("C-17 | Abfrage beenden", 1, SQLite::FinishQuery(0))
  EndIf
  CheckInt("C-18 | Zweite Datenbank unabhängig", 1, SQLite::Query(Auto, "SELECT 9"))
  CheckInt("C-19 | Zweite Zeile lesen", 1, SQLite::NextRow(Auto))
  CheckInt("C-20 | Zweiter Wert", 9, SQLite::GetLong(Auto, 0))
  CheckInt("C-21 | Schließen mit aktiver Abfrage", 1, SQLite::Close(Auto))
  CheckInt("C-22 | Geschlossene Kennung", 0, SQLite::IsOpen(Auto))
  CheckInt("C-23 | Kennung wiederverwenden", 1, SQLite::Open(Auto))
  CheckInt("C-24 | Alle Datenbanken schließen", 1, SQLite::Close(#PB_All))
  CheckInt("C-25 | Beide geschlossen", 0, Bool(SQLite::IsOpen(0) Or SQLite::IsOpen(Auto)))
EndProcedure

Procedure DataTypeTests()
  Protected Text.s, Value.i, Number.d, Large.q
  Value = SQLite::Open(0)
  CheckInt("D-01 | Öffnen", 1, Value)
  If Not Value : ProcedureReturn : EndIf
  CheckInt("D-02 | NULL binden", 1, SQLite::SetNull(0, 0))
  CheckInt("D-03 | Double binden", 1, SQLite::SetDouble(0, 1, 42.0))
  CheckInt("D-04 | Float binden", 1, SQLite::SetFloat(0, 2, -1.25))
  CheckInt("D-05 | Quad binden", 1, SQLite::SetQuad(0, 3, 9007199254740991))
  CheckInt("D-06 | Unicode binden", 1, SQLite::SetString(0, 4, "äöü 😀"))
  Value = SQLite::Query(0, "SELECT ?, ?, ?, ?, ?, '', x'0001', 9223372036854775807")
  CheckInt("D-07 | Typisierte Abfrage", 1, Value)
  If Value
    CheckInt("D-08 | Zeile", 1, SQLite::NextRow(0))
    CheckInt("D-09 | NULL erkennen", 1, SQLite::CheckNull(0, 0))
    CheckInt("D-10 | NULL-Speicherklasse", SQLite::#Type_Null, SQLite::ColumnType(0, 0))
    CheckInt("D-11 | REAL-Speicherklasse", SQLite::#TypeFloat, SQLite::ColumnType(0, 1))
    Number = SQLite::GetDouble(0, 1)
    Check("D-12 | Double-Wert", Bool(Number = 42.0), "42.0", StrD(Number))
    Number = SQLite::GetFloat(0, 2)
    Check("D-13 | Float-Wert", Bool(Number = -1.25), "-1.25", StrD(Number))
    Large = SQLite::GetQuad(0, 3)
    Check("D-14 | Exakter Quad", Bool(Large = 9007199254740991), "9007199254740991", Str(Large))
    Text = SQLite::GetString(0, 4)
    Check("D-15 | Unicode", Bool(Text = "äöü 😀"), "äöü 😀", Text)
    Text = SQLite::GetString(0, 5)
    Check("D-16 | Leerer Text", Bool(Text = "" And SQLite::Error() = ""), "leerer Text ohne Fehler", Text)
    CheckInt("D-17 | BLOB-Speicherklasse", SQLite::#Type_Blob, SQLite::ColumnType(0, 6))
    Large = SQLite::GetQuad(0, 7)
    Check("D-18 | Nicht darstellbarer Quad", Bool(Large = 0 And SQLite::Error() <> ""), "0 und Fehler", SQLite::Error())
    CheckInt("D-19 | Abfrage beenden", 1, SQLite::FinishQuery(0))
  EndIf
  CheckError("D-20 | Nicht darstellbaren Quad ablehnen", SQLite::SetQuad(0, 0, 9007199254740992))
  CheckInt("D-21 | Schließen", 1, SQLite::Close(0))
EndProcedure

Procedure TransactionTests()
  Protected Value.i
  Value = SQLite::Open(0)
  CheckInt("T-01 | Öffnen", 1, Value)
  If Not Value : ProcedureReturn : EndIf
  CheckInt("T-02 | Tabelle erstellen", 1, SQLite::Update(0, "CREATE TABLE t(n INTEGER)"))
  CheckInt("T-03 | BEGIN", 1, SQLite::BeginTransaction(0))
  CheckInt("T-04 | Transaktion aktiv", 1, SQLite::IsTransactionActive(0))
  CheckInt("T-05 | Einfügen", 1, SQLite::Update(0, "INSERT INTO t VALUES (42)"))
  CheckInt("T-06 | COMMIT", 1, SQLite::CommitTransaction(0))
  CheckInt("T-07 | Transaktion beendet", 0, SQLite::IsTransactionActive(0))
  CheckInt("T-08 | SAVEPOINT", 1, SQLite::Update(0, "SAVEPOINT s"))
  CheckInt("T-09 | UPDATE", 1, SQLite::Update(0, "UPDATE t SET n = 7"))
  CheckInt("T-10 | ROLLBACK TO", 1, SQLite::Update(0, "ROLLBACK TO s"))
  CheckInt("T-11 | SAVEPOINT bleibt aktiv", 1, SQLite::IsTransactionActive(0))
  CheckInt("T-12 | RELEASE", 1, SQLite::Update(0, "RELEASE s"))
  CheckInt("T-13 | Transaktion beendet", 0, SQLite::IsTransactionActive(0))
  CheckInt("T-14 | SELECT", 1, SQLite::Query(0, "SELECT n FROM t"))
  CheckInt("T-15 | Zeile", 1, SQLite::NextRow(0))
  CheckInt("T-16 | Ursprungswert", 42, SQLite::GetLong(0, 0))
  CheckInt("T-17 | Abfrage beenden", 1, SQLite::FinishQuery(0))
  CheckInt("T-18 | BEGIN", 1, SQLite::BeginTransaction(0))
  CheckError("T-19 | Fehler in Transaktion", SQLite::Update(0, "INSERT INTO missing VALUES (1)"))
  CheckInt("T-20 | Transaktion bleibt aktiv", 1, SQLite::IsTransactionActive(0))
  CheckInt("T-21 | ROLLBACK", 1, SQLite::RollbackTransaction(0))
  CheckInt("T-22 | Transaktion beendet", 0, SQLite::IsTransactionActive(0))
  CheckInt("T-23 | Schließen", 1, SQLite::Close(0))
EndProcedure

Procedure ErrorTests()
  Protected Value.i, ErrorText.s
  CheckError("E-01 | Ungültige Kennung", SQLite::Open(-2))
  CheckInt("E-17 | Fehlercode Kennung", SQLite::#ErrorInvalidDatabase, SQLite::ErrorCode())
  CheckError("E-02 | Speicherpuffer", SQLite::Open(0, 1))
  Value = SQLite::Open(0)
  CheckInt("E-03 | Öffnen", 1, Value)
  If Not Value : ProcedureReturn : EndIf
  CheckError("E-04 | Doppelte Kennung", SQLite::Open(0))
  CheckError("E-05 | Negativer Parameterindex", SQLite::SetLong(0, -1, 1))
  CheckInt("E-18 | Fehlercode Parameter", SQLite::#ErrorParameter, SQLite::ErrorCode())
  CheckError("E-06 | Fehlender Parameter", SQLite::Update(0, "SELECT ?"))
  CheckInt("E-19 | Fehlercode fehlender Parameter", SQLite::#ErrorMissingParameter, SQLite::ErrorCode())
  CheckError("E-07 | Ungültiges SQL", SQLite::Update(0, "INVALID SQL"))
  CheckError("E-08 | Keine aktive Abfrage", SQLite::NextRow(0))
  CheckInt("E-20 | Fehlercode Abfrage", SQLite::#ErrorNoQuery, SQLite::ErrorCode())
  CheckInt("E-09 | SELECT", 1, SQLite::Query(0, "SELECT 1"))
  CheckError("E-10 | Vor erster Zeile", SQLite::GetLong(0, 0))
  CheckInt("E-21 | Fehlercode Zeile", SQLite::#ErrorNoRow, SQLite::ErrorCode())
  CheckInt("E-11 | Zeile", 1, SQLite::NextRow(0))
  CheckError("E-12 | Spaltenindex", SQLite::GetLong(0, 9))
  CheckInt("E-22 | Fehlercode Spalte", SQLite::#ErrorColumn, SQLite::ErrorCode())
  CheckInt("E-13 | Abfrage beenden", 1, SQLite::FinishQuery(0))
  CheckError("E-14 | Nach Finish", SQLite::GetLong(0, 0))
  CheckInt("E-15 | Schließen", 1, SQLite::Close(0))
  CheckError("E-16 | Nach Close", SQLite::NextRow(0))
  CheckInt("E-23 | Fehlercode geschlossene Kennung", SQLite::#ErrorClosedDatabase, SQLite::ErrorCode())
EndProcedure

Procedure SQLTests()
  Protected Value.i, Text.s
  Value = SQLite::Open(0)
  CheckInt("Q-01 | Öffnen", 1, Value)
  If Not Value : ProcedureReturn : EndIf
  CheckInt("Q-02 | Fremdschlüssel aktivieren", 1, SQLite::Update(0, "PRAGMA foreign_keys = ON"))
  CheckInt("Q-03 | Tabelle erstellen", 1, SQLite::Update(0, "CREATE TABLE parent(id INTEGER PRIMARY KEY, name TEXT)"))
  CheckInt("Q-04 | Fremdschlüssel definieren", 1, SQLite::Update(0, "CREATE TABLE child(id INTEGER PRIMARY KEY, parent_id INTEGER REFERENCES parent(id))"))
  CheckInt("Q-05 | Tabelle erweitern", 1, SQLite::Update(0, "ALTER TABLE parent ADD COLUMN n INTEGER DEFAULT 0"))
  CheckInt("Q-06 | Eltern einfügen", 1, SQLite::Update(0, "INSERT INTO parent(id, name) VALUES (1, 'one'), (2, 'two')"))
  CheckInt("Q-07 | Kind einfügen", 1, SQLite::Update(0, "INSERT INTO child VALUES (1, 1)"))
  CheckError("Q-08 | Fremdschlüsselverletzung", SQLite::Update(0, "INSERT INTO child VALUES (2, 99)"))
  CheckInt("Q-09 | INSERT OR REPLACE", 1, SQLite::Update(0, "INSERT OR REPLACE INTO parent VALUES (2, 'two', 2)"))
  CheckInt("Q-10 | UPSERT", 1, SQLite::Update(0, "INSERT INTO parent VALUES (2, 'two', 3) ON CONFLICT(id) DO UPDATE SET n = excluded.n"))
  CheckInt("Q-11 | Platzhalter setzen", 1, SQLite::SetLong(0, 0, 1))
  Value = SQLite::Query(0, "WITH c AS (SELECT id FROM parent WHERE id = ?1) SELECT p.name, count(*) FROM parent p JOIN child ch ON ch.parent_id = p.id WHERE p.id IN (SELECT id FROM c) GROUP BY p.name ORDER BY p.name")
  CheckInt("Q-12 | CTE, JOIN, Unterabfrage, Aggregat", 1, Value)
  If Value
    CheckInt("Q-13 | Ergebniszeile", 1, SQLite::NextRow(0))
    Text = SQLite::GetString(0, 0)
    Check("Q-14 | JOIN-Wert", Bool(Text = "one"), "one", Text)
    CheckInt("Q-15 | Aggregatwert", 1, SQLite::GetLong(0, 1))
    CheckInt("Q-16 | Ergebnismenge beendet", 0, SQLite::NextRow(0))
    CheckInt("Q-17 | Abfrage abschließen", 1, SQLite::FinishQuery(0))
  EndIf
  Value = SQLite::Query(0, "INSERT INTO parent VALUES (3, 'three', 4) RETURNING n")
  CheckInt("Q-18 | RETURNING", 1, Value)
  If Value
    CheckInt("Q-19 | RETURNING-Zeile", 1, SQLite::NextRow(0))
    CheckInt("Q-20 | RETURNING-Wert", 4, SQLite::GetLong(0, 0))
    CheckInt("Q-21 | Abfrage abschließen", 1, SQLite::FinishQuery(0))
  EndIf
  CheckError("Q-22 | Mehrere Anweisungen ablehnen", SQLite::Update(0, "DELETE FROM parent; DROP TABLE parent"))
  CheckInt("Q-23 | PRAGMA-Abfrage", 1, SQLite::Query(0, "PRAGMA foreign_key_check"))
  CheckInt("Q-24 | Keine Fremdschlüsselverstöße", 0, SQLite::NextRow(0))
  CheckInt("Q-25 | Abfrage abschließen", 1, SQLite::FinishQuery(0))
  CheckInt("Q-26 | Benannten Parameter setzen", 1, SQLite::SetString(0, 0, "two"))
  CheckInt("Q-27 | Benannter Parameter und Kommentar", 1, SQLite::Query(0, "SELECT n, '?' FROM parent WHERE name = :name -- ?"))
  CheckInt("Q-28 | Ergebniszeile", 1, SQLite::NextRow(0))
  CheckInt("Q-29 | UPSERT-Wert", 3, SQLite::GetLong(0, 0))
  CheckInt("Q-30 | Abfrage abschließen", 1, SQLite::FinishQuery(0))
  CheckInt("Q-31 | DELETE", 1, SQLite::Update(0, "DELETE FROM parent WHERE id = 3"))
  CheckInt("Q-32 | Betroffene Zeilen", 1, SQLite::AffectedRows(0))
  CheckInt("Q-33 | Tabelle löschen", 1, SQLite::Update(0, "DROP TABLE child"))
  CheckInt("Q-34 | Tabelle löschen", 1, SQLite::Update(0, "DROP TABLE parent"))
  CheckInt("Q-35 | Schließen", 1, SQLite::Close(0))
EndProcedure

Procedure RunGroups()
  If #Phase043Group = 0 Or #Phase043Group = 1 : CompatibilityTests() : EndIf
  If #Phase043Group = 0 Or #Phase043Group = 2 : DataTypeTests() : EndIf
  If #Phase043Group = 0 Or #Phase043Group = 3 : TransactionTests() : EndIf
  If #Phase043Group = 0 Or #Phase043Group = 4 : ErrorTests() : EndIf
  If #Phase043Group = 0 Or #Phase043Group = 5 : SQLTests() : EndIf
  Report + "Ergebnis: " + Str(Passed) + " bestanden, " + Str(Failed) + " fehlgeschlagen. Laufzeit: " + Str(ElapsedMilliseconds() - Started) + " ms" + #CRLF$
  SetGadgetText(#Report, Report)
  !document.body.setAttribute('data-phase043-state', g_failed === 0 ? 'PASSED' : 'FAILED');
  DisableGadget(#Run, #False)
EndProcedure

Procedure StartTests()
  Report = "" : Passed = 0 : Failed = 0 : Started = ElapsedMilliseconds()
  !document.body.removeAttribute('data-phase043-state');
  DisableGadget(#Run, #True)
  If SQLite::IsReady() : RunGroups() : ProcedureReturn : EndIf
  If SQLite::InitializeStatus() <> SQLite::#Init_NotStarted
    Check("I-01 | Initialisierung", #False, "bereit", SQLite::Error())
    !document.body.setAttribute('data-phase043-state', 'FAILED');
    DisableGadget(#Run, #False)
    ProcedureReturn
  EndIf
  CheckError("I-00 | SQL vor Initialisierung", SQLite::Update(0, "SELECT 1"))
  CheckInt("I-02 | Fehlercode vor Initialisierung", SQLite::#ErrorNotInitialized, SQLite::ErrorCode())
  If Not SQLite::Initialize()
    Check("I-01 | Initialisierung", #False, "bereit", SQLite::Error())
    !document.body.setAttribute('data-phase043-state', 'FAILED');
    DisableGadget(#Run, #False)
    ProcedureReturn
  EndIf
  CheckError("I-03 | Gleichzeitige Initialisierung", SQLite::Initialize())
  CheckInt("I-04 | Fehlercode Initialisierung", SQLite::#ErrorInitialization, SQLite::ErrorCode())
  AddWindowTimer(0, 51, 50)
EndProcedure

Procedure PollTests()
  If EventTimer() <> 51 : ProcedureReturn : EndIf
  If SQLite::InitializeStatus() = SQLite::#Init_Initializing And ElapsedMilliseconds() - Started < 15000 : ProcedureReturn : EndIf
  RemoveWindowTimer(0, 51)
  If SQLite::IsReady()
    Check("I-01 | Initialisierung", #True, "bereit", "bereit")
    CheckError("I-05 | Initialisierung nach Erfolg", SQLite::Initialize())
    CheckInt("I-06 | Fehlercode nach Erfolg", SQLite::#ErrorInitialization, SQLite::ErrorCode())
    RunGroups()
  Else
    Check("I-01 | Initialisierung", #False, "bereit", SQLite::Error())
    !document.body.setAttribute('data-phase043-state', 'FAILED');
    DisableGadget(#Run, #False)
  EndIf
EndProcedure

Procedure PollBridge()
  Protected Status.i, Message.s
  If EventTimer() <> 52 : ProcedureReturn : EndIf
  !v_status = globalThis.SQLCipherPhase043Load.status; v_message = globalThis.SQLCipherPhase043Load.error;
  If Status = 1 And ElapsedMilliseconds() - LoadStarted < 10000 : ProcedureReturn : EndIf
  RemoveWindowTimer(0, 52)
  If Status = 2
    SetGadgetText(#Report, "Lokale SQLCipher-Bridge geladen.")
    DisableGadget(#Run, #False)
  Else
    If Message = "" : Message = "Zeitüberschreitung beim Laden der Bridge." : EndIf
    Check("I-BRIDGE | Lokale Bridge", #False, "verfügbar", Message)
    !document.body.setAttribute('data-phase043-state', 'FAILED');
  EndIf
EndProcedure

Procedure ButtonEvent()
  Select EventGadget()
    Case #Run : StartTests()
    Case #Copy
      !try { if (!navigator.clipboard) throw new Error('Zwischenablage nicht verfügbar'); navigator.clipboard.writeText(g_report).catch(e => alert('Kopieren fehlgeschlagen: ' + e.message)); } catch(e) { alert('Kopieren fehlgeschlagen: ' + e.message); }
  EndSelect
EndProcedure

OpenWindow(0, 0, 0, 950, 690, "Phase 0.4.3 - SQLite-Tests", #PB_Window_SystemMenu | #PB_Window_ScreenCentered)
EditorGadget(#Report, 15, 15, 920, 590, #PB_Editor_ReadOnly)
ButtonGadget(#Run, 15, 620, 250, 35, "Alle Tests ausführen")
ButtonGadget(#Copy, 280, 620, 250, 35, "Bericht kopieren")
BindEvent(#PB_Event_Gadget, @ButtonEvent())
BindEvent(#PB_Event_Timer, @PollTests())
BindEvent(#PB_Event_Timer, @PollBridge())
If SQLite::InitializeStatus() <> SQLite::#Init_Failed
  SetGadgetText(#Report, "Bereit. Tests starten.")
Else
  DisableGadget(#Run, #True)
  SetGadgetText(#Report, "Lokale SQLCipher-Bridge wird geladen ...")
  LoadStarted = ElapsedMilliseconds()
  !globalThis.SQLCipherPhase043Load = { status: 1, error: '' };
  !try { const script = document.createElement('script'); script.src = 'phase042-assets/src/spiderbasic-bridge.js'; script.onload = () => { const load = globalThis.SQLCipherPhase043Load; if (globalThis.SQLCipherPhase042) load.status = 2; else { load.status = 3; load.error = 'Bridge-Namensraum fehlt.'; } }; script.onerror = () => { const load = globalThis.SQLCipherPhase043Load; load.status = 3; load.error = 'Bridge nicht verfügbar. Build-Phase042.ps1 ausführen.'; }; document.head.appendChild(script); } catch(e) { globalThis.SQLCipherPhase043Load.status = 3; globalThis.SQLCipherPhase043Load.error = String(e.message); }
  AddWindowTimer(0, 52, 50)
EndIf
