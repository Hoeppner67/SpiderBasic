# Snapshot-Datei-Export - Speicher

Der Export verwendet den bestehenden authentifizierten Snapshot-Puffer.
Danach erzeugt `Blob` eine Browser-Ressource. Der Browser kann unabhängig vom
JavaScript-Code zusätzliche interne Kopien erzeugen; Zero-Copy wird nicht
behauptet.

Der vorhandene Snapshot-Puffer wird bis zur kontrollierten Job-Freigabe
beibehalten. Object-URLs werden begrenzt verzögert freigegeben. Die
Freigabezeit ist in `BrowserDownloadAdapter` konfigurierbar und beträgt
standardmäßig 30 Sekunden.

Es werden keine Base64-, JSON-, String- oder persistenten Klartextkopien
verwendet. Die verschlüsselte Datenbankgrößengrenze bleibt bei 72 MiB.
