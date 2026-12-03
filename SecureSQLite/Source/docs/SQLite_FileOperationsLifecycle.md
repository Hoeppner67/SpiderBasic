# Gemeinsamer Dateioperations-Lebenszyklus

Dateioperationen verwenden `FileJobManager` und teilen maximal einen aktiven
Job. Zustände umfassen Vorbereitung, Einlesen, Authentifizierung,
Benutzerbestätigung, Datenbankverarbeitung, Abschluss, Abbruch, Fehler,
veraltete Operation und Ressourcenfreigabe.

Ein verspäteter Export-, Import- oder HistoricalRestore-Ergebnis darf keine
freigegebene Datenbank oder Schlüsselinstanz reaktivieren.
