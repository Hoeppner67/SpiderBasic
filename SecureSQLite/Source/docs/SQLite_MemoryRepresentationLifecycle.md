# Repräsentationslebensdauer

Snapshot-Puffer existieren während Erzeugung, HMAC, Blob und Downloadbereit-
schaft. Nach Close/Release werden temporäre Datenbankdateien gezielt entfernt.
WASM Linear Memory kann nach Freigabe intern wiederverwendbar bleiben.
