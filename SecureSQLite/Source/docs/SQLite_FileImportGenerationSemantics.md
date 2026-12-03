# Datei-Import - Generationssemantik

Ein Import ist keine SQL-Schreibtransaktion und erhöht die Datenrevision nicht.
Die authentifizierte Datenrevision wird durch NormalRestore übernommen.

Die importierte Snapshot-Generation, die sitzungsbezogene Bestätigung und eine
spätere persistente Generation bleiben getrennt. Diese Phase erzeugt keinen
persistenten IndexedDB-Head.
