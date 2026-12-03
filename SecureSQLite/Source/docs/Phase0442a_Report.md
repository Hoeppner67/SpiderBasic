# Phase 0.4.4.2a – SQLCipher 4.20.0 Clean-Build-Kandidat

Stand: 2026-11-26. Dies ist ein isolierter Evaluationsbericht, keine
Produktionsfreigabe. Vendor-Dateien und die öffentliche
`SQLite.pbi`-Schnittstelle wurden nicht geändert.

## Ergebnis

Ein frischer WSL-Buildcheckout wurde mit SQLCipher 4.20.0, SQLite 3.54.1,
OpenSSL 3.5.9 und Emscripten 7.0.1 erstellt. Der ausgewählte Quellcommit ist
`355d4db92d3404e71faa8088d071a71d767807f4`. Der OpenSSL-Quellarchivhash
lautet `603f5602e2eef00d77fbd429d34dcd5822bb301757a1bc9cdb24c670f1eb859a`;
das reproduzierbar gebaute `libcrypto.a` hat SHA-256
`fbe86efcd79dafb16dbe9d5eb2070b2315869bc14d065d31519a61eac8855425`.
der Emscripten-Entropiepatch hat SHA-256
`90f07bf930384364b969c5367be24172daffb6846910e02fa9d2fa3a221e6d28`.
Der emscripten-kompilierte SQLite/SQLCipher-Objekt-Hash ist
`0bc970c4d7da5a0e737c755344185db3f41088ac44db5beb3a21af21d5dcfb97`;
das Brückenobjekt hat SHA-256
`4122a9828169f6a9dd74f1b9cf52c27c04d7b03a2281ef5cd0767c85a1f88ede`;
das finale Bridge-Modul hat SHA-256
`7f6c6833f215ed95f5e632111bcae65949a4d63c2338e5ac0a78b51109574705`.

Die Phase-0.4.4.2-C-Brücke wurde gegen dieses Objekt gelinkt. Der erste
Linkversuch mit Ausgabeverzeichnis auf dem Windows-Mount scheiterte beim
Umbenennen einer Emscripten-Temporärdatei über Dateisystemgrenzen. Der
erfolgreiche Link lief im WSL-Dateisystem; anschließend wurde das fertige
Artefakt kopiert und sein Hash geprüft. Logs und alle weiteren Eingabehashes
stehen im [Buildmanifest](../custom-build/phase0442a/build-manifest.json).

Eine zweite, getrennte WSL-Arbeitskopie wurde aus demselben Port-Commit
aufgebaut; Buildänderungen und Entropiepatch wurden erneut angewandt. Zunächst
wurden vier OpenSSL-Archivmitglieder als abweichend identifiziert: sie
enthielten checkoutabhängige Pfade beziehungsweise Buildzeitstempel. Ein
fester virtueller OpenSSL-Prefix, `SOURCE_DATE_EPOCH=0`, `TZ=UTC`,
`LC_ALL=C` und normalisierte ZIP-Zeitstempel beseitigten diese Unterschiede.
Beide Builds stimmen nun in allen 985 `libcrypto.a`-Mitgliedern, SQLCipher-
und Brückenobjekt, CJS/ESM/WASM-Ausgaben, normalisiertem ZIP und finalem
Bridge-Modul bitgenau überein. Die jeweiligen Hashes und Buildparameter
stehen im [Buildmanifest](../custom-build/phase0442a/build-manifest.json).

## Chromium-Probe

Die Browserprobe lud explizit `custom-build/phase0442a/dist/sqlcipher.mjs`.
Sie bestand sowohl in integriertem VS-Code-Chromium 150 als auch in
headless Microsoft Edge 158.0.4370.33. Die vom Modul selbst gemeldeten
Laufzeitversionen waren SQLCipher
`4.20.0 community`, SQLite `3.54.1` und OpenSSL `3.5.9`. Ergebnis in
beiden Browsern: jeweils **12 bestanden, 1 erwartete Einschränkung,
0 fehlgeschlagen**; externe Netzwerkrequests: **0**.

Die bestandenen Prüfungen umfassen Laufzeitversionsabfrage, Authorizer,
Transaktionszustand, Transaktionsblockade für Snapshots, Passphrase-Längen-
prüfung, verschlüsselte Snapshotbytes, Generationserhalt, Wiederherstellung
mit frischer WASM-Instanz, Ablehnung falscher Passphrase, Prüfung offener
Statements/Close und unveränderten Snapshot-Head nach ungültiger Eingabe.
Die NoAntiRollback-Grenze wurde ausdrücklich als erwartete Einschränkung
erfasst: Ein älterer gültiger IndexedDB-Head wird akzeptiert.

