# Benchmarks

## Phase 0.4.3: kompilierte SpiderBasic-Anwendung in Edge

Ein einzelner orientierender Lauf am 25.11.2026 mit Headless Edge
158.0.4370.33, SpiderBasic 4.00 und ausschließlich künstlichen Daten:

| Messung | Native SQL.js (ms) | SQLCipher über `SQLite::` (ms) |
|---|---:|---:|
| Öffnen | 10 | 51 |
| Zweite DB gleichzeitig öffnen | 1 | 2 |
| Zwei DBs schließen | 3 | 1 |
| 100 INSERT, Autocommit | 65 | 39 |
| 100 INSERT, Transaktion | 21 | 1 |
| 1.000 INSERT, Autocommit | 256 | 248 |
| 1.000 INSERT, Transaktion | 17 | 5 |
| 10.000 INSERT, Autocommit | 1.621 | 2.073 |
| 10.000 INSERT, Transaktion | 112 | 29 |
| 1.000 parametrisierte Abfragen inkl. Zeile | 80 | 26 |
| Abfrage von 10.000 Zeilen starten | 1 | 12 |
| Navigation und drei Getter für 10.000 Zeilen | 51 | 4 |

Die Programme verwenden identische SQL-Abläufe und überprüfen die Zeilenzahl
bzw. gelesenen Werte. Inserts werden einzeln gebunden; Transaktionszeiten
enthalten BEGIN und COMMIT. Der Lesevergleich beinhaltet eine parametrisierte
Abfrage je Wert. SQLCipher materialisiert beim Start alle Zeilen, die native
Bibliothek verarbeitet sie schrittweise: die beiden letzten Zeilen dürfen
daher nur zusammen betrachtet werden.

Der Lauf hat keine separate Aufwärmphase und nur eine Messung; die erste
Öffnung enthält mögliche Initialisierungs-/JIT-Effekte, Zeiten nahe 0 liegen
an der Timerauflösung. Native SQL.js ist unverschlüsselt, SQLCipher verwendet
eine verschlüsselte MEMFS-Datei; SQLite-Version, Implementierung, Cursor und
JIT unterscheiden sich. Diese Zahlen isolieren weder die Verschlüsselung noch
die Kosten der SpiderBasic-Bridge. Ein direkt vergleichbarer separater
JavaScript-Bridge-Overhead wurde nicht gemessen; die älteren direkten
SQLCipher-Messungen unten nutzen andere Bedingungen.

Nach dem Build lokalen Testserver starten und
`dist/phase042/SQLite_Benchmark.html` öffnen. Die Oberfläche blockiert während
des synchronen Laufs. Der automatisierte Rohbericht steht in
[phase043-benchmark-edge-result.json](../tests/phase043-benchmark-edge-result.json);
reproduzierbar mit:

```powershell
node .\tests\phase042-edge.mjs http://127.0.0.1:41731/dist/phase042/ --phase043-benchmark
```

## Node.js/MEMFS-Ergebnisse

Gemessen am 25.11.2026 auf `win32`/`x64` mit Node.js `v24.18.0`,
SQLite `3.49.2` und SQLCipher `4.9.0 community`. Der reproduzierbare Lauf
führte pro Messung einen Aufwärmdurchlauf und fünf Messungen aus. Initialisierung
lief jeweils in einem frischen Node-Prozess; alle übrigen Messungen nutzten
dieselbe initialisierte WASM-Instanz. Zeiten in Millisekunden:

| Messung | Minimum | Median | Maximum |
|---|---:|---:|---:|
| Initialisierung in frischem Prozess | 40,12 | 42,23 | 43,95 |
| Datenbank erstellen (Passwort, Tabelle, schließen) | 221,02 | 222,12 | 224,28 |
| Öffnen und Authentifizieren (Passwort) | 217,11 | 222,53 | 227,78 |
| Öffnen und Authentifizieren (256-Bit-Rohschlüssel) | 0,26 | 0,31 | 0,42 |
| 100 Inserts, Autocommit | 21,27 | 24,07 | 26,69 |
| 100 Inserts, eine Transaktion | 0,65 | 0,79 | 1,15 |
| 1.000 Inserts, Autocommit | 187,65 | 194,59 | 278,18 |
| 1.000 Inserts, eine Transaktion | 2,73 | 2,85 | 3,32 |
| 10.000 Inserts, Autocommit | 1.863,29 | 1.881,54 | 2.476,75 |
| 10.000 Inserts, eine Transaktion | 22,12 | 22,32 | 22,48 |
| SELECT aller 10.000 Zeilen | 229,71 | 231,42 | 235,04 |
| Verbindung schließen | 0,05 | 0,05 | 0,06 |
| Export einer 1.000-Zeilen-Datei aus MEMFS | 0,02 | 0,03 | 0,05 |
| Import und Authentifizierung einer 1.000-Zeilen-Datei | 226,82 | 231,32 | 241,99 |

