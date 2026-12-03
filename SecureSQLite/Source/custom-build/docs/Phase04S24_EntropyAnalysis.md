# Phase 0.4.S.2.4 – SQLCipher-WASM-Entropiepfad

**Status: Isolierte Analyse und gezielte Node-/Edge-Verifikation abgeschlossen;
Integration und Produktionsfreigabe bleiben blockiert.**

## Umfang und Isolation

Untersucht wurde SQLCipher 4.20.0 mit OpenSSL 3.5.9 in getrennten
Emscripten-4.0.12- und 7.0.1-Checkouts. Der OpenSSL-Patch und der
Fail-Closed-Wrapper wurden ausschließlich auf isolierte Kandidaten
angewendet. Es wurden weder Vendor-Dateien noch kryptografische
Algorithmen oder die SpiderBasic-Schnittstelle geändert.

Der Probe-Test
[`entropy-path-probe.mjs`](../tests/entropy-path-probe.mjs) injiziert
kontrollierte Ausnahmen in `crypto.getRandomValues()` und protokolliert
Aufruf-Stack, SQLite-Rückgabecode und Pointer, OpenSSL-Diagnosen,
virtuelle Dateien, WASM-Speichergröße sowie die Wiederherstellung mit
derselben oder einer frischen WASM-Instanz. Die Browserprüfung
[`entropy-browser-probe.mjs`](../tests/entropy-browser-probe.mjs) führt
die Persistenz-, Wiederherstellungs- und Verschlüsselungsprüfungen in
Headless Edge aus. Die Zufallsquelle wird nach dem injizierten Fehler
wiederhergestellt.

## Ursache

- Emscripten definiert `__EMSCRIPTEN__`, nicht `__wasi__`. OpenSSL 3.3.2
  fällt dadurch auf den `/dev/urandom`-Pfad zurück.
- OpenSSL 3.5.9 nimmt `__EMSCRIPTEN__` zusätzlich in die Bedingung für
  `getentropy()` auf. Im Emscripten-Build führt dieser Pfad über Musls
  `getentropy()` zum WASI-Random-Import und schließlich direkt zu
  `crypto.getRandomValues()`.
- Eine JavaScript-Ausnahme aus diesem Import kann den WASM-Aufruf bis zum
  JS-Wrapper durchlaufen, statt als C-Fehlercode zurückzukehren. Der
  SQLCipher-Cleanup-Pfad wird in diesem Fall nicht ausgeführt.

Der kontrollierte OpenSSL-Fehlerpfad umgeht diese Ausnahmegrenze: Die
Emscripten-`/dev/urandom`-Gerätelesefunktion setzt Providerfehler in einen
I/O-Fehler um. OpenSSL meldet darauf `RAND_bytes() returned 0`, und
SQLCipher kann seine normale Initialisierungsbereinigung ausführen. Es
wird keine schwache Zufallsquelle eingesetzt.

Der eng begrenzte Patch
[`openssl-359-emscripten-entropy.patch`](../patches/openssl-359-emscripten-entropy.patch)
entfernt `__EMSCRIPTEN__` nur aus der `getentropy()`-Bedingung in
`rand_unix.c`; WASI bleibt unverändert. Der
[Build-Hook](../patches/openssl-359-emscripten-entropy-build.patch)
wendet den Patch beim Entpacken der OpenSSL-Quellen an. SHA-256:

- OpenSSL-Quellpatch: `90f07bf930384364b969c5367be24172daffb6846910e02fa9d2fa3a221e6d28`
- Build-Hook: `8b4d9f7b95dfc5a65ab2411a205c754896b85d4c07d2192a033b3a258e00d7e6`

## Reproduktion und Ergebnis

| Kombination / Injektion | Beobachtung |
|---|---|
| SQLCipher 4.9.0 / OpenSSL 3.3.2, persistenter Ausfall | Kontrollierter SQLite-Fehler 1, DB-Pointer null, keine DB-Datei; OpenSSL meldet `RAND_bytes() returned 0`. |
| SQLCipher 4.20.0 / OpenSSL 3.5.9 ohne Patch, persistenter Ausfall | `synthetic entropy failure` entweicht als JavaScript-Ausnahme; Pointer bei Ausnahme null, keine DB-Datei und keine OpenSSL-RAND-Diagnose. |
| 4.20.0 / 3.5.9 mit Patch, persistenter Ausfall | Zwei fehlgeschlagene Zufallslesezugriffe; kontrollierter SQLite-Fehler 1, Pointer null, keine DB-Datei. OpenSSL meldet fehlgeschlagene RAND-/DRBG-Initialisierung. |
| 4.20.0 / 3.5.9 mit Patch, einmaliger Ausfall | Erster 1024-Byte-Lesezugriff schlägt fehl, zweiter gelingt; Open schlägt nicht fehl. Die verschlüsselte Testdatei ist 8192 Byte groß und hat keinen SQLite-Klartextkopf. |
| Frische WASM-Instanz nach persistentem Fehler | Mit wiederhergestellter Zufallsquelle gelingt ein keyed Open; Abfrage ergibt 42, Datei 8192 Byte, Header verschlüsselt. |
| Gepatchte emcc-4- und emcc-7-Kandidaten in Edge | Persistenter Fehler endet kontrolliert mit SQLite-Fehler 1; derselbe Wrapper blockiert Folge-Opens. Ein transienter Fehler und eine frische Instanz erzeugen jeweils eine verschlüsselte 8192-Byte-Datei mit Abfragewert 42. |

