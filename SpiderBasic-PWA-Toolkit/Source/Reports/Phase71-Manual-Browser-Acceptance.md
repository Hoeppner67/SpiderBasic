# Phase 7.1e – Abschluss der manuellen Browserabnahme

Stand: Version 0.7.0. **Phase 7.1: PASS.** Der Benutzer hat alle sieben
manuellen Browserprüfblöcke ausdrücklich als bestanden bestätigt (7/7 PASS).
Die Anweisungen unten bleiben als reproduzierbare Prüfreferenz erhalten; die
bestandenen Prüfungen werden nicht wiederholt.

## Tatsächlich benutzerbestätigte Ergebnisse

| Block | Prüfbereich | Ergebnis |
|---|---|---|
| A | DirtyGuard und `ReloadPage()` | PASS – vom Benutzer manuell durchgeführt und bestätigt |
| B | PWA-Installation und Standalone | PASS – vom Benutzer manuell durchgeführt und bestätigt |
| C | Offline-Neustart und Datenpersistenz | PASS – vom Benutzer manuell durchgeführt und bestätigt |
| D | Erfolgreiche Aktualisierung | PASS – vom Benutzer manuell durchgeführt und bestätigt |
| E | Fehlgeschlagene Aktualisierung | PASS – vom Benutzer manuell durchgeführt und bestätigt |
| F | DirtyGuard und Aktualisierung | PASS – vom Benutzer manuell durchgeführt und bestätigt |
| G | Mehrere Anwendungsinstanzen | PASS – vom Benutzer manuell durchgeführt und bestätigt |
| **Gesamt** | **Manuelle Browserabnahme** | **7/7 PASS** |

Es wurden keine zusätzlichen Beobachtungen, Messwerte oder detaillierten
Einzelergebnisse über die oben aufgeführten Benutzerergebnisse hinaus
mitgeteilt. Die leeren Ergebnisfelder in den folgenden Prüfschritten sind
nur für eventuelle künftige Wiederholungen vorgesehen; sie bedeuten nicht,
dass die hier zusammengefasste Abnahme offen wäre.

## Testanwendung und Testumgebung

- SpiderBasic-Quelle:
  `C:\Users\Thors\Documents\Entwicklung\SpiderBasic\SpiderBasic-PWA-Toolkit\Source\Tests\Phase71-ManualAcceptance.sb`
- Buildskript:
  `C:\Users\Thors\Documents\Entwicklung\SpiderBasic\SpiderBasic-PWA-Toolkit\Source\Tests\Build-Phase71-ManualAcceptance.ps1`
- Testwurzel:
  `C:\Users\Thors\AppData\Local\Temp\PWA-Phase71a-Status-8cd0722a251a472b9b6c6462fadb0920`
- 1.0.0: `PWA-Export`
- Gültige Aktualisierung 1.0.1: `PWA-Export-101`
- Fehlerhafter Kandidat 1.0.2: `PWA-Export-Failed` (enthält absichtlich keine `app.js`)
- Gültiger Wiederherstellungskandidat 1.0.2: `PWA-Export-Recovery`
- Testserver:
  `C:\Users\Thors\Documents\Entwicklung\SpiderBasic\SpiderBasic-PWA-Toolkit\Source\Tests\Phase71-Control-TestServer.ps1`
- Isoliertes Edge-Profil:
  `C:\Users\Thors\AppData\Local\Temp\PWA-Phase71-09898aa559f64914a395003ba864c9cc\EdgeProfile`
- Edge:
  `C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe`

Alle vier Exporte verwenden Toolkit 0.7.0, dieselbe App-Kennung, Origin und
denselben Scope. Der Wiederherstellungskandidat ist Version 1.0.2. Der
Fehlerkandidat verwendet denselben Worker wie Recovery, aber ohne `app.js`;
seine Installation muss daher fehlschlagen, während 1.0.0 aktiv bleibt.
Die Testdaten sind synthetisch und werden originbezogen in `localStorage`
gespeichert.

