# Vollstaendiges Backup-Paket

## Status

Phase 0.4.7 implementiert und prueft ein internes, passwortgeschuetztes
Backup-Paket fuer die isolierte Entwicklungsphase. Es gibt keine
Produktionsfreigabe. Das Paket ist keine SpiderBasic-PBI- oder
Benutzeroberflaechenfunktion.

## Dateiformat `SBBACK01`, Version 1

Alle Zahlen sind unsigned Big-Endian. Das Format ist kanonisch: Es gibt
keine optionale Padding-, JSON-, Text- oder Erweiterungssektion. Ein Paket
mit unbekannten Flags, Algorithmen, Versionen, fehlenden Bytes oder
angehaengten Bytes wird abgewiesen.

| Offset | Laenge | Feld |
|---:|---:|---|
| 0 | 8 | Magic `SBBACK01` |
| 8 | 2 | Formatversion `1` |
| 10 | 2 | Flags/reserviert, muss `0` sein |
| 12 | 4 | Headerlaenge `120 + Operations-ID-Laenge` |
| 16 | 8 | Gesamte Paketlaenge einschließlich Paket-HMAC |
| 24 | 16 | Dataset-Identitaet aus dem authentifizierten Snapshot |
| 40 | 16 | Schluesselidentitaet aus dem Key-Envelope |
| 56 | 8 | Snapshot-Generation |
| 64 | 8 | Datenrevision |
| 72 | 8 | Commit-Managementrevision |
| 80 | 8 | vorherige Snapshot-Generation; beim Genesis-Commit `0` |
| 88 | 8 | vorherige Datenrevision; beim Genesis-Commit `0` |
| 96 | 8 | vorherige Managementrevision; beim Genesis-Commit `0` |
| 104 | 2 | Operations-ID-Laenge, 1 bis 256 |
| 106 | 2 | Key-Envelope-Laenge, exakt 124 |
| 108 | 8 | Snapshot-Laenge |
| 116 | 4 | reserviert, muss `0` sein |
| 120 | variabel | kanonische ASCII-Operations-ID `[A-Za-z0-9._:-]` |
| Headerende | 124 | unveraendertes Key-Envelope `SBKEY001` |
| danach | 32 | authentifizierter Commit-Tag |
| danach | Snapshot-Laenge | vollstaendiger authentifizierter Snapshot einschließlich Snapshot-HMAC |
| Paketende - 32 | 32 | Backup-Paket-HMAC ueber alle vorangehenden Paketbytes |

Die maximale Snapshot-Laenge folgt aus dem bestehenden 72-MiB-Limit fuer
verschluesselte Datenbankdateien. Die maximale Paketlaenge ist 75.498.124
Bytes. Das Paket wird vor Passwort-KDF, SQLCipher-Open und weiteren
ressourcenintensiven Operationen vollstaendig kopiert und strukturell
validiert; jede deklarierte Laenge wird gegen diese Grenzen und die
tatsaechliche Paketlaenge geprueft.

## Kryptografie und sichtbare Metadaten

Der enthaltene Datenbanksnapshot bleibt vollstaendig SQLCipher-verschluesselt.
Das Key-Envelope behaelt seine bestehende Architektur und Parameter bei:
PBKDF2-HMAC-SHA-256 mit 600.000 Iterationen, zufaelliger 256-Bit-DEK und
AES-256-GCM mit vollstaendiger Header-AAD. Das Backup fuegt keine
Passwortwiederherstellung, Recovery-Keys oder DEK-Rotation hinzu.

Eine separate HKDF-SHA-256-Domain leitet aus dem DEK den Paket-
Authentifizierungsschluessel ab:

`SecurityLibrary/v1/backup-package-authentication/hmac-sha256`

HMAC-SHA-256 authentifiziert den kanonischen Header, Operations-ID,
Key-Envelope, Commit-Metadaten, Commit-Tag und vollstaendigen Snapshot
einschließlich dessen Snapshot-Tag. Die vorhandenen,
zweckgetrennten Snapshot- und Commit-HMACs werden zusaetzlich unabhaengig
geprueft. Eine unverschluesselte Pruefsumme wird nicht als
Authentizitaetsnachweis verwendet.

Sichtbar bleiben Magic/Formatversion, Dataset- und Schluesselidentitaet,
Generationen und Revisionen, Commit-Operations-ID, Groessen, das
passwortverschluesselte Key-Envelope und die SQLCipher-Chiffretextlaenge.
Das Paket bietet keine Metadatenverbergung. Das Passwort oder ein
unverschluesselter DEK werden nicht exportiert.

