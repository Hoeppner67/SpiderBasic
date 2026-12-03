# Phase 0.4.4.3.2 - Verschlüsselter Datei-Export

## Status

Die isolierte JavaScript-Implementierung des authentifizierten
Snapshot-Dateiexports wurde ergänzt. Die öffentliche `SQLite.pbi` und
`Security.pbi`, Vendor-Dateien, Import, HistoricalRestore und Backup-Pakete
wurden nicht verändert.

## Implementierte Architektur

Die Module liegen unter `src/phase0443_2/`:

- `snapshot-file-exporter.mjs`
- `file-job-manager.mjs`
- `browser-download-adapter.mjs`
- `export-lifecycle.mjs`

Der Export nutzt die bestehende `session.snapshot()`-Erzeugung und HMAC-
Implementierung. Es gibt keine zweite Snapshot-Authentifizierung.

Der Browser erhält einen Blob mit `.sbsnap` und Vendor-MIME sowie einen
generischen Fallback. Der Standarddateiname enthält nur Datum und Uhrzeit,
keine Identität, Revision, Generation oder Dateninhalte.

## Dateiformat

Das bestehende Format ist unverändert:

- Header 56 Byte,
- verschlüsselte Datenbank bis 72 MiB,
- HMAC 32 Byte,
- maximal 75.497.560 Byte,
- Profil 1,
- Formatversion 1.

Der Widerspruch in der früheren Dokumentation wurde korrigiert.

## Generations- und Lebenszyklussemantik

Mehrere Exporte erzeugen bestehende Snapshot-Kandidaten und Snapshot-
Generationen. Datenrevision und Identität bleiben unverändert. Es wird kein
persistenter IndexedDB-Head erzeugt oder bestätigt.

Jobs sind `Started`, `Preparing`, `DownloadReady`, `DownloadTriggered`,
`Cancelled`, `Failed`, `Stale` oder `Released`. `DownloadTriggered` bestätigt
nur die Browser-Auslösung, nicht die dauerhafte Speicherung.

## Speicher

Es werden keine Base64-/JSON-/String-Kopien der Datenbank erzeugt. Der
Browser kann unabhängig davon zusätzliche Blob-/Download-Kopien erstellen.
Ein Zero-Copy-Verhalten wird nicht behauptet.

## Tests

Die Gesamtsuite bestand 65/65 Node-Prüfungen. Die fokussierte Export-Suite
bestand 5/5. Geprüft wurden Byteexakter Blob-Nachweis, neutraler Dateiname,
mehrere Exporte, gleiche Datenrevision, gleichzeitige Jobs, Close vor
Download-Auslösung und Snapshot-Roundtrip.

Tatsächlicher Edge-Download: PASS. Der etablierte DevToolsActivePort-Runner
startete Edge 158.0.4370.45, löste den Page-Download aus und erzeugte eine
20.568-Byte-.sbsnap-Datei. Die SHA-256-Werte von Download, Blob und
Referenzbericht waren identisch. Der Browser-Report meldete keine externen
Requests.

## Verbleibende Grenzen

- Kein manueller Desktop-Dateispeicherungsnachweis; tatsächlicher Download war
  headless Edge/CDP.
- Kein Browser-Reload-/Page-Cleanup-Nachweis.
- Browser-Performance-Messung nicht separat zur Node-Messung.
- Keine Datei-Importimplementierung.
- Keine Produktionspersitenz oder Password-/Recovery-Pakete.
- Keine öffentliche SpiderBasic-Integration.
- NoAntiRollback bleibt unverändert.

## Empfehlung

Die Implementierung kann für synthetische Node-/Unit-Evaluierung als erster
Export-Meilenstein betrachtet werden. Vor Phase 0.4.4.3.3 muss ein erfolgreicher
tatsächlicher Edge-Download mit heruntergeladener Datei und SHA-256-Nachweis
vollzogen oder als verbindlich offen dokumentiert werden.
