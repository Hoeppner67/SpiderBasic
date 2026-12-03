# Browser und Offline-Betrieb

Service Worker und Cache Storage benötigen einen sicheren Kontext, üblicherweise HTTPS oder localhost. Der Installationsprompt und die Darstellung installierter Anwendungen hängen vom Browser und dessen Einstellungen ab; ein fehlendes `beforeinstallprompt` ist kein Nachweis, dass eine manuelle Installation unmöglich ist.

Ein Browser kann online melden, obwohl ein Ziel nicht erreichbar ist. Offline-Fähigkeit ist nur nach vollständigem Offline-Neustart und Ausführen der relevanten App-Funktionen nachgewiesen. Ein erfolgreicher HTML-Abruf allein genügt nicht.

Die dokumentierten Phase-6-Browsertests wurden in einem isolierten Edge-Prozess ausgeführt. Sie sind keine allgemeine Freigabe für weitere Browserversionen oder Plattformen; tatsächliche Installation, Speicherknappheit und Teile der GUI-/IDE-Abnahme sind offen. Details: [Phase-6-Testbericht](Phase06_TestReport.md).