Nur das oben genannte isolierte Profil verwenden. Die Testschritte bedienen
Edge und mögliche native Dialoge manuell; es gibt keine Browserkonsolen-
Eingaben und keine GUI-Automatisierung.

## Start und Browser

In PowerShell starten. Das Skript wählt einen aktuell freien Loopback-Port,
setzt Version 1.0.0 und gibt die tatsächliche URL aus:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "C:\Users\Thors\Documents\Entwicklung\SpiderBasic\SpiderBasic-PWA-Toolkit\Source\Tests\Phase71-Control-TestServer.ps1" -Action Start
```

Die zuletzt geprüfte URL war `http://127.0.0.1:50615/index.html`; ein neuer
Start kann einen anderen Port wählen. Die gültige URL und das isolierte
Browserprofil so öffnen:

```powershell
$m = Get-Content -LiteralPath 'C:\Users\Thors\AppData\Local\Temp\PWA-Phase71a-Status-8cd0722a251a472b9b6c6462fadb0920\.phase71-server.json' -Raw | ConvertFrom-Json
$url = "http://127.0.0.1:$($m.port)/index.html"
& 'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe' '--no-first-run' '--no-default-browser-check' '--user-data-dir=C:\Users\Thors\AppData\Local\Temp\PWA-Phase71-09898aa559f64914a395003ba864c9cc\EdgeProfile' $url
```

Eine laufende Serverinstanz behält dieselbe Origin beim Umschalten der
Versionen. Block E benötigt eine frische 1.0.0-Ausgangsinstanz auf einer
anderen Origin. Dafür den Server beenden und neu starten; falls der
zufällig ausgewählte Port derselbe ist, nochmals kontrolliert beenden und
starten, bis die Origin eine andere Portnummer hat. Der Versionswechsel
innerhalb eines Blocks ändert den Port nie.

## Tatsächlich vorhandene Bedienelemente

Nach „PWA initialized“ zeigt die SpiderBasic-Oberfläche:

- **PWA status** mit Toolkit-, Anwendungs-, Builder- und Cache-Version,
  Unterstützung, Online- und Offline-Bereitschaft, Installation,
  Display-Modus, Update und letztem Fehler; **Refresh status**.
- **Synthetic test data** mit Eingabefeld, **Save data**, **Load data**,
  Anzeige gespeicherter Werte und **Unsaved changes**.
- **DirtyGuard and reload** mit **Enable guard**, **Disable guard**,
  Zustandsanzeige und **Reload page**.
- **Installation** mit Status und **Install through PWA API**.
- **Application update** mit **Check for update** und
  **Apply available update**.
- **Public PWA event log** mit Initialisierungs-, Installations-, Update-
  und Fehlerereignissen.

## A – DirtyGuard und ReloadPage()

1. In **Synthetic test data** `phase71-baseline-A` eingeben und **Save data**
   drücken. Die Anzeige muss „Unsaved changes: NO“ und einen gespeicherten
   Wert melden.
2. Den Text zu `phase71-unsaved-A` ändern. Die Anzeige muss
   „Unsaved changes: YES“ melden. **Enable guard** drücken und prüfen, dass
   „DirtyGuard active: 1“ angezeigt wird.
3. **Reload page** drücken. Falls Edge den `beforeunload`-Dialog zeigt,
   **Abbrechen** wählen. Prüfen, dass `phase71-unsaved-A` noch im Eingabefeld
   steht und der Guard aktiv bleibt.
4. **Reload page** erneut drücken und den Dialog bestätigen. Nach dem Laden
   **Load data** drücken. Erwartet wird der gespeicherte Basiswert
   `phase71-baseline-A`, nicht die ungespeicherte Änderung.
5. **Disable guard** drücken und „DirtyGuard active: 0“ prüfen.

Edge kann `beforeunload`-Dialoge abhängig von Browserzustand und
Nutzerinteraktion unterdrücken. Falls kein Dialog erscheint, Ergebnis und
Browserverhalten notieren; ungespeicherte Änderungen nicht als geschützt
bewerten, wenn Abbrechen nicht tatsächlich geprüft werden konnte.

