# Lizenzprüfung für den geplanten Build

Stand 25.11.2026. Technische Erstprüfung, **keine Rechtsberatung oder
verbindliche Freigabe**. Ausschlaggebend sind die Lizenztexte der tatsächlich
verwendeten Versionen und alle tatsächlich enthaltenen Komponenten.

| Bestandteil | Lizenz und wesentliche Folgen | Quelle |
|---|---|---|
| SQLCipher Community | BSD-3-Clause-artig: Nutzung und Änderungen auch kommerziell erlaubt; Copyright, Bedingungen und Haftungsausschluss bei Source bzw. Binary erhalten; keine Namenswerbung ohne Zustimmung | [Lizenzdatei 4.20.0](https://github.com/sqlcipher/sqlcipher/blob/v4.20.0/LICENSE.md), [Zetetic-Hinweise](https://www.zetetic.net/sqlcipher/license/) |
| SQLite | Public-Domain-Freigabe laut SQLite; andere Rechtsordnungen und mitgelieferte Fremdkomponenten separat prüfen | [SQLite Copyright](https://www.sqlite.org/copyright.html) |
| OpenSSL ab 3 | Apache License 2.0: Lizenz mitliefern, Änderungen kennzeichnen, ggf. relevante NOTICE-Inhalte und Patentregelungen beachten | [OpenSSL-Lizenzen](https://openssl-library.org/source/license/) |
| 7mind-Portierung und Wrapper | MIT: Copyright- und Permission-Hinweis in Kopien bzw. wesentlichen Teilen erhalten | [Lizenz 1.4.0](https://github.com/7mind/sqlcipher-wasm/blob/v1.4.0/LICENSE) |
| Emscripten | MIT und University of Illinois/NCSA; gewählte Lizenz und Hinweise für tatsächlich eingebundene Runtime-Dateien beachten | [Emscripten-Lizenz](https://emscripten.org/docs/introducing_emscripten/emscripten_license.html) |
| LLVM, Binaryen, Nix und weitere Werkzeuge | eigene Lizenzen und ggf. mitgelieferte Runtime-Komponenten | [LLVM](https://llvm.org/docs/DeveloperPolicy.html#license), [Binaryen](https://github.com/WebAssembly/binaryen/blob/main/LICENSE), [Nix](https://github.com/NixOS/nix/blob/master/COPYING) |

Lokale Verwendung und Veränderung sowie binäre und PWA-Verteilung sind bei
den genannten permissiven Lizenzen grundsätzlich möglich; ob ein Werkzeug
nur zum Build verwendet oder dessen Code in den Ausgaben enthalten ist,
ist im konkreten SBOM zu unterscheiden. Die Untersuchung findet keine
allgemeine Pflicht zur Veröffentlichung des gesamten eigenen Quellcodes
aus diesen Lizenzen; dies ersetzt nicht die Prüfung sämtlicher weiterer
Komponenten und eventueller anderer vertraglicher Vorgaben.

Für eine PWA die Texte und Hinweise **offline verfügbar und für Nutzer
zugänglich** mitliefern, z. B. in einer verlinkten Lizenzseite. Zetetic
fordert zugängliche Attribution und Lizenzinformationen im Interface oder
in verlinkten Materialien. Vollständige Texte einschließlich Disclaimern,
gegebenenfalls NOTICE und Änderungsnachweise bereitstellen; nicht nur
auf externe Webseiten verweisen.

Vor Verteilung: SPDX-/CycloneDX-SBOM aus Build und Artefakten erstellen,
alle generierten JS-Runtime-Bestandteile, statisch eingebundene Bibliotheken,
Buildtools und etwaige npm-Abhängigkeiten erfassen; konkrete Lizenzdateien
und Versionen archivieren, Patent- und Markenfragen sowie Public-Domain-
Wirksamkeit rechtlich prüfen. Commercial/Enterprise/FIPS-Versionen haben
andere Bedingungen und sind hier nicht ausgewählt. Ein SBOM und eine
abschließende Lizenzprüfung existieren noch nicht.
