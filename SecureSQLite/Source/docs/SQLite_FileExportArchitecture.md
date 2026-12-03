# Snapshot-Datei-Export - Architektur

Die Implementierung liegt isoliert unter `src/phase0443_2/`.

## Komponenten

- `snapshot-file-exporter.mjs`: orchestriert Vorbereitung und Downloadstatus.
- `file-job-manager.mjs`: verwaltet maximal einen aktiven Datei-Job.
- `browser-download-adapter.mjs`: erzeugt Blob, Object-URL und Download-Anker.
- `export-lifecycle.mjs`: validiert Modul- und Datenbanklebenszyklus.

Der authentifizierte Snapshot wird ausschließlich über
`Phase0442a5Adapter`/`session.snapshot()` erzeugt. Es gibt keine zweite
HMAC- oder Formatimplementierung.

## Ablauf

1. Export-Job erzeugen.
2. Bestehende Snapshot-Gates verwenden.
3. Vollständigen authentifizierten Snapshot erzeugen.
4. Version, Profil, Längen und Counter prüfen.
5. Blob und Object-URL vorbereiten.
6. Expliziten Download durch Benutzerklick auslösen.
7. Job abschließen oder freigeben.

Die öffentliche `SQLite.pbi` und `Security.pbi` bleiben unverändert.
