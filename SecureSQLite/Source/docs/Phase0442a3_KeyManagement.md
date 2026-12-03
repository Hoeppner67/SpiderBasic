# Phase 0.4.4.2a.3 – interne Schlüsselverwaltung

## Status und Umfang

Diese Implementierung ist ein isolierter Evaluationskandidat unter
`evaluation/sqlcipher-wasm`. Sie ändert weder Vendor-Dateien noch die
ursprüngliche SecurityLibrary oder die öffentliche `SQLite.pbi`-Schnittstelle.
Alle Laufzeitprüfungen verwenden künstliche Testdaten. Es besteht keine
Produktionsfreigabe.

## DEK-Lebenszyklus

`KeyManager` erzeugt Datenverschlüsselungsschlüssel mit genau 32 Bytes über
Web Crypto `getRandomValues`; es gibt keinen Zufalls-Fallback. `adopt` prüft
die Länge und erstellt eine isolierte Kopie des übergebenen Arrays. Der
Aufrufer bleibt für die Bereinigung seines Quellarrays verantwortlich.

Jeder Schlüssel wird einer internen Objektidentität und einer monotonen
Generation zugeordnet. Scoped Operations dürfen parallel laufen. Beim Release
werden neue Operationen gesperrt, aktive Vorgänge abgewartet und Ergebnisse
aus einer inzwischen ungültigen Generation verworfen. Der Schlüssel wird
erst nach erfolgreichem Datenbank-Close überschrieben. Bei Close-Fehlern
bleibt er in einem nicht verwendbaren Fehlerzustand erhalten; ein späterer
erfolgreicher Close kann die Freigabe abschließen.

Die optionale HKDF-Vorbereitung erzeugt einen nicht exportierbaren HMAC-
`CryptoKey` mit festem, versionsgebundenem Kontext. Dieser Schlüssel wird
nicht exportiert, gespeichert oder für Datenbankzugriffe verwendet.

## SQLCipher-Rohschlüsselbrücke

SQLCipher 4.20.0 interpretiert die 32 Bytes nicht automatisch als Rohschlüssel:
`sqlite3_key_v2()` benötigt dafür die ASCII-Darstellung
`x'` + 64 Hexzeichen + `'` (67 Bytes). Die C-Brücke validiert die 32-Byte-
Eingabe, erzeugt dieses Format selbst, ruft SQLCipher über einen verwalteten
Handle auf und überschreibt den temporären Formatpuffer. Der JavaScript-
Transfer prüft Heap-Grenzen, verwendet nach möglichem WASM-Speicherwachstum
die aktuelle `HEAPU8`-View, überschreibt den Transferpuffer und gibt ihn frei.

Neue und bestehende Datenbanken verwenden getrennte C-Funktionen. Für neue
Dateien wird zusätzlich vor `sqlite3_open_v2()` der aktive VFS mit
`xAccess(SQLITE_ACCESS_EXISTS)` geprüft: der Laufzeittest zeigte, dass
`SQLITE_OPEN_EXCLUSIVE` allein in der eingesetzten WASM-VFS-Konfiguration
eine bereits vorhandene Datei nicht zuverlässig ablehnte. Bestehende Dateien
werden ohne `CREATE` geöffnet und bei falschem Schlüssel nicht entfernt.

Nach Schlüsselsetzung wird die Datenbank tatsächlich gelesen; bei bestehenden
Dateien folgen SQLCipher-, SQLite- und Foreign-Key-Integritätsprüfungen.
Erfolgreiches `sqlite3_key_v2()` allein gilt nicht als
Schlüsselauthentifizierung.

## Grenzen

- Ein WASM-Trap macht die Modulinstanz unbrauchbar. In diesem Abbruchpfad
  erfolgen keine weiteren WASM-Freigaben; temporärer WASM-Speicher kann daher
  bis zum Ende der Modulinstanz belegt bleiben.
- Das Überschreiben des JavaScript- und Formatpuffers garantiert nicht, dass
  keine Kopien in SQLCipher-internen oder vom Compiler erzeugten Puffern
  verbleiben.
- Die bestehende SQLCipher-/OpenSSL-Buildkonfiguration verwendet OpenSSL
  3.5.9. Dessen Sicherheits- und Lieferketteneignung wurde in dieser Phase
  nicht neu bewertet.
- Snapshot-Anti-Rollback, ein unabhängiger monotoner Trust Anchor,
  persistente Schlüsselablage und Produktionsintegration sind nicht Teil
  dieser Implementierung.

Prüfergebnisse und Freigabeschranken:
[Phase0442a3_Report.md](./Phase0442a3_Report.md) und
[Phase0442a3_AcceptanceMatrix.md](./Phase0442a3_AcceptanceMatrix.md).
