# Phase 0.4.S.2 – Build- und Prüfstand

Stand 25.11.2026. **In Arbeit; keine Produktionsfreigabe.** Nach der
Freigabe wurden eine isolierte Buildumgebung, historische Referenz-Builds
und getrennte Update-Experimente erstellt. Die vorhandenen Vendor-Dateien und
die öffentliche SpiderBasic-Schnittstelle wurden nicht ersetzt.

## Installation

- Ubuntu 24.04.5 LTS ist als `Ubuntu-24.04` unter WSL2 installiert und
  startet; Linux-Werkzeuge einschließlich Git, curl, xz und zip sind
  vorhanden. Die Windows-Ausführungsrichtlinie wurde nicht geändert.
- Das lokale Linux-Konto `sqlcipher-build` wurde für den Build mit
  Heimatverzeichnis und ohne Passwort oder sudo-Rechte angelegt. Der WSL-
  **Standardbenutzer ist derzeit root**; ein übliches persönliches
  Linux-Benutzerkonto wurde nicht eingerichtet. Nix wird bewusst mit
  `wsl.exe --distribution Ubuntu-24.04 --user sqlcipher-build` ausgeführt.
- Nix 2.36.0 ist als Single-User-Installation im neuen Buildkonto
  installiert. Der offizielle versionsgebundene Installer hatte SHA-256
  `8388dfd4d3c3a0c2dc79f764d453eafcc244255f47c93c1958f4775af22f0353`
  und prüfte den von ihm heruntergeladenen Binary-Tarball. Der gesperrte
  Upstream-Flake lieferte Emscripten 4.0.12 und Node 24.11.1.
  Windows Node 24.18.0 wurde für die Projektregressionen verwendet.
