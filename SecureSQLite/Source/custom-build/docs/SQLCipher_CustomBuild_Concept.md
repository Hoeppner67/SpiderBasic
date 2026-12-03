# Konzept: eigener SQLCipher-WASM-Build

Stand: 25.11.2026. **Konzept, kein Build und keine Produktionsfreigabe.**
Phase 0.4.4.2 bleibt zurückgestellt. Es werden weder vorhandene Vendor-Dateien
ersetzt noch `SQLite.pbi`, die öffentliche API oder die IDE-Anbindung geändert.
Nur künstliche Testdaten verwenden.

## Entscheidung für Phase 0.4.S.2

Ausgangspunkt ist der bestehende Release-Commit der
[7mind-Portierung](./SQLCipher_UpstreamAssessment.md); die JavaScript-Bridge
und der Wrapper bleiben möglichst erhalten. Empfehlung: lokale Linux-Umgebung
in **WSL2 mit Nix-Flake**, zunächst ein isolierter Referenzbau mit
Emscripten 4.0.12, SQLCipher 4.9.0 und OpenSSL 3.3.2. Diese veralteten
Komponenten dienen ausschließlich dem Vergleich, nicht dem Einsatz.
Erst danach in getrennten Schritten SQLCipher 4.20.0 mit dessen SQLite 3.54.1,
OpenSSL 3.5 LTS und Emscripten 7.0.1 untersuchen. Stand heute ist 3.5.9
veröffentlicht; für 3.5.10 sind sicherheitsrelevante Fixes angekündigt.
Die Auswahl muss unmittelbar vor dem Build erneut geprüft werden.
[Versionen und Sicherheitslage](./SQLCipher_DependencyVersions.md).

Keine Installationen wurden ausgeführt. Erforderliche Komponenten und
zustimmungspflichtige Befehle: [Build-Umgebung](./SQLCipher_BuildEnvironment.md).
Auch eine spätere Cloud-Ausführung oder das Hochladen von Projektcode ist
nicht durch dieses Konzept autorisiert.

## Stufen und Gates

1. **Referenz:** genaue Quell- und Werkzeugstände samt Änderungen, Hashes,
   Lizenzen und Buildlog erfassen; funktional und, falls möglich, bitweise
   gegen die aktuelle Evaluation vergleichen.
2. **Bibliotheken:** isoliert SQLCipher und dessen integriertes SQLite
   aktualisieren, anschließend OpenSSL; nach jedem Schritt Regressionen und
   verschlüsselte Dateikompatibilität testen. SQLite nicht separat ersetzen.
3. **Toolchain:** Emscripten separat aktualisieren, Ausgaben, Fehlermeldungen,
   BigInt, Speicherwachstum und Browser-/IDE-Einbindung vergleichen.
4. **C-/JS-Erweiterung:** minimale interne Adapter für kontrollierte
   Schlüsselübergabe, Statementinspektion und Authorizer; erst danach
   zusätzliche Schnittstellen/Policy nach explizitem Sicherheitsreview.
5. **Abnahme:** künstliche Daten, unabhängige Builds und komplette
   Teststrategie; keine Aktualisierung der Vendor-Dateien ohne gesonderte
   Entscheidung und vollständige Nachweise.

Lokale Artefakte sollen zukünftig unter `custom-build` in eigenen
Arbeitsverzeichnissen entstehen. Die Upstream-Skripte löschen `dist` und
`target`; sie dürfen **nie** im bestehenden Evaluationswurzelverzeichnis
ausgeführt werden. Keine Build-Quellarchive oder Build-Ausgaben wurden in
dieser Phase angelegt.

## Kompatibilität und Tests

Die vorhandene Bridge lädt den Adapter asynchron und ruft SQL synchron auf.
Der Adapter verwendet zahlreiche direkte `_sqlite3_*`-Exports, `FS`,
WASM-Speicherzugriff, BigInt und den `SQLiteDatabase`-Wrapper. Ein neuer Build
muss diese internen Verträge beibehalten oder hinter einer gleichartigen
internen Fassade ersetzen. Insbesondere Close-/Finalize-Rückgabewerte,
Pointer-Lebensdauer, Key-Setup und Fehlercodes sind zu prüfen. Die IDE
benötigt weiterhin die vorhandene lokale `.js`-Ressourcenkopie, da ihr Server
`.mjs` mit falschem MIME-Typ ausliefert. Keine neue öffentliche Funktion.

Testgates: bestehende 12 Node-Regressionen, 18 Browserkernprüfungen, Bridge,
134 kompilierte SpiderBasic-Prüfungen und alle Snapshotprüfungen. Zusätzlich
Policy-Umgehung einschließlich `ATTACH`, `DETACH`, PRAGMAs, `VACUUM INTO`,
Trigger/Views, Reprepare und unbekannter Aktionen; Engine-Statements,
Close-/Finalize-Fehler, falsche Schlüssel, beschädigte Seiten, Entropieausfall,
OOM, CSP und tatsächlicher Edge- sowie IDE-F5-Lauf. Ein manueller Test muss
die konkret zu ladende Datei benennen. Die bisherige Version ist eine
funktionale Vergleichsbasis, kein sicherheitstechnischer Produktionsmaßstab.

Details: [Exporte](./SQLCipher_WASM_Exports.md),
[Authorizer](./SQLCipher_AuthorizerDesign.md),
[Reproduzierbarkeit](./SQLCipher_Reproducibility.md),
[Lizenzprüfung](./SQLCipher_BuildLicenses.md).
