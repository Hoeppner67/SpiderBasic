# Schlüssel-Eigentümerschaft für HistoricalRestore

Der aktuelle KeyManager bleibt Eigentümer des Quell-DEK. HistoricalRestore
dupliziert den Schlüssel intern für eine temporäre historische Quellverbindung.
Der Schlüssel wird nicht als Zeichenkette oder öffentliche API exportiert.
Der aktuelle Datenbestand behält seine Schlüssel-Eigentümerschaft.

Die temporäre Quellverbindung wird nach dem Backup geschlossen und freigegeben.
Die Ziel-Datenbank erhält einen unabhängig erzeugten DEK über
`KeyManager.create()`. Das Ziel wird erst nach erfolgreicher Kopie und
Metadaten-/Integritätsprüfung registriert.
