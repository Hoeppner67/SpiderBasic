# Backup-Fault-Injection

Getrennt gebauter Kandidat:
`dist/phase0443_5b-fault/sqlcipher.mjs`.

Prüffälle:

1. Backup init
2. Schritt vor erstem Erfolg
3. Partieller Schritt
4. Busy/Locked
5. Backup finish
6. Zielmetadaten
7. Zielverifikation
8. Cleanup

Alle Fehler wurden gegen synthetische Source-/Target-Datenbanken ausgeführt.
Keine reguläre Produktionsschnittstelle enthält den Fault-Export.
