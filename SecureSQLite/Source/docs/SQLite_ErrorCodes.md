# Fehlerbehandlung und Fehlercodes

`SQLite::Error()` und `SQLite::ErrorCode()` lesen denselben letzten Fehler,
ohne ihn zu löschen. Erfolgreiche oder fehlgeschlagene reguläre Aufrufe setzen
vor ihrer Ausführung den vorherigen Fehler zurück; ein Fehler ersetzt ihn.
`IsReady()`, `GetInitializeStatus()`, `Error()` und `ErrorCode()` lesen den
Status, ohne ihn zurückzusetzen. `IsOpen()` setzt den Fehler zurück und liefert
für nicht offene Kennungen 0. Ein asynchroner Initialisierungsfehler kann
nachträglich eintreffen. Rückgabewerte wie 0 und `""` müssen unmittelbar
mit der Fehlerabfrage kombiniert werden.

| Konstante | Wert | Bedeutung |
|---|---:|---|
| `#ErrorNone` | 0 | Kein Fehler |
| `#ErrorNotInitialized` | 1 | Nicht initialisiert |
| `#ErrorInitialization` | 2 | Initialisierung fehlgeschlagen oder bereits gestartet |
| `#ErrorInvalidDatabase` | 3 | Ungültige oder bereits verwendete Kennung |
| `#ErrorClosedDatabase` | 4 | Gültige Kennung nicht offen oder bereits geschlossen |
| `#ErrorParameter` | 5 | Ungültiger oder überzähliger Parameter |
| `#ErrorMissingParameter` | 6 | Fehlender Parameter bzw. fehlende Bindung |
| `#ErrorColumn` | 7 | Ungültiger Spaltenindex oder unbekannter Name |
| `#ErrorNoQuery` | 8 | Keine aktive Abfrage |
| `#ErrorNoRow` | 9 | Keine aktuelle Zeile |
| `#ErrorSQL` | 10 | SQL-Vorbereitung oder -Ausführung fehlgeschlagen |
| `#ErrorUnsupported` | 11 | Nicht unterstützter Puffer, Cursor oder Mehrfachanweisung |
| `#ErrorType` | 12 | Nicht darstellbarer oder falscher Datentyp |
| `#ErrorTransaction` | 13 | SQL-Fehler einer Transaktions-Hilfsfunktion |
| `#ErrorInternal` | 14 | Fehlende Bridge oder sonstiger interner JavaScript-Fehler |

Alle Konstanten stehen im Namensraum `SQLite::`. Eine Transaktionsanweisung
über `Update()` liefert bei SQL-Fehlern `#ErrorSQL`; die expliziten
Transaktions-Helfer ordnen solche Fehler `#ErrorTransaction` zu. Die Codes
sind Modul-Kategorien, keine SQLite-Resultcodes. Die Engine kann in SQL-
Fehlermeldungen Bezeichner aus SQL nennen; weder Schlüssel noch vertrauliche
Daten dürfen in SQL oder Fehlertexte eingegeben werden.
