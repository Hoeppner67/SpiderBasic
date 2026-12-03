# Bibliotheksbewertung

> **Aktueller SecureSQLite-Paketstand:** Die frühe Evaluation unten beschreibt
> das vendorte npm-Einstiegspaket 1.4.0. Das Phase-0.9-RC-Paket verwendet
> stattdessen den separaten, getesteten SQLCipher-4.20.0-/SQLite-3.54.1-
> Browserbuild mit OpenSSL 3.5.9. Aktuelle Herkunft und Sicherheitsbewertung:
> [Dependencies](SQLCipher_Dependencies.md) und
> [Security assessment](SQLCipher_SecurityAssessment.md).

## Auswahl

Verwendet wird `@7mind.io/sqlcipher-wasm` **1.4.0**, die am 19.10.2026
veröffentlichte aktuelle npm-Version (Stand 25.11.2026). Der Wrapper ist MIT
lizenziert und liefert einen Browser-ESM-Build sowie einen Node.js-CJS-Build.
Die npm-Paketintegrität ist im `package-lock.json` festgeschrieben.

Im geprüften Material fand sich keine weitere fertige Browser-JavaScript-
Portierung, die bereits SQLCipher 4.20.0 ausliefert. Der offizielle SQLCipher-
Quellcode ist eine mögliche Basis für einen eigenen Emscripten-Build, aber
kein direkt einbindbares Browserpaket mit dieser API. Ein Wechsel zu
`@sqlite.org/sqlite-wasm` wäre keine gleichwertige Alternative, da SQLite
WASM allein die integrierte SQLCipher-Verschlüsselung nicht mitbringt.

Wichtig: Die aktuelle Portierungsversion ist **nicht** gleichbedeutend mit der
aktuellen SQLCipher-Kernversion. Der unveränderte veröffentlichte Build meldet
zur Laufzeit SQLCipher **4.9.0 community**, SQLite **3.49.2** und OpenSSL
**3.3.2**. SQLCipher 4.20.0 ist seit 27.10.2026 verfügbar und basiert auf
SQLite 3.54.1. Ein fertiges 7mind-WASM-Artefakt mit diesem aktuellen Kern wurde
nicht gefunden. Das lokale Werkzeugset enthält weder Nix noch Emscripten und
keine konfigurierte WSL-Distribution; ein aktualisierter eigener Build konnte
hier nicht reproduzierbar erstellt und getestet werden. Daher wird kein
modifiziertes, ungeprüftes WASM-Binary als „aktuell“ ausgegeben.

## Erste Ergebnisse

Der Node.js-Smoke-Test wurde lokal gegen die vendorte Browser-/WASM-Distribution
ausgeführt. Er bestand für Initialisierung, SQLCipher-/SQLite-Version, echte
Parameterbindung, typisierte Ergebnisse, Emoji, NULL, exakte 64-Bit-Integer,
BLOB, Transaktionen, verschlüsselten MEMFS-Export/Import, falsches/fehlendes
Passwort und 256-Bit-Rohschlüssel. Ein manipuliertes Seitenbyte wurde beim
authentifizierten Datenbankzugriff abgewiesen.

Diese Ergebnisse sind **Node.js-Tests**. Ein korrigierter manueller Edge-Lauf
am 25.11.2026 meldete 16 von 16 ausgeführten Prüfungen bestanden. Der
zusätzlich übermittelte Bericht bestätigt den Dateiimport nach vollständigem
Seitenneuladen. Die Testseite weist Ergebnisse erst nach tatsächlicher
Ausführung aus. Ein späterer automatisierter Headless-Edge-Lauf bestand 18
erweiterte Kernprüfungen, einschließlich Journal-/WAL- und wiederholter
Dateirundläufe; manuelle Dateiaktionen gehörten nicht zu diesem Lauf.

## Risiken und Entscheidung

- Gegenüber SQL.js ohne eigene Verschlüsselung bietet SQLCipher integrierte
  Seitenverschlüsselung und Seitenintegrität. Die Portierung benötigt aber
  weiterhin eine sichere Schlüssel- und Persistenzarchitektur.
- Gegenüber der vorhandenen SQL.js-Anbindung fehlen unter anderem öffentlich
  wiederverwendbare Statement-Handles sowie BLOB- und BigInt-Bindung; außerdem
  fallen ein zusätzlicher OpenSSL-/SQLCipher-Wartungsaufwand und ein
  veralteter Kern in der untersuchten Portierung an.
- SQLite 3.49.2 liegt vor der Fehlerbehebung für CVE-2026-119591 (Stack-
  Erschöpfung/Prozessabsturz; behoben ab SQLite 3.54.0). Das Risiko hängt davon
  ab, ob nicht vertrauenswürdige SQL-Anweisungen oder entsprechend präparierte
  Datenbanken verarbeitet werden. Dieser Versionsstand ist kein geeigneter
  Produktionsstand.
- OpenSSL 3.3.2 ist der tatsächlich eingebundene Providerstand. Die Version
  liegt hinter den aktuellen OpenSSL-3.3-Wartungsupdates; die Anwendbarkeit
  einzelner OpenSSL-Advisories auf das gelinkte `libcrypto` ist separat zu
  prüfen.
- Die Portierung pinnt ihre Build-Eingaben reproduzierbar in Nix, jedoch wurde
  die npm-Provenienz nicht unabhängig gegen einen neu erstellten Build
  abgeglichen.
- MEMFS ist nur sitzungs-/seitenlebensdauerbeständig. Persistenz und
  Wiederherstellung nach Reload erfordern hier manuellen verschlüsselten
  Datei-Export und -Import.

**Abschlussbewertung der Evaluation:** bedingt für isolierte technische
Evaluation geeignet; für produktive Nutzung derzeit nicht freigegeben. Vor
einer Produktionsfreigabe sind ein reproduzierbarer Build mit gepflegtem
SQLCipher-/SQLite- und OpenSSL-Stand, eine erneute Sicherheitsbewertung und
Browservalidierung erforderlich.

## Quellen

- [npm-Paket und Versionen](https://registry.npmjs.org/@7mind.io%2fsqlcipher-wasm)
- [Portierung v1.4.0](https://github.com/7mind/sqlcipher-wasm/tree/v1.4.0)
- [SQLCipher 4.20.0 Release](https://www.zetetic.net/blog/2026/10/27/sqlcipher-4.20.0-release/)
- [SQLCipher API](https://www.zetetic.net/sqlcipher/sqlcipher-api/)
- [SQLite Releasehistorie](https://www.sqlite.org/changes.html)
- [OpenSSL 3.3 Sicherheitsmeldungen](https://openssl-library.org/news/vulnerabilities-3.3/)
