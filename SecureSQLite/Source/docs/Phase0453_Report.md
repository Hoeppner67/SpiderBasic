# Phase 0.4.5.3 – Zwischenstand und Blocker

## Ergebnis

Die vom Auftraggeber erteilte eingeschränkte Entwicklungsfreigabe für
0.4.5.3 wird akzeptiert. Das ursprüngliche fehlerhafte Browser-Ownership-
Fixture bleibt BLOCKED und ist für Phase 0.4.5.6 vorgemerkt.

Die notwendige Vorprüfung wurde mit synthetischen Daten in integriertem
VS-Code-Chromium 150 ausgeführt: ein IndexedDB-Commit wurde bestätigt,
ein Replay mit geänderter `expectedDataRevision` meldete
`STORAGE_CONFLICT`, und ein echter Transaktionsabbruch nach
`commit_after_snapshot_put` meldete `STORAGE_TRANSACTION_ABORTED`.
Nach Öffnen einer neuen Engine-Verbindung war Head 2 erhalten, Snapshot 2
vorhanden und weder Snapshot 3 noch dessen Commit-Datensatz vorhanden.

Mit dem unveränderten SQLCipher-Kandidaten wurde ein bestehender
NormalRestore im selben Session-Kontext getestet. Synthetische relationale
Daten mit Unicode und BLOB wurden wiederhergestellt; `integrity_check`
war `ok` und `foreign_key_check` leer. Ein manipuliertes Tag wurde mit
`ERR_SNAPSHOT_AUTH` vor jedem instrumentierten `FS.writeFile` abgelehnt.
Dies ist **kein** Nachweis für eine IndexedDB-Integration oder Reload.

## Offene Sicherheits- und Integrationsbefunde

- **Generationslücke nach Commit-Abbruch:** Der aktuelle Adapter bestätigt
  seinen lokalen Generationszähler beim Erzeugen des Snapshots. Praktische
  Reproduktion: persistenter Head 1; Snapshot 2 wird erzeugt, dessen
  IndexedDB-Commit nach Snapshot-Put abgebrochen; nächste Snapshot-Erzeugung
  liefert Generation 3; IndexedDB lehnt sie als ungültigen Nachfolger von
  Head 1 mit `STORAGE_CONFLICT` ab. Die persistente Generation muss von der
  vorbereiteten Generation getrennt koordiniert werden.
- **Restore-Kontext nach Reload:** NormalRestore verlangt eine geschlossene
  Quellsitzung mit privatem, bestätigtem Vergleichszustand; dieser geht beim
  Seitenreload verloren. Die bestehende Restore-Policy lässt fehlenden
  Vergleichszustand nicht aus einem Snapshot rekonstruieren. Eine Lösung
  benötigt eine explizit sicherheitsgeprüfte Entscheidung zum Aufbau eines
  zulässigen Restore-Kontexts; ein alternativer Restore-Pfad oder ein
  Überspringen der Prüfung wäre nicht auftragskonform.

Als unabhängige technische Grundlage wurde `readHeadAndSnapshot` in der
Storage-Engine ergänzt. Die Methode liest Head und referenzierten Snapshot in
derselben readonly-Transaktion und meldet fehlenden/ungültigen Head und
fehlenden Snapshot ausdrücklich. Ein Chromium-Test prüfte gültigen Readback
nach neuer Verbindung, beide Fehlerfälle, ungültige Identität sowie ein
konsistentes Paar während eines gleichzeitigen Commits. Dies ist noch keine
HMAC- oder Metadatenvalidierung.
Die reproduzierbare Browser-Regression liegt in
`tests/phase0453-indexeddb-read.mjs`; ihr Import nach Seitenreload bestand
alle vier Prüfschritte und bereinigte ihre synthetische Testdatenbank.

Eine interne Persistenzkomponente wurde nicht implementiert.
Initiale Persistenz, persistenter Roundtrip, Reload und die zugehörigen
Integrationstests sind **nicht bestanden**. Der maschinenlesbare Bericht
`tests/phase0453-browser-result.json` enthält nur die tatsächlichen
Vorprüfungen und markiert die übrigen Fälle ausdrücklich.

## Regressionen, Artefakte und Grenzen

Nach der Engine-Leseergänzung: Node-Gesamtsuite **87/87 PASS**, Syntaxcheck
PASS. Die neue Methode verändert weder Init- noch Commit-Transaktionspfade;
die früheren Fault-Matrix-Ergebnisse bleiben hierfür relevant. Es erfolgte
keine Änderung am Adapter, WASM, an Bibliotheken oder öffentlichen
SpiderBasic-Modulen. Eine Suite nach vollständiger Integration ist mangels
Implementierung nicht ausgeführt.

Engine-SHA-256 nach Leseergänzung:
`3031EA061244D1F8E89C24DE27380DE0CCEEC58E43D7F8D7428FB29D4E88A30E`.

- SQLCipher JavaScript SHA-256:
  `57522152F9C1A0094346599F4301A4A16197B82551068F59A3949FC658B5013F`
- Vorhandenes extrahiertes WASM SHA-256:
  `29F23A15901BE98F9A42731EA42D9D903A89DA9FFE8858C5A27F4311E9801A44`
- Extrahiertes WASM: 3.216.436 Byte.

Die früheren 0.4.5.2b/c-Nachweise zu unveränderten Komponenten bleiben
erhalten. Edge-Gesamtsuite, vollständiger Browserneustart, Prozessabbruch,
echte Quota, große Speichermatrix/Restore, Performance, Mobile und historische
Kompatibilitätssuiten wurden auftragsgemäß nicht wiederholt und bleiben für
spätere Prüfphasen, insbesondere 0.4.5.6, offen.

**Empfehlung Phase 0.4.5.4: NEIN.** Die Sicherheits- und Integrationskriterien
sind nicht erfüllt. Keine Produktionsfreigabe.
