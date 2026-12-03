# Phase 0.4.S.1 – Abschlussbericht

Stand 25.11.2026. Die Untersuchung und das Buildkonzept sind abgeschlossen;
ein eigener Build und eine Produktionsfreigabe wurden **nicht** erzielt.
Alle 22 konzeptionellen Kriterien sind in der
[Abnahmematrix](./Phase04S1_AcceptanceMatrix.md) einzeln eingeordnet;
Realisierungsnachweise bleiben separat offen.

## Empfehlung für 0.4.S.2

1. Nach ausdrücklicher Freigabe lokale **WSL2-Distribution und Nix** gemäß
   [Installationsanleitung](./SQLCipher_BuildEnvironment.md) einrichten.
   WSL ist vorhanden, aber keine Linux-Distribution installiert. Auch Nix
   und emcc stehen nicht im PATH. Für das experimentelle Emscripten-Update
   können ein separat angelegtes emsdk und Python 3 erforderlich werden.
2. Isoliert die bestehende Portierung anhand von Tag/Commit und Flake-Lock
   mit SQLCipher 4.9.0, SQLite 3.49.2, OpenSSL 3.3.2 und Emscripten 4.0.12
   als Referenz nachbauen. Diese alten Komponenten **nicht produktiv**
   einsetzen. Upstream enthält rekursive Löschungen; nur dedizierte
   Arbeits-/Ausgabepfade verwenden.
3. Danach stufenweise SQLCipher 4.20.0 mit integriertem SQLite 3.54.1,
   ein zum Buildzeitpunkt aktuelles und geprüftes OpenSSL-3.5-LTS-Release
   und getrennt Emscripten 7.0.1 als experimentellen Kandidaten testen.
   OpenSSL 3.5.10 war am Prüftag nur angekündigt, nicht verfügbar.
4. Interne Ergänzungen: restriktiver C-Authorizer, kontrollierte
   Schlüsseladapter, Engine-basierte Statement-/Handle-/Verbindungsprüfung,
   Prüfung von Close-/Finalize-Ergebnissen und Erhaltung des bisherigen
   JS-Wrappervertrags. Öffentliche SpiderBasic-API unverändert lassen.
5. Zwei saubere Builds, Hashvergleich, funktionale und adversarielle
   Regressionen, SBOM, Lizenzhinweise und Provenance-Verifikation; erst
   danach über Ersetzung der Vendor-Dateien separat entscheiden.

Die aktuelle npm-Version ist Commit und Buildkonfiguration zugeordnet.
Ob der historische Build **byteidentisch** reproduzierbar ist, bleibt ohne
Build offen; die funktionale Vergleichsstrategie ist definiert.
[Details](./SQLCipher_Reproducibility.md).

## Zusätzliche Schnittstellen

`sqlite3_set_authorizer`, `sqlite3_txn_state`, `sqlite3_next_stmt`,
`sqlite3_stmt_busy`, `sqlite3_key`/`key_v2`, `sqlite3_rekey`,
`sqlite3_close_v2`, `sqlite3_db_status` und `sqlite3_status64` sind im
gegenwärtigen Build nicht explizit exportiert. Benötigte interne Funktionen
gezielt einbinden; nur notwendige C-Wrapper an JS exportieren.
`get_autocommit`, `finalize`, `close` und `db_filename` sind bereits
exportiert. [Vollständige Tabelle](./SQLCipher_WASM_Exports.md).

32 binäre Schlüsselbytes sind bei `sqlite3_key_v2` nicht automatisch ein
SQLCipher-Rohschlüssel: Ein C-Wrapper muss das dokumentierte ASCII-Rawformat
herstellen, sofern tatsächlich dieser Raw-Key gewünscht wird. Keine
garantierte Löschung von Browser-/WASM-Speicher behaupten.

## Blocker und Sicherheitsfragen

- Keine Distribution/Nix-Toolchain, kein eigener Build, kein Symbol-,
  Versions-, Browser- oder IDE-Nachweis für die neue Kombination.
- OpenSSL-Sicherheitsadvisory vom 24.11.2026 und angekündigte
  Fixreleases vor dem Build erneut prüfen; 3.3.2 ist aus dem Support.
- Authorizer ist kein Origin-Schutz. SQLite hat dokumentierte Grenzen bei
  generierten Spalten; erlaubtes `ALTER TABLE` kann eine spaltenbezogene
  Schutzannahme unterlaufen. Angriffstests und endgültige Policy fehlen.
- `next_stmt` allein deckt keine Blob-/Backup-Handles, konkurrierende
  Verbindungen oder Reentranz ab. Ressourcen-/Fehler-/Entropie- und
  Dateikompatibilitätsprüfungen stehen aus.
- Vollständige Abhängigkeiten, Lizenz- und Signaturprüfung, SBOM,
  deterministische Werkzeuge und unabhängige Buildnachweise fehlen.
  Browser-CSP und Netzfreiheit müssen am neuen Artefakt geprüft werden.
- Snapshot-Persistenz, Schlüsselaufbewahrung und Replay-Schutz sind nicht
  Teil dieser Phase und weiterhin ungelöst.

## Änderungen und tatsächliche Prüfungen

Nur Dokumente unter `custom-build/docs` hinzugefügt. Keine Installation,
Windows-Konfigurationsänderung, Vendor-Ersetzung, Änderung an `SQLite.pbi`,
Produktivimplementierung oder Beginn von 0.4.S.2/0.4.4.2. Die zehn
bestehenden Vendor- und installierten Paketdateien stimmen mit ihrem
lokalen SHA-256-Manifest überein; das ist keine unabhängige Herkunftsprüfung.
Die bekannten 134/134, 18/18 und 12/12 Ergebnisse stammen aus früheren
Phasen, nicht aus einem neuen Build. Ein manueller Test ist in dieser Phase
nicht erforderlich.

Weitere Dokumente: [Konzept](./SQLCipher_CustomBuild_Concept.md),
[Upstream](./SQLCipher_UpstreamAssessment.md),
[Versionen](./SQLCipher_DependencyVersions.md),
[Lizenzen](./SQLCipher_BuildLicenses.md),
[Authorizer und Browser](./SQLCipher_AuthorizerDesign.md).