Die Dateigröße wurde nach Schreiben eines einzelnen `zeroblob`-Werts und
Schließen der verschlüsselten Datenbank gemessen. Alle fünf Wiederholungen je
Zielgröße ergaben dieselbe Dateigröße:

| Nutzdaten-Ziel | Tatsächliche verschlüsselte Datei |
|---:|---:|
| 64 KiB | 73.728 Byte (72 KiB) |
| 1 MiB | 1.077.248 Byte |
| 8 MiB | 8.568.832 Byte |
| 16 MiB | 17.133.568 Byte |
| 32 MiB | 34.263.040 Byte |
| 64 MiB | 68.521.984 Byte |

Die Inserts verwenden jeweils einzeln vorbereitete Wrapper-Aufrufe und kurze
Textwerte; die Transaktionsmessung umfasst `BEGIN` und `COMMIT`. Der SELECT
liest alle 10.000 Ergebniszeilen und umfasst die beim ersten Lesen ausgelöste
Passwortauthentifizierung. Der Import umfasst Dateikopie in MEMFS,
Öffnen, authentifizierenden SELECT und Schließen. Die Größenmessung umfasst
Passwortöffnung, Datenbankaufbau und Schließen. Diese Werte beschreiben daher
konkrete Abläufe, keine isolierten Kryptografie-Kernzeiten.

## Headless-Edge-Ergebnisse

Gemessen am 25.11.2026 um 17:25 UTC mit Microsoft Edge 158.0.4370.33
(Headless, Windows x64, Intel Core i9-13900H, 20 logische Prozessoren;
`navigator.deviceMemory`: 16). Runtime: SQLite 3.49.2 und SQLCipher 4.9.0
community. Pro Messung ein Aufwärmlauf und fünf Messungen:

| Messung | Minimum (ms) | Median (ms) | Maximum (ms) |
|---|---:|---:|---:|
| Initialisierung einer neuen WASM-Instanz | 16,5 | 18,1 | 21,2 |
| Datenbank erstellen mit Passwort, Tabelle, schließen | 216,3 | 237,6 | 286,9 |
| Öffnen und Authentifizieren mit Passwort | 222,6 | 225,2 | 248,5 |
| Öffnen und Authentifizieren mit Rohschlüssel | 0,2 | 0,3 | 0,4 |
| 100 Inserts, Autocommit | 19,8 | 23,5 | 27,0 |
| 100 Inserts, eine Transaktion | 0,5 | 0,7 | 1,0 |
| 1.000 Inserts, Autocommit | 199,4 | 205,6 | 209,9 |
| 1.000 Inserts, eine Transaktion | 2,7 | 2,9 | 3,1 |
| 10.000 Inserts, Autocommit | 1.943,0 | 2.031,1 | 2.117,9 |
| 10.000 Inserts, eine Transaktion | 22,0 | 22,6 | 24,7 |
| SELECT aller 10.000 Zeilen einschließlich Authentifizierung | 211,0 | 223,2 | 233,4 |
| Verbindung schließen | 0,0 | 0,1 | 0,1 |
| Export einer 1.000-Zeilen-Datei aus MEMFS | 0,0 | 0,1 | 0,1 |
| Import und Authentifizierung einer 1.000-Zeilen-Datei | 209,7 | 218,7 | 251,3 |