**Ergebnis:** Status (PASS / FAIL / BLOCKED / NOT TESTED): ______  
**Beobachtung / gespeicherter und ungespeicherter Wert / Dialog:** __________

## B – PWA-Installation und Standalone

1. In **Installation** den angezeigten Installationsstatus prüfen. Im
   geprüften Browser wurde ein Installationsangebot erkannt.
2. **Install through PWA API** drücken und den nativen Edge-Dialog manuell
   annehmen oder ablehnen. Ergebnis und Ereignis im **Public PWA event log**
   notieren.
3. Wenn kein programmatisches Angebot vorliegt, die Installationsfunktion
   im Edge-Menü verwenden, sofern Edge sie anbietet. Keine Installation
   außerhalb des isolierten Profils durchführen.
4. Die installierte App über ihren Edge-Apps-Eintrag starten. Im Bereich
   **PWA status** muss **Display mode: Standalone** (oder ein vom Browser
   gemeldeter äquivalenter App-Modus) stehen.
5. Das App-Fenster schließen und erneut über denselben installierten
   Eintrag öffnen. Version und Modus erneut prüfen.

**Erwartung:** Die installierte Anwendung startet und meldet den
Standalone-Modus. Kein Installationsdialog wird automatisiert bedient.

**Ergebnis:** Status (PASS / FAIL / BLOCKED / NOT TESTED): ______  
**Installationsweg / Modus / erneuter Start / Ereignis:** ___________________

## C – Offline-Neustart und Datenpersistenz

1. In **Synthetic test data** `phase71-offline-C` eingeben, **Save data**
   drücken und den gespeicherten Status prüfen. Im **PWA status** muss
   **Offline ready: 1** erscheinen.
2. In einem zweiten PowerShell-Fenster ausschließlich die Test-Origin
   unterbrechen:

   ```powershell
   powershell.exe -NoProfile -ExecutionPolicy Bypass -File "C:\Users\Thors\Documents\Entwicklung\SpiderBasic\SpiderBasic-PWA-Toolkit\Source\Tests\Phase71-Control-TestServer.ps1" -Action Offline
   ```

3. Alle Fenster der installierten Test-App schließen und die App über den
   installierten Edge-Apps-Eintrag erneut starten.
4. **Load data** drücken. Erwartet wird `phase71-offline-C`; die App muss aus
   dem Service-Worker-Cache starten und gespeicherte Testdaten anzeigen.
5. Den Server wiederherstellen:

   ```powershell
   powershell.exe -NoProfile -ExecutionPolicy Bypass -File "C:\Users\Thors\Documents\Entwicklung\SpiderBasic\SpiderBasic-PWA-Toolkit\Source\Tests\Phase71-Control-TestServer.ps1" -Action Online
   ```

Dieser Mechanismus verwirft ausschließlich Antworten der lokalen Test-Origin.
Er ändert weder globale Netzwerkeinstellungen noch den tatsächlichen
Netzwerkzustand; `Online` kann deshalb weiterhin `1` bleiben. Das ist ein
sicherer Origin-Ausfalltest, kein vollständiger Netzwerk-Offline-Test.

**Ergebnis:** Status (PASS / FAIL / BLOCKED / NOT TESTED): ______  
**Offline-Start / gespeicherter Wert / Online-Wiederherstellung:** __________

## D – Erfolgreiche Aktualisierung 1.0.0 → 1.0.1

1. Auf einer frischen Serverinstanz 1.0.0 öffnen. In **Synthetic test data**
   `phase71-update-D` eingeben und **Save data** drücken.
2. In PowerShell 1.0.1 auf derselben Origin bereitstellen:

   ```powershell
   powershell.exe -NoProfile -ExecutionPolicy Bypass -File "C:\Users\Thors\Documents\Entwicklung\SpiderBasic\SpiderBasic-PWA-Toolkit\Source\Tests\Phase71-Control-TestServer.ps1" -Action SetVersion -Version 101
   ```

3. In der Anwendung **Check for update** drücken. Auf „Update available“
   und das entsprechende Ereignis warten.