## Fuer Bootstrap benoetigte Historie

Die bestehende `readBootstrapState()`-/`openBootstrapSession()`-Policy
braucht genau den aktuellen Head, dessen Snapshot, das zugehoerige
`Commit_Confirmed`-Objekt und das Key-Envelope. Das Commit-Objekt bindet die
vorherige Managementrevision sowie – ab Revision 2 – die vorherige
Snapshot-Generation und Datenrevision kryptografisch. Aeltere Commit-
Datensaetze oder Snapshots werden beim regulären Bootstrap nicht gelesen;
die Engine behaelt nur begrenzte Commit-Historie. Deshalb enthaelt das Paket
keine unnoetigen historischen Snapshots oder Commit-Datensaetze. Es erfindet
keine fehlende Historie. Ein Backup authentifiziert seinen eigenen Zustand,
beweist aber nicht, dass er der neueste Zustand ist.

## Export, Pruefung und Import

- Export ist eine serialisierte Operation der aktiven Session. Pending
  Commits, offene SQLite-Transaktionen und Datenrevisionen, die nicht dem
  bestaetigten Head entsprechen, werden abgewiesen.
- Der Export liest den persistent bestaetigten Zustand, prueft Snapshot und
  Commit gegen den aktiven DEK, reauthentifiziert das Envelope-Passwort und
  vergleicht den entsperrten Envelope-Schluessel mit dem aktiven Session-DEK.
  Er erzeugt keine neue Snapshotgeneration oder Datenrevision.
- Vollstaendige Paketpruefung kopiert und validiert zuerst das Format,
  entsperrt danach das Envelope, prueft Paket-, Snapshot- und Commit-HMAC,
  oeffnet anschließend SQLCipher in einem isolierten temporaeren Kontext und
  prueft Datenbankidentitaet, Revision, Cipher-/SQLite-Integritaet und
  Foreign Keys. Der temporaere Kontext wird vor Rueckgabe geschlossen.
- Import prueft das Backup vollstaendig vor dem Zielschreibzugriff. Unter
  einer exklusiven Namespace-Sperre werden alle erforderlichen Datensaetze
  in einer einzelnen IndexedDB-Transaktion hinzugefuegt. Die Transaktion
  verlangt, dass saemtliche Stores leer sind. Bei Abbruch bleibt der
  Datensatz leer; vorhandene oder teilweise Daten werden nicht ueberschrieben.
- Nach einem unklaren Transaktionsausgang wird einmalig persistent
  nachgelesen. Exakte Gleichheit bestaetigt den Import, ein leerer Speicher
  laesst den urspruenglichen Fehler bestehen. Es gibt keinen automatischen
  Retry und keine entsperrte Session wird aus dem Import heraus
  veroeffentlicht. Erst `openPersistentDataset()` startet den regulaeren
  passwortgeschuetzten Bootstrap.
- Atomarer Austausch eines vorhandenen Datenbestands ist nicht Bestandteil
  dieser Phase. Auch wenn der Aufrufer denselben Namespace angibt, wird ein
  nichtleerer Speicher abgewiesen. Eine spaetere Replace-Funktion benoetigt
  eine separate Identitaets-, Bestaetigungs-, Atomaritaets- und
  Unknown-Outcome-Entscheidung.

Ein spaeterer Passwortwechsel aendert bereits erstellte Backup-Dateien
nicht. Ein aelteres Backup benoetigt weiterhin das Passwort seines
urspruenglichen Envelopes. Der Passwortwechsel widerruft keine exportierten
Envelope-Kopien. Alte und neue Backups koennen denselben DEK enthalten.

Die Protokolldetails, Sicherheitspruefung und Evidenz stehen in
[Phase047_BackupRestore.md](Phase047_BackupRestore.md) und
[Phase047_TestReport.md](Phase047_TestReport.md).

## Ausdrueckliche Nichtziele

Cloud-Synchronisation, automatische oder inkrementelle Backups, Zeitplanung,
Recovery-Keys, Passwortwiederherstellung, DEK-Rotation,
Benutzeroberflaeche, Dateiauswahldialoge, Downloads, SpiderBasic-Gadgets,
oeffentliche PBI-Aenderungen, vorhandene-Daten-Ersetzung, mobile Browser und
Produktionsfreigabe sind nicht Teil dieser isolierten Entwicklungsphase.
