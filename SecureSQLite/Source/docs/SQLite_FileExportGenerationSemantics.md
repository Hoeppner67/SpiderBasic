# Snapshot-Datei-Export - Generationssemantik

## Kandidaten-Generation

Der Export verwendet `session.snapshot()`. Dadurch erhält der authentifizierte
Snapshot die bestehende sitzungsbezogene Snapshot-Generation. Mehrere Exporte
erzeugen getrennte Kandidaten-Generationen.

## Datenrevision

Der Export ruft keine SQL-Änderung auf. Datenrevision und Datenbankidentität
bleiben unverändert.

## Persistente Generation

Diese Phase besitzt kein IndexedDB-Head und erzeugt keinen persistenten
Snapshot-Head. Daher wird keine persistente Generation bestätigt oder erhöht.
Die NormalRestore-Vergleichsinformation des aktiven Kandidaten bleibt an die
bestehende `session.snapshot()`-Semantik gebunden.
