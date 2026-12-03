# Persistente Generationssemantik

Datenrevision und Snapshot-Generation werden getrennt. Eine Snapshot-Erzeugung
erhöht keine Datenrevision. Eine fehlgeschlagene Speicherung erhöht keine
bestätigte Generation. Jede neue Bestätigung erzeugt eine neue eindeutige
Snapshot-Generation und Verwaltungsrevision.