### Browser- und Interoperabilitätsprüfung

`entropy-browser-probe.mjs` lief in Headless Edge 158.0.4370.33 mit beiden
isolierten Kandidaten (emcc 4.0.12 und 7.0.1). Für beide bestanden:

- persistenter Zufallsausfall: zwei Provideraufrufe, expliziter Fehler
  `Failed to open database: 1`, keine Datei aus einem Folge-Open und
  blockierter Wiederholungsversuch auf derselben Modulinstanz;
- einmaliger Zufallsausfall: erster Aufruf schlägt fehl, zweiter gelingt;
  SQLCipher-Datei bleibt verschlüsselt und die Abfrage liefert 42;
- frische Modulinstanz nach dem persistenten Fehler: verschlüsselte Datei
  und Abfragewert 42;
- keine externen HTTP-Anfragen.

Der Cross-Version-Test zwischen den emcc-4- und emcc-7-Kandidaten bestand
in beide Richtungen mit Passwort und Rohschlüssel, Unicode-Inhalt,
Integritätsprüfungen und Ablehnung falscher Schlüssel. Die erwarteten
HMAC-Fehlermeldungen bei falschen Schlüsseln traten auf; der Testprozess
endete mit Exitcode 0.

Nachweise und erneut ausführbare Befehle:

- [`entropy-browser-emcc4.log`](../build-logs/entropy-browser-emcc4.log)
- [`entropy-browser-emcc701.log`](../build-logs/entropy-browser-emcc701.log)
- [`entropy-cross-version-emcc4-emcc701.log`](../build-logs/entropy-cross-version-emcc4-emcc701.log)
- `node tests/entropy-browser-probe.mjs <isolated-checkout>`
- `node tests/cross-version.mjs <emcc4-checkout> <emcc7-checkout>`

SHA-256 der isolierten Kandidaten:

- emcc 4.0.12 `dist/sqlcipher.wasm`:
  `353cb386afd85f5add4fffdbec9063871d1a9507220b49747c48235c80cc9740`
- emcc 7.0.1 `dist/sqlcipher.wasm`:
  `0c246610d7a14802d181f2b0f4d8118266cf4f4fe96b5622d1be3fc003bece33`
- emcc 7.0.1 `dist/sqlcipher.mjs`:
  `0e1f3df37d386584325e5ae2fb2026c090a08559db013400c75c17b91218d1b5`

Die einmalige Wiederholung ist eine zweite echte Entropieanforderung und
kein Fallback auf schwache Zufallswerte. Ein Test, der erst den zweiten
Zufallsaufruf fehlschlagen lassen sollte, traf während der einmaligen
Initialisierung keinen solchen Aufruf und ist daher kein Nachweis für
einen späteren Fehlerpfad.

## Lifecycle-Ursache und isolierter Schutz

SQLite setzt in `sqlite3Initialize()` `sqlite3GlobalConfig.isInit = 1`,
bevor `SQLITE_EXTRA_INIT` (SQLCipher) ausgeführt wird. Wenn SQLCipher-
Initialisierung anschließend fehlschlägt, liefert die erste Öffnung
einen Fehler, aber SQLite setzt `isInit` nicht zurück. Ein weiterer
`sqlite3_initialize()`-Aufruf überspringt deshalb die SQLCipher-
Initialisierung. SQLCipher meldet dann beim Key-Anwenden
`sqlcipher not initialized`.

Vor Anwendung des Wrapper-Guards bestätigt der Probe-Test ein
sicherheitsrelevantes Folgeergebnis:

1. Nach dem persistenten Fehler liefert ein erneutes `sqlite.open()` auf
   derselben Modulinstanz ohne Schlüssel trotzdem einen DB-Handle.
2. Ein `CREATE TABLE` auf diesem Handle gelingt; die geschlossene
   8192-Byte-Datei beginnt mit `SQLite format 3\0` und ist unverschlüsselt.
3. Das spätere Anwenden des Schlüssels schlägt fehl. Eine frische
   Modulinstanz funktioniert hingegen verschlüsselt.

