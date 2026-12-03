# SQLite-Datentypen

SQLCipher unterscheidet pro Zelle INTEGER, REAL, TEXT, BLOB und NULL.
`ColumnType` meldet die tatsächliche Speicherklasse über
`SQLite::#TypeInteger` (1), `#TypeFloat` (2), `#TypeText` (3), `#TypeBlob`
(4), `#TypeNull` (5). Sie ist nicht der deklarierte Spaltentyp.

`GetString` verlangt TEXT; NULL und andere Typen ergeben einen Fehler. Ein
leerer Text ist gültig. `CheckNull` unterscheidet NULL von leerem Text und 0.
`GetLong` akzeptiert ganzzahlige numerische Werte von -2147483648 bis
2147483647. `SetLong` akzeptiert denselben Bereich.

Die WASM-Engine liest SQLite-INTEGER intern mit BigInt. SpiderBasic 4.00
verwendet im generierten JavaScript jedoch Number; `GetQuad` und `SetQuad`
unterstützen nur ganze Werte von -9007199254740991 bis 9007199254740991.
Größere Werte werden mit Fehler abgelehnt, nicht gerundet weitergegeben.
Eine bereits vor dem Modulaufruf in JavaScript gerundete Zahl kann die Bridge
nicht rekonstruieren. `GetDouble` lehnt ebenfalls ein als BigInt gelesenes,
nicht sicher darstellbares INTEGER ab.

`SetFloat`/`GetFloat` runden auf Float32, `SetDouble`/`GetDouble` verwenden
JavaScript-Double. Nicht endliche Werte und Float32-Überlauf werden abgelehnt.
Float- und Double-Parameter werden ausdrücklich als SQLite REAL gebunden,
auch wenn ihr Zahlenwert ganzzahlig ist. SQL-Affinität kann die spätere
Speicherklasse einer Tabellenspalte dennoch ändern.

Native BLOB-Pufferübertragung ist nicht implementiert. Die SQLCipher-WASM-
Low-Level-API wurde separat in Node mit leeren BLOBs, Nullbytes und bis zu
4096 Byte durch echte Bindung und typisiertes Lesen geprüft. Dies ist kein
Nachweis einer SpiderBasic-Speicherpuffer-Bridge. Die native Referenz testete
zusätzlich einen künstlichen Drei-Byte-BLOB in Headless Edge.
