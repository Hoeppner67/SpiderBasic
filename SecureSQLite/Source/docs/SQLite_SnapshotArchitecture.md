# Snapshot-Architekturentscheidung für Phase 0.4.4.2

Status: **Phase-0.4.4.1-Entwurf, in Phase 0.4.4.2 als isolierter Prototyp
teilweise umgesetzt und geprüft; keine Produktionsfreigabe**. Nur künstliche
Daten; die gegenwärtige öffentliche `SQLite::`-Schnittstelle bleibt
unverändert. Ergebnisse und Grenzen:
[Phase0442_Report.md](./Phase0442_Report.md).

## Exportarten

1. **Interner Snapshot:** vollständige verschlüsselte Hauptdatei als
   `Uint8Array` ausschließlich innerhalb von JavaScript; kein Download, keine
   Übergabe binärer Daten an SpiderBasic und keine Klartextkopie. Zweck ist
   später die Speicherung in IndexedDB.
2. **Öffentlicher Dateiexport:** später nur durch explizite Benutzeraktion und
   separat bestätigte Fehlerbehandlung. Eine verschlüsselte Datenbankdatei
   allein ist keine vollständige Sicherung mit Schlüsselpaketen und Metadaten.
3. **ExportMemory:** nicht unterstützt; keine Base64-Ersatzschnittstelle.

## Bevorzugter Ablauf

Für den untersuchten, einzelnen MEMFS-Datenbestand: `DELETE` setzen und
zurücklesen; ausschließlich eine kontrollierte Verbindung und vertrauenswürdige
Operationen zulassen. Einen Snapshot nur erzeugen, wenn die Datenbank geöffnet,
ihre Identität und der Modus bekannt, `sqlite3_get_autocommit() != 0` und
keine aktiven SQLite-Statements vorhanden sind. Bei Abweichung scheitern,
niemals selbst `COMMIT` oder `ROLLBACK` ausführen. Die verschlüsselte
Hauptdatei synchron aus MEMFS kopieren; dann erst ein vollständiges
`Uint8Array` mit der zu diesem Zustand gehörenden Identität und Revision
bereitstellen. Ein materialisiertes Ergebnis wird nicht verworfen.

Unter diesen getesteten Bedingungen ist Schließen nicht nötig. Das synchrone
Kopieren ist auf demselben JavaScript-Thread nicht durch andere Tasks
unterbrechbar; das gilt **nicht** für Worker, weitere Verbindungen, Reentranz,
direkte FS-/WASM-Zugriffe oder beliebiges JavaScript derselben Origin. Die
spätere Implementierung muss diese Zugriffe ausschließen bzw. koordinieren.
Für asynchrone Initialisierung, Speicherung, Schließen und Mehrfachanforderungen
ist ein zentraler zustandsgeprüfter Operations- und Lebenszyklusmechanismus je
Datenbestand notwendig; kein zweiter konkurrierender LockManager. Eine
Speicherung nach dem synchronen Kopieren muss spätere Schreibvorgänge nicht
blockieren, aber Generationen und Reihenfolge korrekt behandeln.

Der frühere Probeparameter für aktive Statements war **nur
Testinstrumentierung**. Der isolierte Phase-0.4.4.2-Prototyp zählt offene
Statements über `sqlite3_next_stmt()` und prüft `sqlite3_close()`; die
öffentliche Schnittstelle wurde dadurch nicht erweitert. Das belegt keine
vollständige Überwachung aller Zugriffe im Produkt.

## Künftiger Persistenzvertrag

Gedanklicher interner Vertrag: `{dataId, generation, revision, bytes}`.
`dataId` muss kryptographisch an den authentifizierten Datenbestand und die
Metadaten gebunden werden, nicht nur als frei veränderlicher IndexedDB-Wert.
Die Revision muss **atomar mit jeder bestätigten relevanten Änderung** in
derselben SQLite-Transaktion entstehen, einschließlich Autocommit,
Schemaänderungen und SQL mit Seiteneffekten; Rollback darf sie nicht
fortschreiben. Die vollständige Erfassung und Behandlung von Savepoints,
Triggers, Konflikten, Schreibzugriffen über mehrere Verbindungen und
Revisionsexhaustion ist noch nicht nachgewiesen. SQL-Textanalyse genügt nicht.

Generation und Revision beim Kopieren gemeinsam erfassen. Später neue
Generation und zugehörige Metadaten in **einer** IndexedDB-Transaktion
schreiben, Transaktionsabschluss abwarten, anschließend lesend verifizieren
und die vorherige gültige Generation bis zum bestätigten Erfolg erhalten.
Fehler und konkurrierende oder veraltete Speicheraufträge dürfen den letzten
bestätigten Stand nicht überschreiben. Wiederherstellung muss Authentizität,
Identität, Integrität und Revisionsbeziehung prüfen; Formatversionierung,
Quota, Abbruch, Datenmigration und Konfliktpolitik sind zu spezifizieren.
IndexedDB wurde nicht implementiert oder getestet.

Seitenauthentifizierung und Metadatenbindung verhindern allein **keinen
Rollback** auf eine ältere gültige Gesamtsicherung. Dafür ist ein unabhängig
geschützter monotoner Anker nötig; ohne ihn ist Rollback-Erkennung nur im
Rahmen eines separat vertrauten Sitzungszustands möglich.

## Voraussetzungen vor Umsetzung

Die aktuelle öffentliche SQL-Schnittstelle kann die hier notwendigen
Invarianten nicht erzwingen. Der interne Phase-0.4.4.2-Prototyp ergänzt eine
Authorizer-Brücke und einen begrenzten Snapshot-/IndexedDB-Ablauf, aber keinen
validierten Revisionsmechanismus, keinen Anti-Rollback-Anker und keine
Produktionsintegration. Ein fehlgeschlagener Snapshot darf weder
unbestätigte Änderungen verwerfen noch eine frühere Sicherung ersetzen.
Sicherheitsgrenzen und notwendige WASM-Änderungen:
[Export](./SQLite_ExportSecurity.md),
[Authorizer](./SQLite_SQLAuthorizerAssessment.md),
[Konsistenz](./SQLite_SnapshotConsistency.md).
