# Speicherfehlerbehandlung

JavaScript-, Blob-, WASM-, MEMFS- und SQLite-Allokationsfehler müssen durch
existierende Job-/Lifecycle-Gates kontrolliert abgelehnt werden. Ein Prozess-
Abbruch kann nicht zuverlässig abgefangen werden.
