# Manueller Edge-Snapshot-Download-Test

## Voraussetzungen

- Windows 11 mit Microsoft Edge.
- Lokaler Projektpfad:
  `C:\Users\Thors\Documents\Entwicklung\SpiderBasic\evaluation\sqlcipher-wasm`.
- Nur synthetische Testdaten.

## Start

Aus einem PowerShell-Fenster:

```powershell
Set-Location "C:\Users\Thors\Documents\Entwicklung\SpiderBasic\evaluation\sqlcipher-wasm"
python.exe -m http.server 41732 --bind 127.0.0.1
```

Danach in Edge:

`http://127.0.0.1:41732/examples/browser/Phase0443_2_FileExportTest.html`

## Klickfolge

1. `Kandidat initialisieren`.
2. Warten bis `Bereit`.
3. `Snapshot vorbereiten`.
4. Die angezeigten Werte prüfen:
   - Snapshot-Profil `phase5`
   - Datenrevision vor/nach dem Export
   - Kandidaten-Generation
   - Dateiname
   - Dateigröße
   - Snapshot- und Blob-SHA-256
5. `Download auslösen` durch echten Benutzerklick.
6. Die `.sbsnap`-Datei in einem bekannten lokalen Ordner speichern.
7. `Bericht kopieren` verwenden und den JSON-Inhalt als
   `reference-report.json` speichern.

`DownloadTriggered` bestätigt nur die Auslösung. Keine dauerhafte Speicherung
oder vollständig geschriebene Datei darf daraus abgeleitet werden.

## PowerShell-Prüfung

Dateiname an den tatsächlichen Download anpassen:

```powershell
Get-Item ".\SecurityLibrary-Snapshot-20261126-190820.sbsnap" |
    Select-Object Name, Length

Get-FileHash ".\SecurityLibrary-Snapshot-20261126-190820.sbsnap" -Algorithm SHA256
```

## Unabhängige Projektprüfung

```powershell
Set-Location "C:\Users\Thors\Documents\Entwicklung\SpiderBasic\evaluation\sqlcipher-wasm"
node.exe scripts\verify-exported-snapshot.mjs `
    ".\SecurityLibrary-Snapshot-20261126-190820.sbsnap" `
    ".\reference-report.json"
```

Der Verifikationsbefehl prüft Bytegröße, SHA-256, Magic, Profil, Formatversion,
Algorithmus-ID, deklarierte Datenbanklänge, Header-/HMAC-Länge und zusätzliche
Bytes. Er kann den HMAC ohne DEK nicht kryptographisch validieren.
