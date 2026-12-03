# Fehleratomarität

Ungültiger Header oder HMAC wird vor der temporären Datenbankübernahme abgewiesen.
Ein Fehler der historischen Kopie lässt den Quellbestand, dessen DEK und
Vergleichszustand unverändert. Das Ziel wird erst nach Kopie, Metadatenprüfung,
Integritätsprüfung und Foreign-Key-Prüfung zurückgegeben.

Nicht sicher bereinigbare Fehler führen zum Fail-closed-Verhalten des
Modulkontexts. Keine garantierte Speicherseinlöschung wird behauptet.
