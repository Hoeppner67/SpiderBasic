# CAS-Implementierung

CAS liest Dataset und prüft Identity, Head, ManagementRevision und DataRevision
innerhalb derselben Readwrite-Transaktion. Bei Abweichung wird die Transaktion
abgebrochen und `STORAGE_CONFLICT` zurückgegeben.