| Nutzdaten-Ziel | Tatsächliche Datei | Erstellung min/median/max (ms) |
|---:|---:|---:|
| 64 KiB | 73.728 Byte | 206,8 / 220,6 / 228,6 |
| 1 MiB | 1.077.248 Byte | 237,5 / 239,3 / 261,0 |
| 8 MiB | 8.568.832 Byte | 330,1 / 333,7 / 337,9 |
| 16 MiB | 17.133.568 Byte | 439,1 / 449,4 / 461,2 |
| 32 MiB | 34.263.040 Byte | 627,9 / 662,2 / 693,7 |
| 64 MiB | 68.521.984 Byte | 1.058,0 / 1.068,0 / 1.079,7 |

Die Dateiwerte waren in allen fünf Wiederholungen je Zielgröße identisch.
Der Ergebnisbericht einschließlich Messzusammenfassungen, Details pro Lauf
und der Zufallsquellenproben liegt in
[edge-2026-11-25.json](../benchmarks/edge-2026-11-25.json).
Die Initialisierung misst neue WASM-Instanzen in derselben Seite, keine
frischen Browserprozesse. Inserts verwenden einzeln vorbereitete Aufrufe;
`BEGIN` und `COMMIT` sind enthalten, das Schließen nicht. Beim SELECT erfolgt
die Passwortableitung erst beim ersten Lesen und ist enthalten. Die
Größenmessung enthält zusätzlich eine SQL-Längenprüfung. Export/Import sind
MEMFS-Operationen, keine Dateidialoge oder Datenträgerzugriffe. Zeitwerte
nahe null liegen an der Auflösungsgrenze des Browsers. Aufgrund dieser
Messgrenzen und des Headless-Betriebs sind die Werte nicht unmittelbar mit
dem Node-Lauf oder einem interaktiven Browserlauf gleichzusetzen.

## Vergleich mit lokalem SQL.js

Am 25.11.2026 um 17:34 UTC wurden in Node.js 24.18.0 unter Windows x64
SQL.js 1.17.0 (SQLite 3.54.1) und der SQLCipher-WASM-Build mit identischen
Tabellen, Werten, einzeln gebundenen INSERT-Aufrufen und Transaktionsgrenzen
verglichen. Je Messung ein Aufwärmlauf und fünf Messungen; Zeiten in ms:

| Inserts | SQL.js min/median/max | SQLCipher min/median/max | SQL.js / SQLCipher Dateigröße |
|---|---:|---:|---:|
| 100, Autocommit | 5,19 / 9,11 / 10,85 | 20,97 / 23,01 / 28,41 | 8.192 / 8.192 Byte |
| 100, Transaktion | 0,48 / 0,55 / 1,40 | 0,61 / 0,71 / 0,74 | 8.192 / 8.192 Byte |
| 1.000, Autocommit | 36,43 / 39,12 / 43,07 | 178,62 / 193,70 / 197,07 | 24.576 / 24.576 Byte |
| 1.000, Transaktion | 3,08 / 3,13 / 3,51 | 2,77 / 2,90 / 3,21 | 24.576 / 24.576 Byte |
| 10.000, Autocommit | 282,82 / 299,26 / 328,26 | 1.807,93 / 1.828,39 / 1.851,75 | 167.936 / 172.032 Byte |
| 10.000, Transaktion | 24,82 / 25,08 / 29,58 | 21,99 / 22,51 / 23,93 | 167.936 / 172.032 Byte |

Die Datenbankerstellung und Passwortableitung liegen außerhalb der Messung.
SQL.js nutzt eine unverschlüsselte In-Memory-Datenbank, SQLCipher eine
verschlüsselte MEMFS-Datei; SQLite-Version, Journaling und Wrapper unterscheiden
sich. Der Vergleich misst daher konkrete End-to-End-Aufrufe und isoliert nicht
den reinen Verschlüsselungsaufwand. Es ist kein Browservergleich.
Zusätzlich lehnte SQL.js dieselbe von SQLCipher verschlüsselte Datei beim
Schema-Lesen mit `file is not a database` ab.

## Phase 0.4.4.2a.4 - Snapshot-Authentifizierung

Die browserbasierte Phase `.4`-Messung verwendet synthetische verschlüsselte
SQLCipher-Dateien. Je Groesse gab es einen Aufwaermdurchlauf und fuenf
Messungen. Die Laufzeit umfasst Formatierung, HMAC-Schluesselableitung und
Authentifizierung; `snapshotCreationMs` ist der Ende-zu-Ende-Aufruf des
Adapters. `totalAuthenticatedSnapshotCreationMs` und
`totalVerificationMs` sind die internen Authentifizierungs- bzw.
Verifikationsmessungen. Die Zeitwerte sind Browsermesswerte und nicht mit den
bestehenden Node-/Edge-Tabellen vergleichbar.