Vollständiger maschinenlesbarer Lauf:
[phase0442a-chromium-result.json](../tests/phase0442a-chromium-result.json).
Edge-Lauf:
[phase0442a-edge-result.json](../tests/phase0442a-edge-result.json).

## Kandidatenregressionen

Auf dem ersten Kandidaten bestanden in headless Edge 158.0.4370.33 die
Browserkern-Regressionen **18/18**, die Phase-0.4.4.1-Snapshot-Gruppen
**12/12** und die SpiderBasic-Gesamtsuite **134/134**. Die Runner bestätigten
die Kandidatenversionen; externe Requests: **0**. Die SpiderBasic-Datei
enthält außerdem den erwarteten negativen Adapterlauf, der als `FAILED`
gemeldet wird, um die Blockade zu prüfen.

Die bitidentische zweite Reproduktion bestand dieselben drei Gruppen:
**18/18**, **12/12** und **134/134**, ebenfalls ohne externe Requests. Die
Probe meldete SQLCipher 4.20.0 community und SQLite 3.54.1; ihr Resultat
weist 12 bestandene Prüfungen, eine erwartete Anti-Rollback-Einschränkung und
0 fehlgeschlagene Prüfungen aus. Der zusätzliche SpiderBasic-Lauf hat sechs
erfolgreiche Regressionseinträge; der siebte `FAILED`-Eintrag ist der
absichtlich blockierte Adapter-Negativtest und wird vom Runner erwartet.
Ihre getrennten Resultate:
[Kern](../tests/phase0442a-repro-core-edge-result.json),
[Snapshot](../tests/phase0442a-repro-snapshot-edge-result.json) und
[SpiderBasic](../tests/phase0442a-repro-spiderbasic-edge-result.json).
Die Erstbuild-Resultate sind
[Kern](../tests/phase0442a-core-edge-result.json),
[Snapshot](../tests/phase0442a-snapshot-edge-result.json) und
[SpiderBasic](../tests/phase0442a-spiderbasic-edge-result.json).

## Node-Tests und OpenSSL-Status

Der `npm test`-Lauf in beiden Kandidaten-Quellcheckouts besteht nun **6/6**
Testgruppen: End-to-End, Dateidatenbank, Verschlüsselung, Typed Queries,
Unit- und Cross-Platform-Tests. Der Harness prüft die Initialisierung über
die beobachtbare VFS statt über `Module.calledRun`; die zuvor fehlende
Cross-Platform-Fixture wurde bereitgestellt. Beide Resultate sind
kandidatenbezogen und betreffen nicht den unveränderten Vendor.

Der Evaluationslauf `npm.cmd test` bestand **12/12** Tests, verwendet aber das
vendorte Paket und ist **kein** Kandidatennachweis. Auch der Standard-CJS-
Build des Kandidaten ist nicht mit der Browser-Brücke gleichzusetzen: Er
exportiert nicht die von der vorhandenen Low-Level-`SQLiteAPI` benötigten
SQLite-Funktionen; ein testweises Mapping scheiterte bereits an fehlendem
`_malloc`. Die Browser-ESM-Brücke ist separat in Edge geprüft.

Der Kandidat enthält OpenSSL 3.5.9. Das offizielle
[OpenSSL-Sicherheitsadvisory vom 17. November 2026](https://openssl-library.org/news/secadv/20261117.txt)
führt OpenSSL 3.5 als betroffen und plant Version 3.5.10 für den
1. Dezember 2026. Die konkrete Anwendbarkeit der dort beschriebenen
TLS-/PEM-/QUIC-Pfade auf diese eingeschränkte WASM-Konfiguration wurde nicht
bewertet. OpenSSL-Eignung ist somit offen; der Kandidat ist nicht für
Produktion freigegeben.

## Grenzen und nächste Schranken

- Der Kandidat implementiert weder authentifizierte Snapshot-Metadaten noch
  Anti-Rollback-Schutz oder die geforderte zentrale 32-Byte-Rohschlüssel-
  Verwaltung.
- Der Kandidaten-Node-Lauf besteht 6/6 Gruppen; der separate CJS-Evaluations-
  adapter bleibt blockiert, weil das CJS-Artefakt `_malloc` nicht exportiert.
- Der Entropiepatch wurde integriert; OpenSSL-Sicherheits- und
  Lieferkettenfreigabe sowie Prüfung sämtlicher Entropie-Fehlerpfade bleiben
  offen.
- Die Brücke ist isoliert und nicht in Vendor oder die öffentliche
  SpiderBasic-API integriert.

Der Kandidat belegt die technische Link- und Probe-Kompatibilität der
bestehenden isolierten Brücke mit SQLCipher 4.20.0. Er rechtfertigt keine
Produktionsnutzung und startet Phase 0.4.4.3 nicht. Kriterien und offene
Schranken stehen in der [Abnahmematrix](./Phase0442a_AcceptanceMatrix.md).