4. **Apply available update** drücken. Nach dem Neuladen muss **Application
   version: 1.0.1** stehen; die Cache-Version muss der neuen Version
   entsprechen.
5. **Load data** drücken und `phase71-update-D` prüfen. Für den Offline-
   Bereitschaftstest Block C verwenden, ohne die Origin zu wechseln.

**Ergebnis:** Status (PASS / FAIL / BLOCKED / NOT TESTED): ______  
**Origin / Update-Ereignis / neue Version / Daten / Cache-Version:** ________

## E – Fehlgeschlagene Aktualisierung und Wiederherstellung

Dieser Block braucht eine frische Origin mit aktiver Version 1.0.0. Falls
Block D bereits auf dieser Origin aktualisiert wurde, den Server beenden und
mit einer anderen dynamischen Portnummer neu starten. Synthetische Daten
erneut speichern; LocalStorage ist originbezogen.

1. `phase71-failure-E` eingeben und **Save data** drücken. Status muss
   **Application version: 1.0.0** anzeigen.
2. Den fehlerhaften Kandidaten bereitstellen:

   ```powershell
   powershell.exe -NoProfile -ExecutionPolicy Bypass -File "C:\Users\Thors\Documents\Entwicklung\SpiderBasic\SpiderBasic-PWA-Toolkit\Source\Tests\Phase71-Control-TestServer.ps1" -Action SetVersion -Version failed
   ```

3. **Check for update** drücken. Den tatsächlich angezeigten Update- oder
   Fehlerstatus und das Ereignisprotokoll notieren. Der Kandidat hat absichtlich
   keine `app.js`; der Update-Installationsversuch muss scheitern.
   **Application version: 1.0.0** muss aktiv bleiben. **Load data** muss
   `phase71-failure-E` laden.
4. Wenn der aktive/wartende Worker nicht eindeutig aus der App-Anzeige
   hervorgeht, Edge DevTools manuell öffnen und **Application > Service
   Workers** verwenden; keine Eingaben in der Console vornehmen.
5. Den gültigen Wiederherstellungskandidaten bereitstellen:

   ```powershell
   powershell.exe -NoProfile -ExecutionPolicy Bypass -File "C:\Users\Thors\Documents\Entwicklung\SpiderBasic\SpiderBasic-PWA-Toolkit\Source\Tests\Phase71-Control-TestServer.ps1" -Action SetVersion -Version recovery
   ```

6. **Check for update** erneut drücken. Die gültige Version 1.0.2 muss als
   neue Aktualisierung erkannt werden. **Apply available update** drücken.
   Nach dem Neuladen müssen Version 1.0.2 und nach **Load data** der Wert
   `phase71-failure-E` erscheinen.

Der Fehler- und Recovery-Kandidat verwenden denselben 1.0.2-Worker. Die
Wiederherstellung wird gegenüber dem aktiven 1.0.0-Worker erkannt; der zuvor
fehlgeschlagene Kandidat durfte den aktiven Worker nicht ersetzen.

**Ergebnis:** Status (PASS / FAIL / BLOCKED / NOT TESTED): ______  
**Fehlerstatus / aktiver Worker / Recovery-Erkennung / Version / Daten:** ____

## F – DirtyGuard und Aktualisierung

1. Eine frische 1.0.0-Origin verwenden. `phase71-dirty-F` speichern, danach
   den Eingabetext zu `phase71-unsaved-F` ändern.
2. **Enable guard** drücken und „DirtyGuard active: 1“ prüfen.
3. Auf derselben Origin 1.0.1 bereitstellen, dann **Check for update** und
   **Apply available update** drücken.
4. Falls Edge einen `beforeunload`-Dialog zeigt, **Abbrechen** wählen und
   prüfen, ob `phase71-unsaved-F` im alten Dokument erhalten bleibt.
   Danach in Edge DevTools **Application > Service Workers** den aktiven
   und wartenden Worker manuell ansehen. Keine Console-Eingabe verwenden.
