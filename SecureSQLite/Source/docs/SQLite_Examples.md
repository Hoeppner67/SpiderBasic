# SQLite-Beispiele

Zuerst `SQLite::StartInitialize()` aufrufen und über einen SpiderBasic-Timer
auf `SQLite::#Ready` warten. Bei `SQLite::#Failed` `SQLite::Error()` anzeigen.
Nach erfolgreicher Initialisierung beispielsweise:

```spiderbasic
If SQLite::Open(0)
  If SQLite::Update(0, "CREATE TABLE test(name TEXT, n INTEGER)")
    If SQLite::SetString(0, 0, "Test äöü 😀") And SQLite::SetLong(0, 1, 42)
      If Not SQLite::Update(0, "INSERT INTO test VALUES (?, ?)")
        Debug SQLite::Error()
      EndIf
    Else
      Debug SQLite::Error()
    EndIf
  Else
    Debug SQLite::Error()
  EndIf
  If SQLite::Query(0, "SELECT name, n FROM test")
    If SQLite::NextRow(0)
      Text.s = SQLite::GetString(0, 0)
      If SQLite::Error() = "" : Debug Text : Else : Debug SQLite::Error() : EndIf
      Zahl.i = SQLite::GetLong(0, 1)
      If SQLite::Error() = "" : Debug Zahl : Else : Debug SQLite::Error() : EndIf
    ElseIf SQLite::Error() <> ""
      Debug SQLite::Error()
    EndIf
    If Not SQLite::FinishQuery(0) : Debug SQLite::Error() : EndIf
  Else
    Debug SQLite::Error()
  EndIf
  If Not SQLite::Close(0) : Debug SQLite::Error() : EndIf
Else
  Debug SQLite::Error()
EndIf
```

Werte von Gettern müssen bei Mehrdeutigkeit einzeln direkt mit `Error()` bzw.
`ErrorCode()` geprüft werden.
Eine vollständig kompilierte, deutschsprachige Testsuite mit Soll-Ist-
Vergleichen und Fehlerfällen ist
[`SQLite_TestSuite.sb`](../examples/spiderbasic/SQLite_TestSuite.sb).
Die Build- und IDE-Vorbereitung stehen in
[SpiderBasic_SQLCipher_Integration.md](./SpiderBasic_SQLCipher_Integration.md).
