# SQL-Grenzen und SQLite-Authorizer

## Tatsächlicher Build

Die [Edge-Probe](../tests/phase0441-edge-result.json) zeigt
`_sqlite3_get_autocommit` als Funktion, aber `_sqlite3_txn_state`,
`_sqlite3_set_authorizer`, `_sqlite3_next_stmt`,
`_sqlite3_backup_init/step/finish`, `_sqlite3_key`, `addFunction` und
`removeFunction` als `undefined` an der bereitgestellten Moduloberfläche.
Die mitgelieferten Vendor-/Paketdateien enthalten keinen SQLite-/SQLCipher-C-
Quellcode und keine Buildskripte; daher lässt sich das Vorhandensein der
Authorizer-Implementierung **im eingebetteten C-Quellcode nicht verifizieren**.
Ein möglicherweise intern vorhandenes, nicht exportiertes Symbol ist kein
erreichbarer JavaScript-Aufruf. Eine Callbackregistrierung und praktische
Authorizer-Probe waren mit diesem Build nicht möglich.

## Tatsächliche Operationen

In einer isolierten Datenbank mit künstlichen Daten waren
`PRAGMA journal_mode=MEMORY`, `PRAGMA writable_schema=ON`, `ATTACH` mit leerem
Schlüssel, `sqlcipher_export()`, `DETACH`, `VACUUM INTO` und `PRAGMA rekey`
ausführbar. `sqlcipher_export()` erzeugte im Versuch eine unverschlüsselte
Zieldatei. Nach Rekey las nur der neue getestete Rohschlüssel den Inhalt.
`PRAGMA key` auf der bereits geöffneten Datenbank wurde akzeptiert, ohne im
Versuch die Lesbarkeit der bestehenden Daten zu ändern; das belegt weder
allgemeine Unschädlichkeit noch zulässige Nutzung. `load_extension()` war
nicht vorhanden (`no such function`); `OMIT_LOAD_EXTENSION` ist in den
Compile-Optionen angegeben. Nicht alle Cipher-PRAGMAs oder Schreibweisen
wurden einzeln geprüft.

Für eine künftige sichere SQL-Grenze sind mindestens Schlüssel- und
Cipher-Konfigurations-PRAGMAs einschließlich Defaults, `rekey`, `ATTACH`,
`DETACH`, `sqlcipher_export`, `VACUUM INTO`, `journal_mode`,
`writable_schema`, Erweiterungs- und Dateizugriffe zu beschränken.
Unbekannte PRAGMAs werden von SQLite möglicherweise still ignoriert;
ein erfolgreicher Aufruf beweist deshalb nicht, dass eine Einstellung wirkte.
Die jetzige öffentliche API ist nur für vertrauenswürdiges SQL und künstliche
Daten geeignet. Ein Keywordfilter ist keine verlässliche Sicherheitsgrenze.

## Phase 0.4.4.2 – isolierter Prototyp

Ein separater Link-Kandidat wurde mit einer C-Authorizer-Callback-Brücke
gebaut. `A01`/`A02` in
[phase0442-chromium-result.json](../tests/phase0442-chromium-result.json)
prüfen erlaubte Lese-/Schreibaktionen sowie Ablehnungen für ATTACH/DETACH,
PRAGMA-Schreibzugriffe, temporäre Tabellen, Key-/Rekey-Operationen,
`sqlcipher_export`, Extension-Aufruf und `VACUUM INTO`. Unbekannte
Authorizer-Aktionen werden abgelehnt. Die Brücke stellt außerdem
Transaktionszustand, offene Statement-Anzahl und geprüften Close bereit.

Dies ist ein **bestandenes Prototyp-Kriterium**, kein Produktionsnachweis:
die Probe lief im integrierten VS-Code-Chromium 150, nicht in Edge. Beliebiges
JavaScript derselben Origin und direkte WASM-/Dateisystemzugriffe liegen
außerhalb der Authorizer-Grenze. Vollständige Ressourcenlimits,
Cross-Worker-Koordination, unabhängige Reproduktion aus sauberen Upstream-
Quellen und Produktionsintegration bleiben offen. Siehe
[Phase0442_Report.md](./Phase0442_Report.md).

## Anforderungen über den Prototyp hinaus

SQLite dokumentiert [`sqlite3_set_authorizer`](https://www.sqlite.org/c3ref/set_authorizer.html)
für Autorisierung beim Prepare; es muss auch bei automatischem Reprepare
während `step` aktiv bleiben. Ein späterer Build muss nachweisen, dass
Authorizer-Unterstützung nicht entfernt wurde, die Funktion und eine sichere
Callback-Brücke exportieren sowie eine geeignete WASM-Function-Table inklusive
Callback-Lebensdauer bereitstellen. Zusätzlich sind binäre Schlüssel-API,
`sqlite3_txn_state`, Statement-Inspektion und korrekt geprüfte Close-/Fehler-
APIs zu bewerten. Die konkrete Buildkonfiguration ist erst nach Prüfung der
tatsächlichen Toolchain festzulegen.

Die spätere Policy muss mindestens Action-Codes für PRAGMA, ATTACH, DETACH
und SQL-Funktionen überprüfen und standardmäßig unbekannte bzw. schädliche
Aktionen ablehnen; interne kontrollierte Operationen brauchen eine getrennte
vertrauenswürdige Behandlung. Argumente können NULL sein. `VACUUM INTO`,
SQLCipher-Erweiterungen, Schemaqualifikation, Groß-/Kleinschreibung,
Reprepare und indirekte Aufrufe müssen im konkreten Build adversarial
getestet werden; nicht jede Syntax ist durch einen einzelnen Action-Code
garantiert abgedeckt. Normales SQL, Transaktionen, Trigger und erforderliche
PRAGMAs sind auf Verträglichkeit zu prüfen. Genau ein Authorizer pro Verbindung
kann registriert sein; Callback darf die Verbindung nicht selbst verändern.
Ressourcenlimits bleiben zusätzlich nötig.

Dies ist ein **technischer Blocker**, kein bestandener Authorizer-Test.
Ein Authorizer schützt nicht gegen beliebiges JavaScript derselben Origin,
das etwa WASM, Dateisystem oder Callback selbst kontrolliert.
