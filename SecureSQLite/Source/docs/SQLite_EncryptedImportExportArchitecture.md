# Verschlüsselter Import/Export - Architektur

## Zweck und Abgrenzung

Dieses Dokument beschreibt ausschließlich die geplante Architektur fuer
Snapshot-Dateiimport und -export. Es implementiert weder Import noch Export.
Phase 0.4.4.3.1 verwendet den konsolidierten Phase-.6b-Kandidaten:
SQLCipher 4.20.0, SQLite 3.54.1, OpenSSL 3.5.9 und Emscripten 7.0.1.

Der Kandidat ist in `dist/phase0442a5/sqlcipher.mjs` enthalten. Sein SHA-256
ist `debff2e5f46fe5ba94273a04d27f8e9de6681a751eaf108acc772af65d3043b3`;
das eingebettete WASM hat
`2c3bd8d4b532a335a71005dbff9d3ac35da906d8a4033ec337bda4332b6f8655`.

## Datenobjekte

**Authentifizierter Snapshot:** bestehendes binaeres Snapshotformat mit
Header, verschluesselter SQLCipher-Datenbank und HMAC-SHA-256. Er ist an einen
vorhandenen passenden 256-Bit-DEK gebunden und kein eigenstaendiges Backup.

**Vollstaendiges Backup:** zukuenftiges Paket mit Backup-Metadaten,
authentifiziertem Snapshot und Passwort- bzw. Recovery-Schluesselpaket.
Diese Implementierung bleibt bis zur fuer sich freigegebenen Passwort- und
Recovery-Architektur zurueckgestellt.

**Historische Wiederherstellung:** neue logische Datenbank mit neuer Zufalls-
Identitaet, neuem Zufalls-DEK, Revision 1 und eigener Snapshot-Generation.
Der aktuelle Datenbestand bleibt unveraendert.

## Empfehlung

Das vorhandene Format wird als Dateiformat wiederverwendet. Eine neue Container-
oder JSON-Spezifikation ist nicht erforderlich. Der Ablauf verwendet Blob,
ArrayBuffer, Uint8Array und Browser-Downloads als gemeinsame Basis.

Der Export liest die konsistente verschluesselte Hauptdatei aus MEMFS und baut
darueber das bestehende authentifizierte Snapshotformat auf. Der Import
verifiziert das Paket vollstaendig, bevor verschluesselte Datenbankbytes in
MEMFS uebernommen werden.

## Speicherprinzip

Der Adapter soll pro Operation nur eine kontrollierte, bestaetigte
verschluesselte Kopie zusaetzlich halten. Keine Base64-Codierung und keine
persistenten Klartext-Zwischendateien. Die bestehende 72-MiB-Evaluationsgrenze
gilt unveraendert. Kopien fuer Browser-Blobs und Uint8Array-Views sind als
Bewusstheitspunkte zu minimieren, aber fuer jede Future-Implementierung
messbar zu erfassen.

## Restore- und Lebenszyklusgrenzen

`NormalRestore` bleibt Standard. `TechnicalRecovery` bleibt bis zur persistenten
Speicherarchitektur zurueckgestellt. `HistoricalRestore` erzeugt eine neue
logische Datenbank und darf keine bestehende ersetzen oder als Bypass
offengelegt werden.

Jede asynchrone Dateioperation bekommt eine eindeutige Job-ID, eine
Generations-ID und ein Start-Epoch. Veraltete Ergebnisse duerfen den
Datenbankzustand nicht aendern.