5. Beachten: Ein abgebrochener Seiten-Reload macht eine bereits aktivierte
   neue Service-Worker-Version nicht rückgängig. Den Guard mit
   **Disable guard** deaktivieren und **Check for update** beziehungsweise
   **Apply available update** erneut anfordern, soweit ein Update noch
   wartet. Nach dem Neuladen Version und mit **Load data** den gespeicherten
   Basiswert prüfen.

Wenn der Browser den Dialog unterdrückt, Abbruch und Zustand nicht als
bestanden werten.

**Ergebnis:** Status (PASS / FAIL / BLOCKED / NOT TESTED): ______  
**Dialog / Eingabeerhalt / aktiver und wartender Worker / Version:** ________

## G – Mehrere Anwendungsinstanzen

1. Eine frische 1.0.0-Origin in zwei Tabs oder Fenstern desselben isolierten
   Edge-Profils öffnen. `phase71-multi-G` speichern.
2. 1.0.1 auf derselben Origin bereitstellen:

   ```powershell
   powershell.exe -NoProfile -ExecutionPolicy Bypass -File "C:\Users\Thors\Documents\Entwicklung\SpiderBasic\SpiderBasic-PWA-Toolkit\Source\Tests\Phase71-Control-TestServer.ps1" -Action SetVersion -Version 101
   ```

3. In einer Instanz **Check for update** und **Apply available update**
   drücken. Solange die zweite Instanz offen ist, muss die Übernahme mit
   `MULTIPLE_CLIENTS` abgelehnt werden. Den angezeigten letzten Fehler und
   das **Public PWA event log** prüfen.
4. Die zweite Instanz schließen und in der verbleibenden Instanz erneut
   **Check for update** und **Apply available update** verwenden. Version
   1.0.1 und über **Load data** `phase71-multi-G` prüfen.

**Erwartung:** Die zweite Instanz verhindert zunächst die Aktualisierung;
nachdem sie geschlossen wurde, ist die Übernahme möglich.

**Ergebnis:** Status (PASS / FAIL / BLOCKED / NOT TESTED): ______  
**Instanzen / `MULTIPLE_CLIENTS` / neue Version / gespeicherte Daten:** ____

## Speicherquotenprüfung – genehmigte Zurückstellung

- Controlled storage failure simulations: **PASS**
- Real Origin quota exhaustion test: **NOT TESTED**
- Deferral for version 1.0.0: **USER APPROVED**
- Release blocker: **RESOLVED BY APPROVED DEFERRAL**

Der Benutzer hat ausdrücklich genehmigt: „Ich genehmige die Zurückstellung
der tatsächlichen Origin-Speicherquotenprüfung für Version 1.0.0, sofern die
kontrollierten Speicherfehlersimulationen vollständig bestanden wurden. Die
reale Prüfung bleibt als NOT TESTED dokumentiert.“ Die reale Quotenprüfung
wird nicht als PASS ausgewiesen.

## Testserver kontrolliert beenden

Nur den vom Hilfsskript gestarteten Testserver beenden:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "C:\Users\Thors\Documents\Entwicklung\SpiderBasic\SpiderBasic-PWA-Toolkit\Source\Tests\Phase71-Control-TestServer.ps1" -Action Stop
```

Das Skript verifiziert PID, Scriptpfad und Run-ID und beendet ausschließlich
den eigenen Server. Es ändert keine systemweiten Portreservierungen und
beendet keine fremden Prozesse.

## Ergebnisrückgabe

```text
Block A – Status / Ergebnis:
Block B – Status / Ergebnis:
Block C – Status / Ergebnis:
Block D – Status / Ergebnis:
Block E – Status / Ergebnis:
Block F – Status / Ergebnis:
Block G – Status / Ergebnis:
Speicherquoten-Entscheidung – genehmigt / nicht genehmigt / offen:
Edge-Version / Datum:
Fehlermeldungen oder Beobachtungen:
```

SB-001 bleibt `OPEN – RISK ACCEPTED WITH RESTRICTIONS`; die Risikoakzeptanz
gilt ausschließlich für vertrauenswürdige lokale Entwicklungsverzeichnisse.
Phase 7.1 PASS stellt keine allgemeine Veröffentlichungsfreigabe dar.