- Die Arbeitskopien und Ausgaben liegen dauerhaft in der WSL-Distribution
  unter `\\wsl.localhost\Ubuntu-24.04\home\sqlcipher-build\`. Die folgenden
  Verzeichnisnamen sind dort direkt erreichbar; die Ausgabeordner sind
  isoliert und nicht die existierende Vendor-Struktur.

## Historische Reproduktion

Portierung `ecb5b2d977b302ba7a94bd0bd0868433a2fdb627`, SQLCipher 4.9.0,
SQLite 3.49.2, OpenSSL 3.3.2 und Emscripten 4.0.12. Zwei zunächst
unabhängige Arbeitskopien `sqlcipher-reference` und
`sqlcipher-reference-second` bauten erfolgreich. Der Upstream-Installer
lädt OpenSSL normalerweise ohne Hashprüfung; stattdessen wurde der
Tarball vorab geprüft und bereitgestellt:
SHA-256 `2e8a40b01979afe8be0bbfb3de5dc1c6709fedb46d6c89c10da114ab5fc3d281`.
GPG meldete eine gute Signatur mit dem von OpenSSL publizierten, inzwischen
abgelaufenen früheren Release-Schlüssel; dessen Identität wurde nicht
unabhängig außerhalb der Herstellerquellen bestätigt.

Die erste und zweite WASM-Datei unterschieden sich. Beide enthielten ihren
jeweiligen absoluten OpenSSL-Buildpfad. Danach wurden in zwei weiteren
Arbeitskopien `stable-reference-a` und `stable-reference-b` ein fester
virtueller OpenSSL-Prefix, `SOURCE_DATE_EPOCH=0`, `TZ=UTC` und `LC_ALL=C`
verwendet. Da die ursprünglichen ZIP-Dateien trotz identischer Inhalte
unterschiedliche Datei-Zeitstempel enthielten, normalisiert ein zusätzlicher
Patch Reihenfolge, Zeitstempel und ZIP-Extras.

| Ausgabe | SHA-256 beider normalisierter Builds |
|---|---|
| `sqlcipher.cjs` | `ae6ab919ebab0a6a11e3567fd83fa85c8935297ad5113fce6319136b67244f4e` |
| `sqlcipher.mjs` | `344ea06c9b1e14840096fa1eaffb1296e2095c5a8d9802f6415b5f5f6842b14d` |
| `sqlcipher.wasm` | `3c392537c92c609ab3b9306bdbaaf8b461f1bacc19c32021eb9025d990d3b74a` |
| `sqlcipher-wasm.zip` | `75e26874c525d4a5976e34911c5f0fee2f923229e4838c94f8e445b6b5a34981` |
| `libcrypto.a` | `0bf3fc846d95d6d1a4908189ee3761644891032c6e4d3444e438cce9aa00d062` |

Die ZIP-Integritätsprüfung bestand. Dies belegt Bytegleichheit **dieser
zwei Builds auf demselben Rechner mit gemeinsamem Nix-Store**, nicht
unabhängige Reproduzierbarkeit auf anderen Systemen. Nur `sqlcipher.cjs`
stimmt auch mit dem bestehenden Vendor-Hash überein; WASM und ESM stimmen
nicht byteweise mit dem ursprünglichen Paket überein. Der feste Prefix
ändert konfigurierte OpenSSL-Standardpfade; über die ausgeführten Tests
hinaus ist daraus keine vollständige Verhaltensgleichheit abzuleiten.

Die Patches [vollständige Logs](../patches/reference-full-logs.patch),
[stabiler Prefix](../patches/reference-stable-prefix.patch) und
[stabiles ZIP](../patches/reference-stable-zip.patch) betreffen nur die
isolierten Arbeitskopien. Für den nativen Test wurde dessen hartkodierter
`/tmp`-Dateipfad durch einen [eigenen Fixture-Pfad](../patches/reference-fixture-path.patch)
im Buildverzeichnis ersetzt, um keine fremde Datei zu überschreiben.
Ausführliche Protokolle und maschinenlesbare Browserergebnisse liegen in
[`build-logs`](../build-logs/).

## Aktualisierte Experimente

1. `sqlcipher-updated-experiment`: SQLCipher 4.20.0, SQLite 3.54.1,
   weiterhin OpenSSL 3.3.2 und Emscripten 4.0.12. SQLCipher wurde auf Commit
   `355d4db92d3404e71faa8088d071a71d767807f4` fixiert; eine eigene
   vertrauenswürdige Tag-Signaturprüfung steht aus. Der erste Build scheiterte,
   weil der Upstream-Patcher einen in 4.20.0 entfernten NSS-Quellabschnitt
   voraussetzt. Der gezielte [NSS-Patch](../patches/sqlcipher-420-missing-nss.patch)
   erlaubt nur dessen nachgewiesene Abwesenheit und danach gelang der Build.
2. `sqlcipher-openssl35-experiment`: SQLCipher 4.20.0, SQLite 3.54.1,
   OpenSSL 3.5.9 und Emscripten 4.0.12. Der
   [Versionspatch](../patches/openssl-359-experiment.patch) stellt nur den
   experimentellen OpenSSL-Stand um. Das Herstellerarchiv wurde per SHA-256
   `603f5602e2eef00d77fbd429d34dcd5822bb301757a1bc9cdb24c670f1eb859a`
   und per GPG-Signatur geprüft. Der Signaturschlüssel entspricht dem
   publizierten OpenSSL-Fingerprint; GPG meldet keine unabhängige
   Vertrauensbestätigung.

Die 3.5.9-Ausgabe `dist/sqlcipher.wasm` hat SHA-256
`0919458ddde6a93c9e57cb5e649d135032faafadf5649cddf8113367c4b3d89f`.
Die zum Prüfdatum bekannten OpenSSL-Advisories und das erst für den
01.12.2026 geplante Fixrelease sind in
[Versionen und Sicherheitslage](./SQLCipher_DependencyVersions.md)
dokumentiert. **3.5.9 ist hier ausschließlich ein Testkandidat.**

### Separater Emscripten-7.0.1-Versuch

Nach zusätzlicher ausdrücklicher Zustimmung wurde das offizielle emsdk-Tag
`7.0.1` geprüft, auf Commit `a7c808831a666cc903fedb906c171a718cd97341`
ausgecheckt und unter `sqlcipher-tools/emsdk` für den Buildbenutzer
installiert und aktiviert. Das SDK löst auf Emscripten-Releases-Stand
`9146b21a8350e85c9934cf570f7a6ceb7470623b` auf; `emcc --version`
meldet 7.0.1 (`ac0578743420bcbe9a4f77d0b6599c25f8d43702`). Der
Nix-Shell-Hook zeigt zunächst noch seinen historischen 4.0.12-Stand;
anschließend wurde in derselben Shell die separat installierte SDK-
Umgebung aktiviert und die tatsächliche 7.0.1-Version vor dem Build
protokolliert. Der `node`-Befehl der Nix-Shell meldete weiterhin 24.11.1;
`EMSDK_NODE` verwies auf das separat installierte Node 24.19.0.

Die beibehaltenen Downloads aus den im emsdk-Manifest angegebenen
HTTPS-Quellen haben folgende SHA-256-Werte:

- `node-v24.19.0-linux-x64.tar.xz`:
  `14b342e71204f811bde6153be8e04b62aef63c236fef92b55f9c83154b409647`.
  Der Wert entspricht der [Node-Release-Prüfsummenliste](https://nodejs.org/dist/v24.19.0/SHASUMS256.txt);
  deren Signatur wurde nicht unabhängig geprüft.
- `9146b21a8350e85c9934cf570f7a6ceb7470623b-wasm-binaries.tar.xz`:
  `aebab2ffa9b758d56db9e41adfacb0bf00f95800970c64f5e6a0ae7631066b5c`.
  Der Wert wurde lokal ermittelt; eine unabhängige Herstellerprüfsumme
  oder Signatur für dieses Archiv ist nicht nachgewiesen. Die SDK-
  Installation bestätigt daher noch keine vollständige Lieferkettenprüfung.

Im neuen Checkout `sqlcipher-emsdk701-experiment` wurden OpenSSL 3.5.9
und SQLCipher 4.20.0 mit Emscripten 7.0.1 gebaut. Der erste aufrufende
OpenSSL-Shellprozess endete **trotz erfolgreichem Build** mit Exitcode
127 durch ein abschließendes CR-Zeichen im übergebenen Shelltext; der
anschließende SQLCipher-Build prüfte `libcrypto.a` und verwendete es
erfolgreich. Das SQLCipher-Skript meldete eine Deprecation-Warnung zu
`allocateUTF8`. Das Ergebnis-WASM hat SHA-256
`1c92268b4be6a454fdbb37882c0f2bf087dd43bebd23638cbb65d73aae333400`;
ein zweiter identischer Build wurde nicht durchgeführt.
Dieser Hash gehört zum ursprünglichen emcc-7-Kandidaten vor der späteren
isolierten Entropieänderung. Die Hashes des separat gepatchten Kandidaten
und dessen Edge-Prüfungen stehen im
[Entropieanalysebericht](./Phase04S24_EntropyAnalysis.md).

## Prüfergebnisse

| Prüfung | Historische Referenz | 4.20 / OpenSSL 3.3.2 / emcc 4 | 4.20 / OpenSSL 3.5.9 / emcc 4 | 4.20 / OpenSSL 3.5.9 / emcc 7 |
|---|---|---|---|---|
| Upstream-Node-Tests | 6/6 | 6/6 | 6/6 | **5/6** |
| Projekt-Node-Tests | 12/12 | 12/12 | **11/12** | **11/12** |
| Tatsächliches Headless Edge: Kern | 18/18 | 18/18 | 18/18 | 18/18 |
| Kompilierte SpiderBasic-Suite in Edge | 134/134 | 134/134 | 134/134 | 134/134 |
| Snapshot-Browserprobe | 12/12 Prüfgruppen | 12/12 | 12/12 | 12/12 |

Die normalisierte Referenz bestand ebenfalls 6/6 Upstream- und 12/12
Projekt-Node-Tests sowie die drei genannten Edge-Suiten. Die IDE-F5-
Ausführung mit dem neuen Build wurde **nicht** manuell geprüft. Die
zu öffnende Testdatei wäre
[`SQLite_TestSuite.sb`](../../examples/spiderbasic/SQLite_TestSuite.sb);
ohne vorherige isolierte Bereitstellung des neuen Builds testet sie
jedoch weiterhin die vorhandenen Vendor-Dateien. Im
Headless-Lauf wurden keine externen HTTP-Anfragen festgestellt;
absichtlich blockierte Ressourcen und die vorhandene native Referenz
bleiben erwartete `FAILED`-Fälle. Für 4.20 wurde ausschließlich die
versionsgebundene Erwartung im **isolierten Testexemplar** auf 4.20.0
aktualisiert, nicht der eigentliche Projekttest.

Die Tabelle hält den allgemeinen Paketteststand der jeweiligen Builds
fest; sie ist keine vollständige Regression des später gepatchten
Entropiekandidaten. Dessen gezielte Entropie- und Interoperabilitätsprüfungen
in Headless Edge bestanden; siehe den Entropieanalysebericht. Ein
IDE-F5-Lauf gegen den Kandidaten fand weiterhin nicht statt.

Die Upstream-Testvorbereitung erzeugte eine verschlüsselte native
Testdatenbank mit SQLCipher 4.6.1; der erste Testlauf ohne die
vorher erforderliche Fixture-Datei schlug fehl, der vollständige zweite
Lauf bestand. Die Projektregressionen wurden direkt mit
`node.exe --test 'tests\*.test.mjs'` ausgeführt: Der Aufruf von `npm`
über PowerShell war durch die vorhandene Skriptausführungsrichtlinie
blockiert, diese wurde nicht umgangen oder geändert.

Der eigene [Cross-Version-Test](../tests/cross-version.mjs) bestand in
beide Richtungen zwischen normalisierter 4.9-Referenz und 4.20/3.5.9:
Passwort und Rohschlüssel, Unicode, Integritätsprüfungen und Ablehnung
falscher Schlüssel. Auch mit dem Emscripten-7.0.1-Build bestanden diese
vier Kombinationen. Dies ersetzt keine allgemeine Formatfreigabe.

Der Emscripten-7.0.1-Upstream-Unit-Test erwartet `SQL.calledRun`; das
erzeugte CJS-Modul enthält diesen Marker nicht. Im SDK-Quelltext ist
`calledRun` eine nur bei Assertions deklarierte interne Variable, kein
hier exportierter Modulwert. Der Test bleibt
fehlgeschlagen, obwohl die fünf anderen Upstream-Testgruppen und die
genannten Browserprüfungen bestanden. Eine mögliche Kompatibilitäts- oder
Testanpassung ist nicht untersucht oder freigegeben.

### Entropieabweichung und Integrationsgrenze

Die direkte Emscripten-`getentropy()`-Route in OpenSSL 3.5.9 wurde als
Ursache der rohen JavaScript-Ausnahme identifiziert. Ein isolierter
OpenSSL-Quellpatch lenkt Emscripten auf den bestehenden
`/dev/urandom`-Pfad; der gepatchte Build liefert bei dauerhaftem
Entropieausfall nun den kontrollierten SQLCipher-/SQLite-Fehler.
Einmaliger Ausfall wird über einen weiteren erfolgreichen Entropieabruf
behandelt, ohne schwachen Fallback.

Die Wiederherstellungsprüfung brachte zugleich ein Blockergebnis ans
Licht: Nach fehlgeschlagener SQLCipher-Erstinitialisierung bleibt SQLite
global als initialisiert markiert. Vor dem Guard konnte ein späterer
ungekeyter Open auf derselben Modulinstanz eine **unverschlüsselte
SQLite-Datei** schreiben. Eine frische WASM-Instanz funktionierte
verschlüsselt; ein `sqlite3_shutdown()`-Reset wurde isoliert versucht,
aber verworfen, da der anschließende Open-Aufruf in Emscripten abstürzte.

Ein separater Fail-Closed-Guard wurde inzwischen in den ESM- und
CJS-Wrapper-Patches implementiert und mit persistentem/transientem
Entropieausfall in Node und Headless Edge für emcc 4 und 7 geprüft. Er
verhindert den Folge-Open über diesen Wrapper nach fehlgeschlagener
Erstinitialisierung. Er ist **nicht** in Vendor- oder SpiderBasic-Code
integriert und schützt nicht vor direkter Nutzung roher
Emscripten-Funktionen. Details, genaue Resultate, Hashes und Logs stehen
im [Entropieanalysebericht](./Phase04S24_EntropyAnalysis.md).

## Weiterhin offen

- Vollständige Ressourcen-/Allocator-Instrumentierung und Lifecycle-Schutz
  in einer dafür freigegebenen Integration vor einer Produktionsfreigabe
  ergänzen; 3.5.9-Advisories bewerten und ein verfügbares Fixrelease prüfen.
- Die Abweichung des Emscripten-7.0.1-Upstream-Tests und die
  `allocateUTF8`-Warnung klären; SDK-Herkunft unabhängig absichern.
- Die geplanten C-Exports, C-Authorizer, Schlüssel- und Statementkontrolle
  sind nicht implementiert oder sicherheitsgeprüft.
- Unabhängiger Nachbau auf einem zweiten System, tatsächlicher IDE-F5-Lauf,
  CSP/OOM, vollständige SBOM-/Lizenzprüfung und Herkunftsverifikation
  fehlen. Phase 0.4.4.2 bleibt zurückgestellt.
- Die Build-Skripte löschen ihre isolierten `target`-/`dist`-Pfade.
  Sie dürfen nicht im bisherigen Evaluationsbereich ausgeführt werden.