| Synthetischer Nutzdatenwert | Verschluesselte DB | Snapshot | Chromium 150: Snapshot-Erstellung Median (ms) | Edge 158: Snapshot-Erstellung Median (ms) |
|---:|---:|---:|---:|---:|
| 64 KiB | 73.728 Byte | 73.816 Byte | 2,0 | 1,3 |
| 1 MiB | 1.077.248 Byte | 1.077.336 Byte | 10,4 | 10,7 |
| 8 MiB | 8.568.832 Byte | 8.568.920 Byte | 144,6 | 149,6 |
| 16 MiB | 17.133.568 Byte | 17.133.656 Byte | 285,8 | 291,0 |
| 32 MiB | 34.263.040 Byte | 34.263.128 Byte | 569,0 | 594,9 |
| 64 MiB | 68.521.984 Byte | 68.522.072 Byte | 1.155,8 | 2.681,5 |

Die vollstaendigen Edge- und Chromium-Messwerte stehen in
[phase0442a4-edge-result.json](../tests/phase0442a4-edge-result.json) und
[phase0442a4-chromium-result.json](../tests/phase0442a4-chromium-result.json).

Fuer den 64-MiB-Nutzdatenlauf betrug die mediane gesamte authentifizierte
Erstellung in Chromium 117,9 ms und die Verifikation 126,3 ms. In Edge waren
es 165,1 ms und 146,2 ms. Diese Komponentenwerte sind nicht mit der
Ende-zu-Ende-Zeit fuer Snapshot-Erstellung gleichzusetzen.

Der Browser meldete beim 64-MiB-Lauf in Chromium einen Heap-Anstieg von
855.623.513 Byte (vorher 845.982.592, nachher 1.701.606.105 Byte); Edge
meldete 307.429.409 Byte (vorher 843.978.638, nachher 1.151.408.047 Byte).
Das sind beobachtete JavaScript-Heapwerte nach dem Lauf, keine Spitzenwerte,
kein RSS und kein Nachweis eines tragbaren Produktionsspeicherbudgets. Die
Ausgangswerte enthalten vorherige Benchmarks im selben Testlauf. Die
Verifikation darf daher nicht als Messung des tatsaechlichen Spitzenspeichers
gelesen werden.

Das Format begrenzt die verschluesselte Datenbank auf 72 MiB; einschliesslich
56-Byte-Header und 32-Byte-Tag ist ein Snapshot maximal 75.497.560 Byte gross.
Der Grenzwert erlaubt den gemessenen 64-MiB-Nutzdatenlauf mit rund 6,65 MiB
Abstand zur groessten beobachteten verschluesselten Datenbank. Groessere
Dateien werden abgewiesen. Die Obergrenze ist ein Evaluationslimit, kein
produktionsreifes Speicherbudget; ein realer Peak und ein Zielgeraete-Budget
wurden nicht gemessen.

## Reproduzieren und Grenzen

Im Verzeichnis `evaluation/sqlcipher-wasm` `npm run benchmark` ausführen.
Das Skript [run.mjs](../benchmarks/run.mjs) gibt die Einzelergebnisse als JSON
aus. Für den Browser nach dem Start des lokalen Testservers die Seite
`http://127.0.0.1:41731/examples/browser/SQLCipher_Benchmark.html` öffnen und
den Benchmark starten. Der Lauf erzeugt ausschließlich künstliche Daten und
gibt die Ergebnisse einschließlich der Zufallsquellenprobe als JSON aus.
Er kann längere Zeit dauern und benötigt viel Arbeitsspeicher.

Den optionalen SQL.js-Vergleich mit
`node benchmarks\sqljs-comparison.mjs` starten. Dafür muss im bestehenden
Verzeichnis `SecurityLibrary` dessen gepinntes `sql.js` installiert sein;
die eigenständigen SQLCipher-Tests benötigen es nicht. SQL.js selbst bietet
keine vergleichbare SQLCipher-Schlüsselableitung.
