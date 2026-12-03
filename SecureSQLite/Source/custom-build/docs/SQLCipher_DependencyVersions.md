# Versionen und Sicherheitslage

Prüfdatum 25.11.2026; alle Zielversionen vor einem späteren Build erneut
prüfen. Ein veröffentlichter Versionsstand ist keine Freigabe der noch
ungeprüften WASM-Kombination.

| Komponente | Bisherige Referenz | Aktueller bzw. empfohlener Kandidat | Bewertung |
|---|---|---|---|
| SQLCipher Community | 4.9.0, Commit `c7e811b399379c948b423872ad7ba91d2ce38434` | stabil 4.20.0, Commit `355d4db92d3404e71faa8088d071a71d767807f4` | Zunächst unveränderte Referenz, dann 4.20.0 testen. 5.0.0-beta.1 ist Beta mit absichtlich inkompatiblem Standardformat, kein stabiles Ziel |
| SQLite | 3.49.2 laut SQLCipher-Quelle und Browser | 3.54.1 ist Hauptlinien-Release und in SQLCipher 4.20.0 integriert | Nicht separat aktualisieren; spätere Backport-Releases anderer Zweige sind keine höhere Hauptversion |
| OpenSSL | 3.3.2, Supportende 09.04.2026 | 3.5.9 LTS, unterstützt bis 08.04.2030; Fixrelease 3.5.10 für 01.12.2026 geplant | 3.5.9 Referenzkandidat, keine Sicherheitsfreigabe. Aktualisierte Advisories und tatsächlich veröffentlichte LTS-Version vor Build prüfen; 4.1.0 ist aktuellere Mainline, aber keine notwendige Voraussetzung |
| Emscripten | 4.0.12 für Standardbuild | 7.0.1, Commit `ac0578743420bcbe9a4f77d0b6599c25f8d43702`; emsdk-Tagcommit `a7c808831a666cc903fedb906c171a718cd97341` | 4.0.12 zur Reproduktion, 7.0.1 danach experimentell; API-/Flag-Kompatibilität nicht belegt |
| Nix / nixpkgs | Flake-Lock des Portierungs-Tags | gleichen Lock zunächst beibehalten, Nix-Installation und vollständige Hilfswerkzeuge später dokumentieren | WSL/Nix fehlt; vollständige Hermetik nicht belegt |

Die SQLCipher-Tags 4.9.0 und 4.20.0 sind annotiert und enthalten eine
PGP-Signatur; GitHub meldet `unknown_key`. Keine eigene
Signaturprüfung wurde vorgenommen. Die Versionsdateien der SQLCipher-Tags
bestätigen die jeweils genannte SQLite-Basis.

## Sicherheitsmeldungen und Grenzen

- Zetetic empfiehlt wegen SQLite-Sicherheitskorrekturen bereits mit
  [SQLCipher 4.10.0](https://www.zetetic.net/blog/2025/08/04/sqlcipher-4.10.0-release/)
  ein Upgrade für Anwendungen mit nicht vertrauenswürdigen Schemaänderungen.
  Die alte Kombination ist nicht als Produktionsbasis freigegeben.
- [SQLite 3.54.1](https://www.sqlite.org/changes.html) behebt einen
  möglichen Heap-Buffer-Overflow bei 32-Bit-Builds. Eine konkrete
  WASM32-Betroffenheit wurde nicht untersucht.
- [CVE-2026-119377](https://access.redhat.com/security/cve/cve-2026-119377):
  SQLite-Autorisierung einzelner Spalten bei RIGHT/FULL JOIN USING;
  [SQLite-Fehlerbericht](https://sqlite.org/bugs/info/a72f9c9f1c028ef2e1db3ae87c22cdd7bdef0bea0583b004154f714b787ce938)
  beschreibt die Korrektur für 3.54.0. Übernahme in die SQLCipher-Amalgamation
  und Test unter WASM sind dennoch zu verifizieren.
- Ein [SQLite-Bericht vom 18.11.2026](https://sqlite.org/bugs/forumpost/e4d515be3bca3664301290702537de784c61bb523a2e20cc7a602d475e9a128b)
  beschreibt für 3.54.1 indirekten Spaltenzugriff über per `ALTER TABLE`
  hinzugefügte generierte Spalten. SQLite lehnt eine Verhaltensänderung aus
  Kompatibilitätsgründen ab und empfiehlt bei spaltenbezogenen Geheimnissen,
  `ALTER TABLE` zu verbieten. Kein behaupteter Fix oder ungeprüfte CVE-Zuordnung.
- Das [OpenSSL-Advisory vom 24.11.2026](https://openssl-library.org/news/secadv/20261124.txt)
  nennt für 3.5 u. a. CVE-2026-84786 (DANE), CVE-2026-107494 und
  CVE-2026-84785 (QUIC) sowie CVE-2026-121482 (CMS/CRL). Fixes sind im
  Repository, Releases für 01.12.2026 lediglich **angekündigt**. Der
  Upstream-Build linkt nur `libcrypto.a` und verwendet nicht absichtlich
  TLS/QUIC; welche Teile tatsächlich erreichbar sind, ist nicht geprüft.
- Leere GitHub-Advisorylisten der Portierung und von SQLCipher bzw.
  Emscripten sind kein Nachweis fehlender Schwachstellen. Importierte
  Datenbanken, Schema und SQL bleiben Angriffseingaben. SQLite selbst
  erläutert [Grenzen von CVE-Zuordnungen](https://www.sqlite.org/cves.html).
  Vor Release Adversarial-Tests und erneute Advisoriesichtung durchführen.

## Quellen

[SQLCipher 4.20.0](https://www.zetetic.net/blog/2026/10/27/sqlcipher-4.20.0-release/);
[SQLCipher-Tag 4.20.0](https://api.github.com/repos/sqlcipher/sqlcipher/git/tags/52252487a5cada9b430e8d4b20025790c5a6ba20);
[SQLCipher-Tag 4.9.0](https://api.github.com/repos/sqlcipher/sqlcipher/git/tags/e1b3bf1fd650a582b33d375c751ec2e2e42bee1c);
[SQLite Downloads](https://www.sqlite.org/download.html);
[OpenSSL-Releases](https://openssl-library.org/source/);
[OpenSSL-Support](https://openssl-library.org/policies/releasestrat/);
[Emscripten-Releases](https://github.com/emscripten-core/emscripten/releases);
[emsdk-Tag](https://github.com/emscripten-core/emsdk/tree/7.0.1).
