# Finales Datei-/Snapshot-Lifecycle

Die gemeinsamen Zustände trennen Vorbereitung, Dateiverarbeitung,
Authentifizierung, Bestätigung, Datenbankverarbeitung, Commit-Punkt,
Abschluss, Abbruch, Stale und Cleanup. Ein verspäteter asynchroner Abschluss
darf keinen freigegebenen oder fehlerhaften Zustand reaktivieren.
