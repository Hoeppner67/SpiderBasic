# IndexedDB-Konkurrenz

Web Locks werden später als exklusiver Benachrichtigungs-/Session-Lock ergänzt.
BroadcastChannel ist nur Benachrichtigung. Compare-and-Swap bleibt innerhalb
der Readwrite-Transaktion verbindlich. Bei fehlender Web-Locks-Unterstützung
ist Fail-closed erforderlich.
