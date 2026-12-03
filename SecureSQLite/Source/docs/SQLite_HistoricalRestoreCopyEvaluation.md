# Kopierverfahren - Bewertung

`sqlite3_backup()` wurde praktisch nachgewiesen:

- Quell- und Zieldatenbank mit unterschiedlichen DEKs.
- Unterschiedliche Datenbankidentitäten.
- Tabellen, View, Index, Trigger, Unicode, BLOB und Fremdschlüssel.
- Zielrebind auf neue Identität und Revision 1.
- Quellbestand unverändert.
- Zielintegrität und Fremdschlüssel bestanden.

`sqlcipher_export()`/ATTACH erzeugte in früheren Versuchen einen Klartext-
Zwischenbestand und wurde nicht verwendet. SQL-Dumps wurden wegen Struktur-
und Speicherproblemen verworfen. Rekey wurde nicht als Standardverfahren
eingesetzt, weil `sqlite3_backup` die bestehende verschlüsselte Zielverbindung
direkt verwendet.
