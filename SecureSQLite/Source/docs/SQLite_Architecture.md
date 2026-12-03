# SQLite-Architektur

`SQLite.pbi` übergibt einfache Werte und Kennungen über die lokale klassische
Bridge an einen einzigen JavaScript-Adapter. Dieser lädt SQLCipher WASM
asynchron und hält die Datenbankobjekte ausschließlich in JavaScript.
Der Adapter enthält eine Registry (`Map`), pro Datenbank einen Parametersatz
und einen materialisierten Ergebniscursor sowie eine globale Fehlerverwaltung.
Eine separate Klassenhierarchie ist für diese kleine Evaluation nicht nötig.

Ein Prepared Statement wird mit der tatsächlichen SQLite-C-API vorbereitet,
die Anzahl der Parameter ermittelt und gebunden. Ergebniszeilen und
Spaltennamen werden vollständig gelesen; das Statement wird danach
finalisiert. Navigation benötigt daher Speicher proportional zur gesamten
Ergebnismenge einschließlich BLOBs. Große Abfragen können viel Speicher
verbrauchen oder den Browser blockieren; Streaming ist nicht implementiert.
Die Cursorflags ändern diese Strategie nicht.

Die Transaktionsabfrage verwendet `sqlite3_get_autocommit`, nicht SQL-Präfixe.
`BEGIN`, `COMMIT`, `ROLLBACK` und Savepoints werden von SQLite ausgeführt.
Beim Schließen einer offenen Transaktion verwirft SQLite nicht bestätigte
Änderungen; ein separater persistenter Wiederherstellungsnachweis existiert
hier nicht. Die Datenbankdateien und Testschlüssel sind temporär in MEMFS
bzw. JavaScript. Schlüsselbytes werden bestmöglich überschrieben, was keine
garantierte Löschung von JavaScript-Zeichenketten oder Browser-Speicher ist.

Die IDE-Kopien der lokalen Module werden weiterhin durch
`Build-Phase042.ps1` wegen des IDE-MIME-Typs automatisch erzeugt; ursprüngliche
Vendor-Dateien bleiben unverändert. `Query` und `Update` sind keine sichere
SQL-Sandbox. Zugriff auf Schlüssel-PRAGMAs, ATTACH und VFS-/Dateifunktionen
muss vor einer späteren Verwendung separat abgesichert werden.
