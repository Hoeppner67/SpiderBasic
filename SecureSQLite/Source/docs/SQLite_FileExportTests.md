# Snapshot-Datei-Export - Testdokumentation

## Ausgeführt

- `.sbsnap`-Blob und neutraler Dateiname: bestanden.
- Header, Profil 1, HMAC-format und Länge: bestanden.
- Mehrere Exporte und unveränderte Datenrevision: bestanden.
- Aktive Exportanfrage als BUSY: bestanden.
- Close vor Downloadauslösung: bestanden.
- Existing-Snapshot-Roundtrip: bestanden.
- Neutraler Standarddateiname: bestanden.
- Export bei 64 KiB/1 MiB/8 MiB/32 MiB/64 MiB: Performance-Messungen folgen
  der tatsächlichen Begrenzung der Node-Laufzeitumgebung.

## Noch nicht ausgeführt

- Tatsächlicher Microsoft-Edge-Download: PASS; Edge 158.0.4370.45 über DevToolsActivePort.
- Tatsächlich erzeugte lokale heruntergeladene Datei: PASS; SHA und Größe bestätigt.
- Edge-CDP-Downloadstatus: PASS; `DownloadTriggered`.
- Vollständige Browser-Reload/Cleanup-Prüfung.

Ein erfolgreicher Unit- oder Blob-Test ersetzt keinen tatsächlichen
Browser-Download-Nachweis.
