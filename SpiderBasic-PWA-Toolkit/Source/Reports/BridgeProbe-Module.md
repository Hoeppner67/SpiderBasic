# SpiderBasic-Testmodul BridgeProbe

Lizenz: [SBML 1.0](../../LICENSE); [deutsche Übersetzung](../../LICENSE-DE.md) informativ, [Drittanbieterhinweise](../../THIRD-PARTY-NOTICES.md).

`BridgeProbe` ist ein internes Phase-0-Testmodul in `Tests/Phase00/BridgeProbe.sb`, das nur im Quellpaket mitgeliefert wird. Es benötigt SpiderBasic 4.00 und die zugehörige lokale Test-Bridge `Tests/Phase00/bridge.js` im HTML-Testaufbau. Es ist kein allgemeines PWA-API und nicht für produktive Anwendungen vorgesehen.

## Number

`BridgeProbe::Number(Value.i)` übergibt die Zahl `Value` an `window.Phase00Bridge.number` und liefert deren numerisches Ergebnis.

## Text

`BridgeProbe::Text(Value.s)` übergibt den String `Value` an `window.Phase00Bridge.text` und liefert den Ergebnisstring.

## StartAsync

`BridgeProbe::StartAsync()` startet die asynchrone Testaktion in der JavaScript-Bridge. Keine Parameter; es gibt keinen dokumentierten nutzbaren Rückgabewert. Der Abschluss wird später über die Ereigniswarteschlange geprüft.

## NextEvent

`BridgeProbe::NextEvent()` entnimmt das nächste Ereignis aus der Bridge und liefert dessen numerischen Wert. Keine Parameter; `0` bedeutet, dass beim Abruf kein Ereignis vorliegt. Die Probe wertet den Rückgabewert im Timer aus.

Das Modul deklariert keine eigenen öffentlichen Konstanten oder Ereigniskonstanten. Das vollständige kompilierbare Beispiel ist die Testdatei selbst; die Browserergebnisse stehen im [Phase-6-Bericht](Phase06_TestReport.md).
