# Referenzbau und Reproduzierbarkeit

Konzept vom 25.11.2026. **Kein Build ausgeführt; byteidentische
Reproduktion weder bewiesen noch ausgeschlossen.** Der vorhandene Stand
ist in [Upstream](./SQLCipher_UpstreamAssessment.md) festgehalten.
Diese Aussage beschreibt den Stand von Phase 0.4.S.1. Die späteren
praktischen Ergebnisse und ihre Grenzen stehen im
[Build- und Prüfbericht](./Phase04S2_Progress.md).

## Referenzinputs

| Input | Fixierung / Verifikationsbedarf |
|---|---|
| Portierung | Commit `ecb5b2d977b302ba7a94bd0bd0868433a2fdb627`; Checkout, Arbeitsbaum und Abweichungen erfassen |
| SQLCipher | Tag 4.9.0, Commit `c7e811b399379c948b423872ad7ba91d2ce38434`, Upstream-Nix-Quellhash; PGP-Schlüssel unabhängig prüfen |
| SQLite | in dieser SQLCipher-Version enthaltenes 3.49.2; Amalgamation aus diesem Quellbaum erzeugen |
| OpenSSL | 3.3.2; offizieller [Tarball-SHA-256](https://www.openssl.org/source/old/3.3/openssl-3.3.2.tar.gz.sha256) `2e8a40b01979afe8be0bbfb3de5dc1c6709fedb46d6c89c10da114ab5fc3d281`; tatsächlichen Download zusätzlich per vertrauenswürdig verifizierter Signatur prüfen |
| Werkzeugumgebung | Flake-Lock, Emscripten 4.0.12 und sämtliche Hosttools inkl. `rsync`, `zip`, Make, Tcl und Perl, Nix-Version, OS/Architektur und ggf. Image-Digest dokumentieren |
| Flags/Patches | alle `build-openssl.sh`-, `build-wasm.sh`- und `lib.sh`-Optionen samt Reihenfolge und Patchresultaten archivieren |

`sha256-FQlTz4iEU4AMzLZNvfYh8IGJHzP3cIXD2NFw8eNMmBU=` ist ein Nix-
Quellhash und nicht der SHA-256 des OpenSSL-Tarballs. Hashes und Signaturen
mit unabhängig vertrauenswürdig bezogenen Herstellerinformationen prüfen.
Registry-SRI und lokale Vendor-SHA-256-Hashes beziehen sich auf
unterschiedliche Artefakte und sind nicht direkt vergleichbar.

## Vorgehen nach Freigabe

1. Separate lokale Buildkopie und eigenes Ausgabeverzeichnis anlegen. Vor
   jedem Skript `ROOT_DIR`, `EMCC_BUILD_DIR` und `RESULTS_DIR` explizit
   kontrollieren: die Upstream-Skripte löschen Build- und Ausgabepfade.
   Niemals bestehende Vendor-/Evaluationsdateien als Arbeitsziel verwenden.
2. Referenz-Quellen und Flake-Lock prüfen, OpenSSL-Archiv und sämtliche
   weiteren Downloads authentifizieren, Nix-/Hostwerkzeuge erfassen. Falls
   Pakete fehlen, explizit gepinnte Inputs ergänzen und als Abweichung
   festhalten. Kein unkontrollierter Netzwerkdownload im eigentlichen Build.
3. Emscripten und alle Flags prüfen; `SOURCE_DATE_EPOCH`, Zeitzone, Locale,
   Umask, Pfade, Archiv-Reihenfolge/Metadaten und Compiler-Pfadabbildung
   festlegen. Diese Maßnahmen sind geplante Prüfungen, keine Garantie für
   deterministische OpenSSL-, WASM-, JS- oder ZIP-Ausgaben.
4. OpenSSL statisch, SQLCipher-Amalgamation und Browser-/Node-Ausgaben
   bauen. Vollständige Protokolle archivieren; Upstream zeigt bei
   `configure`/`make` nur `tail`, daher für umfassende Diagnose kontrolliert
   anpassen und die Abweichung festhalten. Kein `npm publish`.
5. Zwei Builds in getrennten sauberen Verzeichnissen ohne wiederverwendete
   Buildoutputs durchführen; SHA-256 für jedes relevante JS, WASM und
   ggf. Paketarchiv vergleichen. Unterschiedliche Verpackungsmetadaten und
   generierte Pfade mit dokumentierter Analyse getrennt betrachten, ohne
   die abweichenden Bytes zu verschweigen.
6. Referenzdateien mit dem vorhandenen SHA-256-Manifest vergleichen;
   für den npm-Tarball SRI bzw. Signatur/Provenance gesondert prüfen.
   Gleiche Tests allein beweisen keine Byteidentität oder Herkunft.
7. Versionsmanifest, Quell- und Paket-Hashes, Toolchain, Umgebungsdaten,
   Patches, Logs, Testberichte, SPDX- oder CycloneDX-SBOM, Lizenztexte und
   unabhängig prüfbare signierte Herkunft dokumentieren. Eine Signatur
   nur nach Prüfung von Identität und Vertrauenskette als verifiziert angeben.

Ein späterer Build mit 4.20.0, neuerem OpenSSL oder Emscripten weicht
absichtlich von der historischen Referenz ab und wird als eigenes
Artefakt mit eigenem Manifest bewertet. Patches für
`patch_amalgamation`, OpenSSL-Konfiguration, zusätzlicher C-Wrapper,
Exportliste, JS-Fassade und Emscripten-Flagänderungen schrittweise isolieren.
Ohne reproduzierbaren Stand kann eine vergleichbare Funktionsprüfung
den technischen Fortschritt belegen, aber keine bitweise Reproduzierbarkeit
behaupten.

## Funktionale Akzeptanz und Regressionen

Für **jeden** Build laufen mit künstlichen Daten:

- 12 bestehende Node-Tests, 18 SQLCipher-Kernprüfungen und 12
  Snapshot-Prüfgruppen; Bridge-Prüfungen sowie die kompilierte
  SpiderBasic-Suite mit 134/134 Prüfungen. Erwartete Negativfälle müssen
  als Fehler sichtbar bleiben, nicht als Erfolg umetikettiert werden.
- Tatsächlicher Edge und separater manueller SpiderBasic-IDE-F5-Lauf.
  Für den IDE-Lauf ist
  [`SQLite_TestSuite.sb`](../../examples/spiderbasic/SQLite_TestSuite.sb)
  zu öffnen; Setup und lokale Ressourcen siehe
  [IDE-Integration](../../docs/SpiderBasic_SQLCipher_Integration.md).
  Für die Snapshot-Browserprobe
  [`Phase0441_SnapshotProbe.html`](../../examples/browser/Phase0441_SnapshotProbe.html)
  über den dort beschriebenen lokalen Server laden.
- Richtiger/falscher Schlüssel, KDF gegenüber Raw-Key, bestehende Dateien
  in beide Richtungen, Unicode, NULL, BLOB, 64-Bit, Transaktionen,
  Integrität, manipulierter/abgeschnittener Inhalt und Sicherung ohne WAL.
- Authorizer- und Statement-Szenarien aus dem
  [Entwurf](./SQLCipher_AuthorizerDesign.md), einschließlich Reprepare,
  offener/reset Statements, mehreren Verbindungen, Reentranz und
  Finalize-/Close-Fehlern.
- Entropieausfall, fehlende lokale Ressourcen, CSP, Speicherwachstum,
  OOM und beobachtete Netzwerkfreiheit; nicht ausgeführte Tests einzeln
  als offen kennzeichnen. Ergebnisse und Versions-/Browserkennung speichern.
