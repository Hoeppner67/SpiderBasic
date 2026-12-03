# Phase 0.4.S.1 – Abnahmematrix

Stand 25.11.2026. **BESTANDEN** bedeutet hier, dass die geforderte
Untersuchung bzw. Konzeption vorliegt, nicht dass ein Build, Sicherheits-
oder Produktionstest bestanden wurde. **BLOCKIERT** bezeichnet ausdrücklich
ungeprüfte Voraussetzungen. Ohne Nachweis keine Erfolgsbehauptung.

| Nr. | Kriterium | Status | Nachweis / Einschränkung |
|---:|---|---|---|
| 1 | Quellcode der bisherigen Portierung untersucht | BESTANDEN | [Upstream](./SQLCipher_UpstreamAssessment.md), Skripte und Wrapper |
| 2 | Herkunft der npm-Version bewertet | BESTANDEN | Tag, Commit, Registry-SRI und lokale Hashes; Attestierung nicht kryptographisch verifiziert |
| 3 | Build-Konfiguration untersucht | BESTANDEN | [Upstream](./SQLCipher_UpstreamAssessment.md); tatsächlicher Build nicht ausgeführt |
| 4 | Aktuelle SQLCipher-Version verifiziert | BESTANDEN | [Versionen](./SQLCipher_DependencyVersions.md), stabil 4.20.0 |
| 5 | Zugehörige SQLite-Version verifiziert | BESTANDEN | SQLCipher-Quelle: 3.54.1 |
| 6 | Geeignete OpenSSL-Version ermittelt | BESTANDEN | 3.5 LTS als Linie; veröffentlichtes Fixrelease und Kombinationsverträglichkeit vor Build erneut prüfen |
| 7 | Geeignete Emscripten-Version ermittelt | BESTANDEN | 4.0.12 Referenz; 7.0.1 experimentelles Update, nicht praktisch getestet |
| 8 | Sicherheitsmeldungen untersucht | BESTANDEN | [Versionen und Advisories](./SQLCipher_DependencyVersions.md); keine vollständige Sicherheitsfreigabe |
| 9 | Lizenzbedingungen dokumentiert | BESTANDEN | [Lizenzen](./SQLCipher_BuildLicenses.md); konkrete SBOM-/Rechtsprüfung offen |
| 10 | Entwicklungsumgebung erfasst | BESTANDEN | [Umgebung](./SQLCipher_BuildEnvironment.md), nur nicht destruktive Prüfungen |
| 11 | Alternativen verglichen | BESTANDEN | fünf Varianten in [Umgebung](./SQLCipher_BuildEnvironment.md) |
| 12 | Build-Umgebung empfohlen | BESTANDEN | WSL2 mit Nix, benötigte Komponenten noch nicht installiert |
| 13 | Reproduzierbarer Build konzipiert | BESTANDEN | [Reproduzierbarkeit](./SQLCipher_Reproducibility.md); Byteidentität praktisch offen |
| 14 | C-Schnittstellen untersucht | BESTANDEN | [C-Exports](./SQLCipher_WASM_Exports.md); erzeugte Symbole praktisch offen |
| 15 | Authorizer konzipiert | BESTANDEN | [Authorizer](./SQLCipher_AuthorizerDesign.md); Policy nicht implementiert |
| 16 | Statementkontrolle konzipiert | BESTANDEN | Engine-Iterator und weitere Handle-/Verbindungskontrolle, praktisch offen |
| 17 | Schlüsselübergabe untersucht | BESTANDEN | Raw-Key und Passwort ausdrücklich unterschieden; C-Wrapper nur Konzept |
| 18 | Browser-Sicherheitsanforderungen dokumentiert | BESTANDEN | Entropie, CSP, Dateien, Netzwerk und Speicher in [Authorizer](./SQLCipher_AuthorizerDesign.md), praktisch offen |
| 19 | Kompatibilität bewertet | BESTANDEN | [Konzept](./SQLCipher_CustomBuild_Concept.md), kein Austausch oder API-Änderung |
| 20 | Teststrategie erstellt | BESTANDEN | [Testgates](./SQLCipher_Reproducibility.md), spätere Ausführung noch offen |
| 21 | Technische Blocker dokumentiert | BESTANDEN | [Abschlussbericht](./Phase04S1_Report.md) |
| 22 | Abschlussbericht vollständig | BESTANDEN | [Abschlussbericht](./Phase04S1_Report.md) |

## Separate Realisierungsnachweise

| Nachweis | Status | Grund |
|---|---|---|
| Installation und eigener Referenzbau | BLOCKIERT | keine dafür freigegebene Linux-Distribution oder Toolchain installiert |
| Byteidentität / funktionale Reproduktion | NICHT AUSGEFÜHRT | kein eigener Build, keine Zwei-Build-Prüfung |
| Aktualisierte Komponenten und WASM-Exports | NICHT AUSGEFÜHRT | Versionen und Wrapper noch nicht gebaut oder geprüft |
| Authorizer, Statementkontrolle, binäre Schlüsselübergabe | NICHT AUSGEFÜHRT | Entwürfe, keine Implementierung oder praktischen Umgehungstests |
| Neuer Edge-/IDE-F5-Lauf und neue Sicherheits-/OOM-Tests | NICHT AUSGEFÜHRT | kein neuer Build |
| SBOM, Lizenzfreigabe, kryptographische Provenance-Verifikation | NICHT AUSGEFÜHRT | konkrete Artefakte und unabhängige Prüfung fehlen |
| Phase 0.4.S.2 und 0.4.4.2 | BLOCKIERT | ausdrückliche Freigabe steht aus |
