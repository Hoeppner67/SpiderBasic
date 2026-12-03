# Datei-Import - Speicher

Der Import liest zuerst höchstens 56 Byte Header und prüft danach Dateigröße
und Gesamtformat. Das vollständige Einlesen erzeugt einen kontrollierten
ArrayBuffer/Uint8Array. Der vorhandene Restore-Pfad erzeugt zusätzlich eine
sichere Owned Copy für die Snapshot-Parsierung.

Browserinterne Blob-/ArrayBuffer-Kopien bleiben nicht vollständig kontrollierbar.
Es werden keine Base64-, JSON- oder Klartextdatenbankdateien erzeugt.