**Daraus folgt: Eine Modulinstanz, deren erste SQLCipher-Initialisierung
fehlgeschlagen ist, darf nicht ungeprüft wiederverwendet werden.** Sie muss
verworfen oder auf Wrapper-Ebene fail-closed gesperrt werden. Der
kontrollierte OpenSSL-Fehlerpfad behebt die JS-Ausnahme, aber nicht den
SQLite-/SQLCipher-Lebenszyklusfehler selbst. Ein zusätzlicher, isolierter Wrapper-Patch
[`sqlite-api-failclosed-after-open-error.patch`](../patches/sqlite-api-failclosed-after-open-error.patch)
markiert die Instanz nach einem Open-Fehler ohne DB-Pointer oder einer
Ausnahme aus `_sqlite3_open()` als unbrauchbar. Folgeaufrufe über die
ESM- und CJS-Wrapper werden explizit abgewiesen; erst eine frische WASM-
Instanz darf wieder öffnen. Bei einem Fehler mit vorhandenem DB-Pointer
schließt der Wrapper den partiellen Handle und prüft den Rückgabecode.
Schlägt das Setzen eines Schlüssels nach erfolgreichem Open fehl, wird der
Handle geschlossen, ohne die funktionsfähige Modulinstanz zu sperren.

Mit dem Patch wurden persistente Fehler über beide Wrapper getestet:
derselbe Modulzustand wird vor einem zweiten C-Aufruf abgewiesen, es
entsteht keine Folge-Datenbankdatei, und eine frische Instanz erzeugt eine
verschlüsselte Datenbank. Das ist eine fail-closed-Verbesserung am
isolierten JS-Wrapper, keine Reparatur des globalen SQLite-Initialisierungs-
zustands. Direkte Nutzung der rohen Emscripten-Funktionen umgeht diesen
Wrapper-Schutz; die bestehende SpiderBasic-/Vendor-Integration ist
unverändert und muss vor einer Freigabe separat abgesichert werden.

Die SQLCipher-Fehlerbereinigung gibt Private-Heap, Shield-Maske,
statische Mutexes und den Providerkontext frei. Der registrierte
Standardprovider bleibt nach erfolgreicher Registrierung erhalten; eine
vollständige Ressourcenbereinigung über alle Fehlerstadien ist durch
Pointer- und Heapgrößenbeobachtung allein nicht belegt. Bei der rohen
JavaScript-Ausnahme wird der C-Fehlerpfad übersprungen.

Ein isolierter Versuch, `_sqlite3_shutdown` zu exportieren und nach dem
Fehler aufzurufen, lieferte zwar Rückgabecode 0; das anschließende Öffnen
derselben Instanz endete jedoch in Emscripten mit
`RuntimeError: null function or function signature mismatch`. Der Versuch
wurde verworfen; der finale Build exportiert `sqlite3_shutdown` nicht.

## Build und Nachweise

Der gepatchte OpenSSL-/SQLCipher-Build mit Emscripten 4.0.12 war
erfolgreich. Das finale WASM hat SHA-256
`353cb386afd85f5add4fffdbec9063871d1a9507220b49747c48235c80cc9740`;
das ESM-Modul hat SHA-256
`d4aa9acf53367466fb8ed0bd90bd4519e3123e02e698b542057204aa6871db75`.
Der Build meldet weiterhin die vorhandene Deprecation-Warnung zu
`allocateUTF8`; sie ist nicht Teil dieses Fixes.

Reproduzierungsprotokolle:

- [`entropy-unpatched-first-persistent-final.log`](../build-logs/entropy-unpatched-first-persistent-final.log)
- [`entropy-patched-first-persistent-final.log`](../build-logs/entropy-patched-first-persistent-final.log)
- [`entropy-patched-one-shot.log`](../build-logs/entropy-patched-one-shot.log)
- [`entropy-patched-shutdown-recovery.log`](../build-logs/entropy-patched-shutdown-recovery.log) – verworfener Lifecycle-Reset-Versuch
- [`sqlcipher-entropy-baseline-rebuild.log`](../build-logs/sqlcipher-entropy-baseline-rebuild.log)

Die ESM- und CJS-Wrapper wurden in Node geprüft; der Browser-Probe nutzt
den ESM-Wrapper. Ein manueller SpiderBasic-IDE-Lauf und eine vollständige
Regression der integrierten Anwendung wurden nicht durchgeführt. Der
Emscripten-7.0.1-Upstream-Test bleibt bei 5/6: der Unit-Test erwartet
`SQL.calledRun`.
Im emcc-4-Checkout fehlt `test/cross-platform-db-test.cjs`, sodass diese
Testgruppe dort nicht startbar ist. Keine Testerwartung wurde angepasst.

Nicht nachgewiesen sind eine vollständige Allocator-/Ressourceninstrumentierung
und die Absicherung direkter Zugriffe auf rohe Emscripten-Funktionen. Der
Guard existiert nur im isolierten JS-Wrapper; die bestehende SpiderBasic-
und Vendor-Integration blieb absichtlich unverändert. Damit ist die
isolierte Analyse abgeschlossen, aber Integration, vollständige Regression
und Produktionsfreigabe bleiben blockiert.
