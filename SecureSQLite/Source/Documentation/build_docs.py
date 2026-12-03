import html
import json
import re
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DEV_ROOT = Path(__file__).resolve().parents[1]
SOURCE = Path(__file__).resolve().parent
SITE = ROOT / "Documentation"
PBI = ROOT / "SecureSQLite.pbi"
TEMPLATE = SOURCE / "template-assets"
ASSETS = SITE / "assets"
VERSION = (ROOT / "VERSION").read_text(encoding="utf-8").strip()


GROUPS = [
    ("Initialization", "Initialisierung", "Initialization and runtime status.", "Initialisierung und Laufzeitstatus."),
    ("Browser Compatibility", "Browser-Kompatibilität", "Check browser prerequisites before initializing the runtime.", "Browser-Voraussetzungen vor der Laufzeitinitialisierung prüfen."),
    ("Database Management", "Datenbankverwaltung", "Create and open protected databases.", "Passwortgeschützte Datenbanken erstellen und öffnen."),
    ("Database Inspection", "Datenbankprüfung", "Inspect storage structure without a password.", "Speicherstruktur ohne Passwort prüfen."),
    ("Session Management", "Sitzungsverwaltung", "Read session state and close sessions safely.", "Sitzungsstatus lesen und Sitzungen sicher schließen."),
    ("Job Management", "Auftragsverwaltung", "Observe, read, and release asynchronous jobs.", "Asynchrone Aufträge abfragen, auslesen und freigeben."),
    ("SQL Statements", "SQL-Anweisungen", "Execute one SQL statement or query per job.", "Je Auftrag eine SQL-Anweisung oder Abfrage ausführen."),
    ("Parameter Binding", "Parameterbindung", "Bind copied, typed SQL values.", "Kopierte, typisierte SQL-Werte binden."),
    ("Query Results", "Abfrageergebnisse", "Read typed results owned by a completed query job.", "Typisierte Ergebnisse eines abgeschlossenen Abfrageauftrags lesen."),
    ("Persistent Storage", "Persistente Speicherung", "Authenticate and persist database snapshots.", "Datenbanksnapshots authentifizieren und dauerhaft speichern."),
    ("Commit Resolution", "Commit-Auflösung", "Resolve an ambiguous persistence outcome.", "Einen unklaren Speicherausgang auflösen."),
    ("Password Management", "Passwortverwaltung", "Re-authenticate and re-wrap the database key.", "Erneut authentifizieren und den Datenbankschlüssel neu verpacken."),
    ("Backup and Restore", "Sicherung und Wiederherstellung", "Export, validate, and import authenticated backups.", "Authentifizierte Sicherungen exportieren, prüfen und importieren."),
]


COMMANDS = {
    "BindASync": ("Job Management", "Registers a procedure for all SQLite async events or one event type.", "Registriert eine Prozedur für alle SQLite-Async-Ereignisse oder einen Ereignistyp."),
    "UnBindAsync": ("Job Management", "Removes a SQLite async event procedure registration.", "Entfernt eine SQLite-Async-Ereignisregistrierung."),
    "IsBusy": ("Job Management", "Reports whether an asynchronous SQLite operation is running.", "Meldet, ob ein asynchroner SQLite-Vorgang läuft."),
    "AsyncType": ("Job Management", "Returns the type of the currently processed async event.", "Gibt den Typ des aktuell verarbeiteten Async-Ereignisses zurück."),
    "AsyncJob": ("Job Management", "Returns the job handle associated with the current async event.", "Gibt das Auftrags-Handle des aktuellen Async-Ereignisses zurück."),
    "AsyncResult": ("Job Management", "Returns the result or error text associated with the current async event.", "Gibt das Ergebnis oder den Fehlertext des aktuellen Async-Ereignisses zurück."),
    "Initialize": ("Initialization", "Starts loading the runtime bridge and initializing SQLite.", "Lädt die Laufzeit-Bridge und initialisiert SQLite."),
    "IsSupported": ("Browser Compatibility", "Checks whether the basic required browser features are available without initializing the runtime.", "Prüft ohne Laufzeitinitialisierung, ob die grundlegenden erforderlichen Browserfunktionen verfügbar sind."),
    "MissingFeatures": ("Browser Compatibility", "Returns a comma-separated list of unavailable required browser features.", "Gibt eine kommagetrennte Liste nicht verfügbarer erforderlicher Browserfunktionen zurück."),
    "IsReady": ("Initialization", "Reports whether runtime initialization completed successfully.", "Meldet, ob die Laufzeitinitialisierung erfolgreich abgeschlossen wurde."),
    "InitializeStatus": ("Initialization", "Returns the current initialization state.", "Gibt den aktuellen Initialisierungszustand zurück."),
    "Error": ("Initialization", "Returns the latest immediate error message.", "Gibt die letzte unmittelbare Fehlermeldung zurück."),
    "ErrorName": ("Initialization", "Returns the latest immediate error identifier.", "Gibt die letzte unmittelbare Fehlerkennung zurück."),
    "ErrorCode": ("Initialization", "Returns the numeric code for the latest immediate error.", "Gibt den Zahlencode des letzten unmittelbaren Fehlers zurück."),
    "Create": ("Database Management", "Starts atomic creation and opening of a password-protected database.", "Startet die atomare Erstellung und Öffnung einer passwortgeschützten Datenbank."),
    "Open": ("Database Management", "Starts authentication and opening of an existing protected database.", "Startet die Authentifizierung und Öffnung einer vorhandenen geschützten Datenbank."),
    "Inspect": ("Database Inspection", "Checks storage structure without a password, decryption, or key derivation.", "Prüft die Speicherstruktur ohne Passwort, Entschlüsselung oder Schlüsselableitung."),
    "State": ("Session Management", "Starts a point-in-time read of session and persistence state.", "Startet eine punktuelle Abfrage des Sitzungs- und Speicherzustands."),
    "Lock": ("Session Management", "Cryptographically closes an eligible, already committed session.", "Schließt eine zulässige, bereits bestätigte Sitzung kryptografisch."),
    "Release": ("Session Management", "Closes an unchanged session without committing new database changes.", "Schließt eine unveränderte Sitzung ohne neue Datenbankänderungen zu speichern."),
    "JobStatus": ("Job Management", "Returns whether a job is unknown, running, succeeded, or failed.", "Gibt an, ob ein Auftrag unbekannt ist, läuft, erfolgreich oder fehlgeschlagen ist."),
    "JobError": ("Job Management", "Returns the error message associated with a failed job.", "Gibt die Fehlermeldung eines fehlgeschlagenen Auftrags zurück."),
    "JobErrorName": ("Job Management", "Returns the error identifier associated with a failed job.", "Gibt die Fehlerkennung eines fehlgeschlagenen Auftrags zurück."),
    "JobSession": ("Job Management", "Returns the session handle produced by a successful create or open job.", "Gibt das Sitzungs-Handle eines erfolgreichen Erstellungs- oder Öffnungsauftrags zurück."),
    "JobInfo": ("Job Management", "Returns JSON containing operation-specific information from a successful job.", "Gibt JSON mit auftragsspezifischen Informationen eines erfolgreichen Auftrags zurück."),
    "FinishJob": ("Job Management", "Releases a completed job and clears result buffers owned by that job.", "Gibt einen abgeschlossenen Auftrag frei und löscht dessen Ergebnisbuffer."),
    "Update": ("SQL Statements", "Starts execution of exactly one SQL statement without returning query rows.", "Startet die Ausführung genau einer SQL-Anweisung ohne Abfragezeilen."),
    "Query": ("SQL Statements", "Starts execution of exactly one SQL query and captures its rows.", "Startet die Ausführung genau einer SQL-Abfrage und übernimmt deren Zeilen."),
    "BindString": ("Parameter Binding", "Copies and binds a text value for the next statement on a session.", "Kopiert und bindet einen Textwert für die nächste Anweisung einer Sitzung."),
    "BindLong": ("Parameter Binding", "Validates and binds an exact JavaScript-safe integer for the next statement.", "Prüft und bindet eine exakt darstellbare JavaScript-Ganzzahl für die nächste Anweisung."),
    "BindDouble": ("Parameter Binding", "Binds a finite floating-point value for the next statement.", "Bindet einen endlichen Gleitkommawert für die nächste Anweisung."),
    "BindNull": ("Parameter Binding", "Binds SQL NULL for the next statement.", "Bindet SQL-NULL für die nächste Anweisung."),
    "BindBlob": ("Parameter Binding", "Copies a SpiderBasic memory buffer and binds the copy as a BLOB.", "Kopiert einen SpiderBasic-Speicherbuffer und bindet die Kopie als BLOB."),
    "Rows": ("Query Results", "Returns the row count of a successful query job.", "Gibt die Zeilenanzahl eines erfolgreichen Abfrageauftrags zurück."),
    "Columns": ("Query Results", "Returns the column count of a successful query job.", "Gibt die Spaltenanzahl eines erfolgreichen Abfrageauftrags zurück."),
    "ColumnName": ("Query Results", "Returns the name of a query result column.", "Gibt den Namen einer Abfrageergebnisspalte zurück."),
    "ColumnType": ("Query Results", "Returns the public type constant for a query result cell.", "Gibt die öffentliche Typkonstante einer Abfragezelle zurück."),
    "GetString": ("Query Results", "Returns a query result cell as text.", "Gibt eine Abfragezelle als Text zurück."),
    "GetLong": ("Query Results", "Returns a query result cell as an exact JavaScript-safe integer.", "Gibt eine Abfragezelle als exakt darstellbare JavaScript-Ganzzahl zurück."),
    "GetDouble": ("Query Results", "Returns a query result cell as a floating-point number.", "Gibt eine Abfragezelle als Gleitkommazahl zurück."),
    "GetBlob": ("Query Results", "Returns an independent SpiderBasic memory copy of a BLOB cell.", "Gibt eine unabhängige SpiderBasic-Speicherkopie einer BLOB-Zelle zurück."),
    "Commit": ("Persistent Storage", "Starts authenticated persistence of the current database snapshot.", "Startet die authentifizierte dauerhafte Speicherung des aktuellen Datenbanksnapshots."),
    "ResolveCommit": ("Commit Resolution", "Starts resolution of an ambiguous persistent commit outcome.", "Startet die Auflösung eines unklaren dauerhaften Commit-Ausgangs."),
    "ChangePassword": ("Password Management", "Re-authenticates with the current password and re-wraps the database key.", "Authentifiziert mit dem aktuellen Passwort erneut und verpackt den Datenbankschlüssel neu."),
    "ExportBackup": ("Backup and Restore", "Creates an authenticated backup of the last confirmed persistent state.", "Erstellt eine authentifizierte Sicherung des zuletzt bestätigten Speicherstands."),
    "TakeBuffer": ("Backup and Restore", "Transfers backup bytes from a successful job into caller-owned memory.", "Überträgt Sicherungsbytes aus einem erfolgreichen Auftrag in benutzereigenen Speicher."),
    "ValidateBackup": ("Backup and Restore", "Authenticates and validates a backup without modifying storage.", "Authentifiziert und prüft eine Sicherung ohne den Speicher zu ändern."),
    "ImportBackup": ("Backup and Restore", "Imports an authenticated backup atomically into an empty namespace.", "Importiert eine authentifizierte Sicherung atomar in einen leeren Namespace."),
}


CONSTANTS = {
    "#Async_All": ("Async events", "Registers or removes a procedure for all SQLite async event types.", "Registriert oder entfernt eine Prozedur für alle SQLite-Async-Ereignistypen.", ["BindASync", "UnBindAsync"], "Use as the optional event type.", "Als optionaler Ereignistyp verwenden."),
    "#Async_Initialized": ("Async events", "The runtime initialization completed.", "Die Laufzeitinitialisierung wurde abgeschlossen.", ["Initialize"], "Posted after initialization readiness.", "Nach erreichter Laufzeitbereitschaft."),
    "#Async_Created": ("Async events", "Database creation and opening completed.", "Erstellung und Öffnung der Datenbank wurden abgeschlossen.", ["Create"], "Read the session through the completed job.", "Sitzung über den abgeschlossenen Auftrag lesen."),
    "#Async_Opened": ("Async events", "Database authentication and opening completed.", "Datenbankauthentifizierung und -öffnung wurden abgeschlossen.", ["Open"], "Read the session through the completed job.", "Sitzung über den abgeschlossenen Auftrag lesen."),
    "#Async_Inspected": ("Async events", "Database structural inspection completed.", "Die strukturelle Datenbankprüfung wurde abgeschlossen.", ["Inspect"], "Read the operation JSON through JobInfo().", "Betriebs-JSON über JobInfo() lesen."),
    "#Async_StateRead": ("Async events", "Session and persistence state read completed.", "Sitzungs- und Speicherzustand wurden gelesen.", ["State"], "Read JobInfo() before FinishJob().", "JobInfo() vor FinishJob() lesen."),
    "#Async_QueryCompleted": ("Async events", "A SQL query completed.", "Eine SQL-Abfrage wurde abgeschlossen.", ["Query"], "Typed query results remain valid until release.", "Typisierte Abfrageergebnisse bleiben bis zur Freigabe gültig."),
    "#Async_UpdateCompleted": ("Async events", "A SQL update completed.", "Eine SQL-Änderung wurde abgeschlossen.", ["Update"], "No query rows are expected.", "Keine Abfragezeilen erwartet."),
    "#Async_Committed": ("Async events", "Authenticated persistent storage was confirmed.", "Die authentifizierte dauerhafte Speicherung wurde bestätigt.", ["Commit"], "Only posted after confirmed success.", "Nur nach bestätigtem Erfolg."),
    "#Async_CommitResolved": ("Async events", "An uncertain commit was resolved.", "Ein ungewisser Commit wurde aufgelöst.", ["ResolveCommit"], "Preserve the resolved state.", "Aufgelösten Zustand erhalten."),
    "#Async_CommitUnknown": ("Async events", "A commit outcome remains uncertain.", "Ein Commit-Ergebnis bleibt ungewiss.", ["Commit", "ResolveCommit"], "No automatic retry or restricted operation is allowed.", "Kein automatischer Wiederholungsversuch oder eingeschränkter Vorgang."),
    "#Async_Locked": ("Async events", "Cryptographic session closure was confirmed.", "Der kryptografische Sitzungsabschluss wurde bestätigt.", ["Lock"], "The session is no longer open.", "Die Sitzung ist nicht mehr offen."),
    "#Async_Released": ("Async events", "An unchanged session was released.", "Eine unveränderte Sitzung wurde freigegeben.", ["Release"], "No commit was made.", "Es wurde kein Commit ausgeführt."),
    "#Async_PasswordChanged": ("Async events", "Password re-authentication and key re-wrapping completed.", "Erneute Passwortauthentifizierung und Schlüsselverpackung abgeschlossen.", ["ChangePassword"], "Use the new password for subsequent operations.", "Für Folgevorgänge das neue Passwort verwenden."),
    "#Async_BackupExported": ("Async events", "Authenticated backup export completed.", "Der authentifizierte Sicherungsexport wurde abgeschlossen.", ["ExportBackup"], "TakeBuffer() transfers caller-owned memory.", "TakeBuffer() überträgt benutzereigenen Speicher."),
    "#Async_BackupValidated": ("Async events", "Backup authentication completed.", "Die Sicherungsauthentifizierung wurde abgeschlossen.", ["ValidateBackup"], "No persistent storage is modified.", "Persistenter Speicher wird nicht geändert."),
    "#Async_BackupImported": ("Async events", "Backup import completed.", "Der Sicherungsimport wurde abgeschlossen.", ["ImportBackup"], "Only an empty namespace is imported.", "Nur ein leerer Namespace wird importiert."),
    "#Async_Error": ("Async events", "A confirmed async operation failed.", "Ein bestätigter Async-Vorgang ist fehlgeschlagen.", ["BindASync", "AsyncJob", "AsyncResult"], "Read the job error before FinishJob().", "Jobfehler vor FinishJob() lesen."),
    "#Init_NotStarted": ("Initialization states", "The runtime has not started initializing.", "Die Laufzeitinitialisierung wurde noch nicht gestartet.", ["InitializeStatus"], "Before Initialize().", "Vor Initialize()."),
    "#Init_Initializing": ("Initialization states", "The bridge or runtime is loading or initializing.", "Die Bridge oder Laufzeit wird geladen oder initialisiert.", ["InitializeStatus"], "While Initialize() is in progress.", "Während Initialize() läuft."),
    "#Init_Ready": ("Initialization states", "Runtime initialization completed successfully.", "Die Laufzeitinitialisierung wurde erfolgreich abgeschlossen.", ["InitializeStatus", "IsReady"], "Use before database operations.", "Vor Datenbankoperationen verwenden."),
    "#Init_Failed": ("Initialization states", "Runtime initialization failed.", "Die Laufzeitinitialisierung ist fehlgeschlagen.", ["InitializeStatus", "Error", "ErrorName"], "Read Error() and ErrorName(); do not start database operations.", "Error() und ErrorName() lesen; keine Datenbankoperationen starten."),
    "#Job_Unknown": ("Job states", "The job ID is unknown or has already been released.", "Die Auftrags-ID ist unbekannt oder wurde bereits freigegeben.", ["JobStatus"], "Returned for an invalid or released job ID.", "Bei ungültiger oder freigegebener Auftrags-ID."),
    "#Job_Running": ("Job states", "The asynchronous operation is still running.", "Der asynchrone Vorgang läuft noch.", ["JobStatus"], "Poll until the job reaches a terminal state.", "Abfragen, bis der Auftrag einen Endzustand erreicht."),
    "#Job_Succeeded": ("Job states", "The asynchronous operation completed successfully.", "Der asynchrone Vorgang wurde erfolgreich abgeschlossen.", ["JobStatus"], "Read the operation result before FinishJob().", "Vorgangsergebnis vor FinishJob() lesen."),
    "#Job_Failed": ("Job states", "The asynchronous operation failed; read its job error before releasing it.", "Der asynchrone Vorgang ist fehlgeschlagen; Fehler vor der Freigabe auslesen.", ["JobStatus", "JobErrorName", "JobError"], "Read the job error before FinishJob().", "Jobfehler vor FinishJob() lesen."),
    "#Type_Text": ("Query cell types", "The cell is exposed as text; numeric values are represented as decimal text.", "Die Zelle wird als Text ausgegeben; Zahlenwerte erscheinen als Dezimaltext.", ["ColumnType", "GetString"], "Returned for text and numeric cells exposed as text.", "Für Textzellen und als Text ausgegebene Zahlen."),
    "#Type_Blob": ("Query cell types", "The cell contains a BLOB value.", "Die Zelle enthält einen BLOB-Wert.", ["ColumnType", "GetBlob"], "Returned for BLOB cells.", "Für BLOB-Zellen."),
    "#Type_Null": ("Query cell types", "The cell contains SQL NULL.", "Die Zelle enthält SQL-NULL.", ["ColumnType", "GetString"], "Returned for SQL NULL cells.", "Für SQL-NULL-Zellen."),
}

COMPATIBILITY_FEATURES = [
    ("Secure Context", "isSecureContext === true",
     "The page must run in a secure context.", "Die Seite muss in einem sicheren Kontext ausgeführt werden."),
    ("Web Crypto API", "globalThis.crypto",
     "The Web Crypto API object must be present.", "Das Objekt der Web Crypto API muss vorhanden sein."),
    ("crypto.getRandomValues()", "typeof crypto.getRandomValues === 'function'",
     "The secure random-value function must be available.", "Die Funktion für sichere Zufallswerte muss verfügbar sein."),
    ("crypto.subtle", "crypto.subtle",
     "The SubtleCrypto interface must be present.", "Die SubtleCrypto-Schnittstelle muss vorhanden sein."),
    ("Web Locks API", "typeof navigator.locks.request === 'function'",
     "The Web Locks request function must be available.", "Die Web-Locks-Anfragefunktion muss verfügbar sein."),
    ("IndexedDB", "indexedDB.open() and indexedDB.databases()",
     "Opening databases and enumerating the namespace list must be available.", "Datenbanköffnung und Aufzählung der Namespaces müssen verfügbar sein."),
    ("WebAssembly", "typeof WebAssembly.instantiate === 'function'",
     "WebAssembly instantiation must be available.", "Die WebAssembly-Instanziierung muss verfügbar sein."),
    ("URL", "typeof URL === 'function'",
     "The URL constructor is used to resolve the local bridge and runtime module paths.", "Der URL-Konstruktor wird zum Auflösen lokaler Bridge- und Laufzeitmodulpfade verwendet."),
    ("TextEncoder", "typeof TextEncoder === 'function'",
     "TextEncoder is required by key, commit, and database encoding operations.", "TextEncoder wird für Schlüssel-, Commit- und Datenbankkodierungen benötigt."),
    ("TextDecoder", "typeof TextDecoder === 'function'",
     "TextDecoder is required by backup decoding.", "TextDecoder wird zum Dekodieren von Backups benötigt."),
]

EXAMPLE_ARGUMENTS = {
    "DatabaseName": '"example-notes"',
    "Password": '"example-password-not-for-production"',
    "CurrentPassword": '"example-password-not-for-production"',
    "NewPassword": '"example-new-password-not-for-production"',
    "Session": "Session",
    "Job": "Job",
    "Index": "1",
    "Value.s": '"synthetic title"',
    "Value.i": "42",
    "Value.d": "3.5",
    "Buffer": "*BackupBuffer",
    "SQL": '"SELECT 1 AS value"',
    "OperationId": '"example-commit-001"',
    "Column": "0",
    "Row": "0",
}

EXAMPLE_CONTEXT = {
    "Initialization": "Check the immediate result; initialization completes asynchronously.",
    "Browser Compatibility": "This synchronous, side-effect-free check can run before runtime initialization.",
    "Database Management": "Requires a ready runtime; use only synthetic data and example credentials.",
    "Database Inspection": "Requires a ready runtime; inspection does not open or reserve the namespace.",
    "Session Management": "Use an open session; locking requires a persistently confirmed, eligible state.",
    "Job Management": "Use a live job ID; read terminal results before releasing the job.",
    "SQL Statements": "Use an open session; bind values before starting a statement.",
    "Parameter Binding": "Use an open session; the value is consumed by its next SQL statement.",
    "Query Results": "Use a successfully completed query job before it is released.",
    "Persistent Storage": "Use an open persistent session with no unresolved commit.",
    "Commit Resolution": "Use only when the previous commit outcome is ambiguous; do not retry it.",
    "Password Management": "Use an eligible session and real credentials supplied by the application.",
    "Backup and Restore": "Use a valid caller-owned buffer and an empty import namespace where required.",
}

COMPATIBILITY_EXAMPLE = (
    SOURCE / "examples" / "secure-sqlite-compatibility.sb"
)
ROWS_EXAMPLE = SOURCE / "examples" / "secure-sqlite-rows.sb"


GUIDES = [
    ("installation", "Installation", "Installation", "Install the module and its complete Libraries runtime beside the generated application.", "Das Modul und die vollständige Libraries-Laufzeit neben der erzeugten Anwendung installieren.", "The complete Libraries directory is required to use the SecureSQLite module. It contains all necessary JavaScript and SQLCipher components. The directory must be deployed together with the web application, preserving its internal directory structure. Include the root `SecureSQLite.pbi` in your SpiderBasic source, then compile normally. Place the complete `Libraries` folder beside the generated HTML file so `Libraries/secure-sqlite-bridge.js` resolves from that page. `Initialize()` loads the bridge automatically; no manual script tag is needed. When compiling or publishing, copy the complete `Libraries` folder next to the generated HTML; the SpiderBasic compiler does not do this for you. The Notes demo ships an unchanged `Libraries` copy next to its source. You can also open `SecureSQLite.pbi` directly in SpiderBasic 4.00 and run the integrated application demo; for a generated web application, deploy `Libraries` beside its HTML. Serve the HTML and Libraries from the same HTTP(S) origin. No CDN or network service is required.", "Für die Verwendung des SecureSQLite-Moduls wird zusätzlich der vollständige Ordner Libraries benötigt. Dieser enthält alle erforderlichen JavaScript- und SQLCipher-Komponenten. Der Ordner muss unter Beibehaltung seiner internen Verzeichnisstruktur zusammen mit der Webanwendung bereitgestellt werden. Binden Sie `SecureSQLite.pbi` aus dem Projekt-Root in Ihren SpiderBasic-Quelltext ein und kompilieren Sie die Anwendung regulär. Legen Sie den vollständigen Ordner `Libraries` neben die erzeugte HTML-Datei, sodass `Libraries/secure-sqlite-bridge.js` relativ zu dieser Seite aufgelöst wird. `Initialize()` lädt die Bridge automatisch; ein manuelles Script-Tag ist nicht erforderlich. Kopieren Sie beim Kompilieren oder Veröffentlichen den vollständigen Ordner `Libraries` neben die erzeugte HTML-Datei; der SpiderBasic-Compiler erledigt das nicht. Die Notes-Demo enthält neben ihrem Quelltext eine unveränderte Kopie von `Libraries`. Sie können `SecureSQLite.pbi` auch direkt in SpiderBasic 4.00 öffnen und das integrierte Anwendungsdemo ausführen; bei einer erzeugten Webanwendung muss `Libraries` neben deren HTML-Datei bereitgestellt werden. Stellen Sie HTML-Datei und Libraries über denselben HTTP(S)-Ursprung bereit. CDN oder Netzwerkdienst sind nicht erforderlich."),
    ("getting-started", "Getting started", "Erste Schritte", "Check browser prerequisites, register an event procedure, then initialize once.", "Browser-Voraussetzungen prüfen, eine Ereignisprozedur registrieren und einmal initialisieren.", "Call `IsSupported()` before initialization when an early compatibility decision is needed. Register `BindASync(@DatabaseEvent())`, implement `AsyncType()` in the procedure, then call `Initialize()` once. Follow `#Async_Initialized` before starting database operations. Read event results before starting dependent operations. Low-level `JobStatus()` and `FinishJob()` remain explicit exceptions.", "Bei Bedarf vor der Initialisierung `IsSupported()` für eine frühe Kompatibilitätsentscheidung aufrufen. `BindASync(@DatabaseEvent())` registrieren, `AsyncType()` in der Prozedur auswerten und `Initialize()` einmal aufrufen. Erst nach `#Async_Initialized` Datenbankoperationen starten. Ergebnise nach Abschluss vor abhängigen Operationen lesen. Low-Level `JobStatus()` und `FinishJob()` bleiben ausdrücklich Ausnahmen."),
    ("database-creation", "Database creation", "Datenbank erstellen", "Create and open a protected database without replacing existing state.", "Eine geschützte Datenbank erstellen und öffnen, ohne vorhandene Daten zu ersetzen.", "`Create(DatabaseName, Password)` returns a job ID, not a success result. On `#Job_Succeeded`, use `JobSession(Job)` to get the session handle. Passwords must contain 10–1024 UTF-16 code units. Concurrent creation is guarded by Web Locks and atomic conflict checks; never use an EMPTY inspection result as a reservation.", "`Create(DatabaseName, Password)` liefert eine Auftrags-ID, keinen Erfolgsnachweis. Bei `#Job_Succeeded` liefert `JobSession(Job)` das Sitzungs-Handle. Passwörter umfassen 10–1024 UTF-16-Codeeinheiten. Gleichzeitige Erstellung wird durch Web Locks und atomare Konfliktprüfungen geschützt; ein EMPTY-Prüfergebnis ist keine Reservierung."),
    ("database-opening", "Database opening", "Datenbank öffnen", "Open existing data only after authenticating its key envelope.", "Vorhandene Daten erst nach Authentifizierung der Schlüsselhülle öffnen.", "`Open(DatabaseName, Password)` authenticates the envelope and opens the stored SQLCipher snapshot. A wrong password or damaged authentication state is an error, never a signal to create or overwrite data. On success, retrieve the handle with `JobSession(Job)` and release the job.", "`Open(DatabaseName, Password)` authentifiziert die Schlüsselhülle und öffnet den gespeicherten SQLCipher-Snapshot. Falsches Passwort oder beschädigter Authentifizierungszustand ist ein Fehler, niemals Anlass zum Erstellen oder Überschreiben. Bei Erfolg Handle mit `JobSession(Job)` übernehmen und Auftrag freigeben."),
    ("structural-inspection", "Structural inspection", "Strukturelle Prüfung", "Inspect a namespace without a password or key derivation.", "Einen Namespace ohne Passwort oder Schlüsselableitung untersuchen.", "`Inspect(Name)` returns `EMPTY`, `PRESENT`, or `INCOMPLETE` in `JobInfo(Job)` for a successful job. Storage failures remain failed jobs with a specific error. Inspection uses namespace enumeration and read-only access; it does not authenticate a password, decrypt SQLite, prove usability, reserve a name, or create a missing namespace.", "`Inspect(Name)` liefert bei erfolgreichem Auftrag `EMPTY`, `PRESENT` oder `INCOMPLETE` in `JobInfo(Job)`. Speicherfehler bleiben fehlgeschlagene Aufträge mit konkretem Fehler. Die Prüfung verwendet Namespace-Aufzählung und Nur-Lese-Zugriff; sie authentifiziert kein Passwort, entschlüsselt SQLite nicht, beweist keine Nutzbarkeit, reserviert keinen Namen und erstellt keinen fehlenden Namespace."),
    ("sql-queries-and-updates", "SQL queries and updates", "SQL-Abfragen und Änderungen", "Execute one prepared SQL statement per operation.", "Pro Vorgang eine vorbereitete SQL-Anweisung ausführen.", "`Query()` and `Update()` accept one SQL statement and return a job ID. Bind values before starting the statement; bound parameters are consumed by the next statement on that session. Wait for success before starting a dependent operation. Use `Query()` for row results and `Update()` for statements without result rows.", "`Query()` und `Update()` akzeptieren jeweils eine SQL-Anweisung und liefern eine Auftrags-ID. Werte vor dem Start binden; gebundene Parameter werden von der nächsten Anweisung der Sitzung übernommen. Vor abhängigen Vorgängen den Erfolg abwarten. `Query()` für Zeilenergebnisse verwenden, `Update()` für Anweisungen ohne Ergebniszeilen."),
    ("parameterized-sql", "Parameterized SQL", "Parametrisierte SQL-Anweisungen", "Bind data separately from SQL text to avoid concatenating user values.", "Daten getrennt vom SQL-Text binden, statt Benutzerwerte anzuhängen.", "Use contiguous 1-based parameter indexes. `BindString`, `BindLong`, `BindDouble`, `BindNull`, and `BindBlob` copy or validate values before the statement starts. Binding is scoped to the next statement on the same session; all declared SQL placeholders must be bound.", "Zusammenhängende, 1-basierte Parameterindizes verwenden. `BindString`, `BindLong`, `BindDouble`, `BindNull` und `BindBlob` kopieren oder prüfen Werte vor dem Anweisungsstart. Bindungen gelten für die nächste Anweisung derselben Sitzung; alle SQL-Platzhalter müssen gebunden sein."),
    ("blob-processing", "BLOB processing", "BLOB-Verarbeitung", "Use caller-owned SpiderBasic memory and explicit cleanup for binary data.", "Benutzereigenen SpiderBasic-Speicher und explizite Bereinigung für Binärdaten verwenden.", "`BindBlob()` copies the input before returning, so the caller may later free its source buffer. `GetBlob()` returns a separate SpiderBasic memory allocation; free it with `FreeMemory()` after use. Query result bytes remain owned by the job and are cleared by `FinishJob()`.", "`BindBlob()` kopiert die Eingabe vor der Rückkehr; der Quellbuffer kann danach freigegeben werden. `GetBlob()` liefert eine separate SpiderBasic-Speicherbelegung; nach Gebrauch mit `FreeMemory()` freigeben. Abfragebytes gehören bis `FinishJob()` dem Auftrag und werden dann gelöscht."),
    ("sql-transactions", "SQL transactions", "SQL-Transaktionen", "Separate SQLite transaction boundaries from persistent snapshot commits.", "SQLite-Transaktionsgrenzen von persistenten Snapshot-Commits unterscheiden.", "Use SQL `BEGIN`, `COMMIT`, and `ROLLBACK` through `Update()`, awaiting each job in sequence. A successful SQL `COMMIT` changes the in-memory database only; call `Commit()` afterward to persist an authenticated snapshot. Persistent commit is rejected while a SQL transaction is open.", "SQL-`BEGIN`, `COMMIT` und `ROLLBACK` über `Update()` ausführen und jeden Auftrag nacheinander abwarten. Ein erfolgreiches SQL-`COMMIT` ändert nur die In-Memory-Datenbank; danach `Commit()` für einen authentifizierten Snapshot aufrufen. Ein persistenter Commit wird bei offener SQL-Transaktion abgelehnt."),
    ("asynchronous-jobs", "Asynchronous event control", "Asynchrone Ereignissteuerung", "Register completion events and start operations without application timers.", "Abschlussereignisse registrieren und Vorgänge ohne Timer starten.", "`BindASync(@Procedure())` registers application callbacks. `AsyncType()` identifies the completion, `AsyncJob()` identifies the associated job, and `AsyncResult()` provides text or error information. An accepted job is not success until its terminal event arrives. Start a dependent operation only inside the terminal event after checking the result. Use `JobStatus()` and `FinishJob()` only for explicit low-level control.", "`BindASync(@Prozedur())` registriert Anwendungs-Callbacks. `AsyncType()` bestimmt den Abschluss, `AsyncJob()` das zugehörige Auftragshandle und `AsyncResult()` Text oder Fehlerinformationen. Ein angenommener Auftrag ist erst nach seinem Abschlussereignis erfolgreich. Abhängige Operationen nur nach der Bestätigung innerhalb des Abschlussereignisses starten. `JobStatus()` und `FinishJob()` nur für ausdrücklich manuelle Low-Level-Steuerung verwenden."),
    ("persistent-storage", "Persistent storage", "Persistente Speicherung", "Understand what a confirmed browser-storage commit guarantees.", "Verstehen, was ein bestätigter Browser-Speicher-Commit gewährleistet.", "Snapshots, key envelopes, commit records, and authenticated metadata are stored in IndexedDB. A commit job is successful only after the persistent state is verified. Browser storage may still be cleared or rolled back by the user or browser; no external freshness anchor is provided.", "Snapshots, Schlüsselhüllen, Commit-Datensätze und authentifizierte Metadaten liegen in IndexedDB. Ein Commit-Auftrag ist erst erfolgreich, wenn der persistente Zustand geprüft wurde. Browserspeicher kann dennoch gelöscht oder zurückgesetzt werden; einen externen Aktualitätsanker gibt es nicht."),
    ("commit-resolution", "Commit resolution", "Commit-Auflösung", "Resolve an unknown commit outcome explicitly before further persistence.", "Einen unbekannten Commit-Ausgang vor weiterer Speicherung ausdrücklich auflösen.", "If `Commit()` fails with `STORAGE_COMMIT_UNKNOWN`, do not retry automatically. Start `ResolveCommit()` and inspect `JobInfo()`: `Commit_Confirmed` means the exact operation was found; `Commit_Unknown` means it was not confirmed. Preserve the session's reported state and follow the specific error guidance.", "Wenn `Commit()` mit `STORAGE_COMMIT_UNKNOWN` fehlschlägt, nicht automatisch wiederholen. `ResolveCommit()` starten und `JobInfo()` prüfen: `Commit_Confirmed` bedeutet, dass genau dieser Vorgang gefunden wurde; `Commit_Unknown` bedeutet, dass er nicht bestätigt wurde. Gemeldeten Sitzungszustand erhalten und konkrete Fehlerhinweise befolgen."),
    ("password-change", "Password change", "Passwortwechsel", "Change envelope protection without claiming database-key rotation.", "Schlüsselhüllenschutz ändern, ohne eine Datenbankschlüsselrotation vorzutäuschen.", "`ChangePassword(Session, CurrentPassword, NewPassword)` re-authenticates the current password and re-wraps the same database encryption key. It does not rotate the DEK. It requires a usable, persistently confirmed session and a valid new password.", "`ChangePassword(Session, CurrentPassword, NewPassword)` authentifiziert das aktuelle Passwort erneut und verpackt denselben Datenbank-Verschlüsselungsschlüssel neu. Es rotiert den DEK nicht. Erfordert eine nutzbare, persistent bestätigte Sitzung und ein gültiges neues Passwort."),
    ("session-locking", "Session locking", "Sitzungssperrung", "Close a session and invalidate its active key ownership.", "Eine Sitzung schließen und ihren aktiven Schlüsselbesitz invalidieren.", "`Lock()` is asynchronous. It requires an eligible state without unresolved transaction/commit issues and verifies that the session closes before reporting success. `Release()` is different: it refuses unpersisted changes and closes without storing them. Hide sensitive UI content before requesting a lock.", "`Lock()` ist asynchron. Erfordert einen zulässigen Zustand ohne ungelöste Transaktions-/Commit-Probleme und meldet Erfolg erst nach bestätigtem Schließen. `Release()` unterscheidet sich: Es lehnt ungespeicherte Änderungen ab und schließt ohne Speicherung. Sensible UI-Inhalte vor dem Sperraufruf verbergen."),
    ("inactivity-locking", "Inactivity locking", "Inaktivitätssperre", "Build application-level inactivity behavior around explicit lock results.", "Anwendungsseitige Inaktivitätssperren anhand des expliziten Sperrergebnisses umsetzen.", "The module does not install an application inactivity timer. Track trusted user activity in the application (in SpiderBasic, bind `BindEvent(#PB_Event_Gadget, ...)` and accumulate timer steps; no JavaScript is required), immediately hide and clear sensitive UI state when locking begins, then use the public lock/commit APIs. If a lock fails, keep content hidden and report that cryptographic closure was not confirmed.", "Das Modul installiert keinen Inaktivitätstimer für die Anwendung. Vertrauenswürdige Benutzeraktivität in der Anwendung erfassen (in SpiderBasic per `BindEvent(#PB_Event_Gadget, ...)` und Aufsummieren der Timerschritte; JavaScript ist nicht erforderlich), sensible UI-Daten beim Sperrstart sofort verbergen/löschen und danach öffentliche Sperr-/Commit-APIs verwenden. Bei Sperrfehler Inhalt verborgen lassen und melden, dass der kryptografische Abschluss nicht bestätigt wurde."),
    ("backup-and-restore", "Backup and restore", "Sicherung und Wiederherstellung", "Export authenticated encrypted backups and import only to empty namespaces.", "Authentifizierte verschlüsselte Sicherungen exportieren und nur in leere Namespaces importieren.", "`ExportBackup()` packages the last confirmed state. `TakeBuffer()` transfers its bytes into caller-owned memory, which must be freed after writing the file. `ValidateBackup()` checks without writing. `ImportBackup()` authenticates and imports atomically into an empty namespace; occupied namespaces are never replaced. In SpiderBasic, `CreateFile()`, `WriteData()` and `ExportFile()` download the buffer, and `OpenFileRequester()`, `ReadFile()` and `ReadData()` load a selected file into memory; no own JavaScript is needed.", "`ExportBackup()` verpackt den zuletzt bestätigten Zustand. `TakeBuffer()` überträgt Bytes in benutzereigenen Speicher, der nach dem Schreiben der Datei freizugeben ist. `ValidateBackup()` prüft ohne zu schreiben. `ImportBackup()` authentifiziert und importiert atomar in einen leeren Namespace; belegte Namespaces werden nie ersetzt. In SpiderBasic laden `CreateFile()`, `WriteData()` und `ExportFile()` den Buffer herunter, `OpenFileRequester()`, `ReadFile()` und `ReadData()` lesen eine gewählte Datei in den Speicher; eigenes JavaScript ist nicht nötig."),
    ("security-architecture", "Security architecture", "Sicherheitsarchitektur", "Review the key, authentication, locking, and persistence boundaries.", "Schlüssel-, Authentifizierungs-, Sperr- und Speichergrenzen verstehen.", "The DEK is protected by a password-derived key envelope. Snapshots and commit metadata are authenticated separately; Web Locks coordinate cooperating same-origin tabs and IndexedDB transactions provide atomic record updates. Inspect is structural only. Browser-local state has no independent anti-rollback anchor, and secure erasure of JavaScript/WASM heaps cannot be guaranteed.", "Der DEK wird durch eine passwortabgeleitete Schlüsselhülle geschützt. Snapshots und Commit-Metadaten werden separat authentifiziert; Web Locks koordinieren kooperierende Same-Origin-Tabs, IndexedDB-Transaktionen aktualisieren Datensätze atomar. Inspect ist rein strukturell. Lokaler Browserzustand besitzt keinen unabhängigen Anti-Rollback-Anker; sichere Löschung von JavaScript-/WASM-Heaps kann nicht garantiert werden."),
    ("known-limitations", "Known limitations", "Bekannte Einschränkungen", "Keep the evaluation boundary and browser-storage limitations explicit.", "Evaluierungsgrenzen und Einschränkungen des Browser-Speichers beachten.", "This 1.0.0 release is for private applications and synthetic data; it does not claim unrestricted production or security approval. There is no cloud synchronization, external anti-rollback service, guaranteed memory zeroization, or replacement of occupied namespaces. Support depends on Web Crypto, IndexedDB enumeration, Web Locks, WebAssembly, same-origin module loading, and available browser storage.", "Diese 1.0.0-Veröffentlichung ist für private Anwendungen und synthetische Daten bestimmt; sie beansprucht keine uneingeschränkte Produktions- oder Sicherheitsfreigabe. Es gibt keine Cloud-Synchronisierung, keinen externen Anti-Rollback-Dienst, keine garantierte Speicherlöschung und kein Ersetzen belegter Namespaces. Voraussetzungen sind Web Crypto, IndexedDB-Aufzählung, Web Locks, WebAssembly, Same-Origin-Modulladen und verfügbarer Browserspeicher."),
    ("notes-reference", "SecureSQLite_Notes demo", "Demo SecureSQLite_Notes", "Explore the public API in the integrated SpiderBasic demo.", "Die öffentliche API in der integrierten SpiderBasic-Demo kennenlernen.", "The demo is delivered as SpiderBasic source code and must be compiled with SpiderBasic 4.00 before use; it contains no precompiled website. It is in `Demo/SecureSQLite_Notes` with `SecureSQLite_Notes.sb`, its README, and an unchanged copy of the root `Libraries/` runtime. Open `SecureSQLite_Notes.sb` in the SpiderBasic IDE, compile and start it, and use the application in the browser. When you export it as a web application, copy `Libraries/` next to the generated HTML file (the compiler does not copy it); running through the IDE web server (F5) has not been verified. The source includes the current root `SecureSQLite.pbi` by relative path. Node.js and `Source` are not needed. It demonstrates structural startup inspection, password unlock, parameterized CRUD, commit resolution, locking, inactivity policy, and backup import/export. The source consists of regular SpiderBasic code, SQL, and public API calls; only three one-line browser helpers (unload warning, page reload, browser-feature check) remain as JavaScript. Browser data is stored in IndexedDB and is not included in the archive. Use synthetic data only.", "Die Demo wird als SpiderBasic-Quellcode bereitgestellt und muss vor der Verwendung mit SpiderBasic 4.00 kompiliert werden; sie enthält keine vorkompilierte Website. Sie liegt unter `Demo/SecureSQLite_Notes` mit `SecureSQLite_Notes.sb`, README und einer unveränderten Kopie der Laufzeit aus `Libraries/` im Root. `SecureSQLite_Notes.sb` in der SpiderBasic-IDE öffnen, kompilieren, starten und die Anwendung im Browser verwenden. Beim Export als Webanwendung `Libraries/` neben die erzeugte HTML-Datei kopieren (der Compiler kopiert sie nicht); die Ausführung über den IDE-Webserver (F5) wurde nicht geprüft. Der Quelltext bindet das aktuelle `SecureSQLite.pbi` per relativem Pfad ein. Node.js und `Source` werden nicht benötigt. Die Demo zeigt strukturelle Startprüfung, Passwortentsperrung, parametrisierte CRUD-Operationen, Commit-Auflösung, Sperrung, Inaktivitätsrichtlinie und Backup-Import/-Export. Der Quelltext besteht aus regulärem SpiderBasic-Code, SQL und Aufrufen der öffentlichen API; nur drei einzeilige Browser-Hilfen (Warnung vor dem Schließen, Seite neu laden, Browser-Funktionsprüfung) bleiben als JavaScript erhalten. Browserdaten liegen in IndexedDB und sind nicht im Archiv enthalten. Nur synthetische Daten verwenden."),
]


PARAMETER_TEXT = {
    "DatabaseName": ("Storage namespace name, 1–256 UTF-16 code units.", "Name des Speichernamespace, 1–256 UTF-16-Codeeinheiten."),
    "Password": ("Password, 10–1024 UTF-16 code units.", "Passwort, 10–1024 UTF-16-Codeeinheiten."),
    "CurrentPassword": ("Current password used to authenticate the key envelope.", "Aktuelles Passwort zur Authentifizierung der Schlüsselhülle."),
    "NewPassword": ("New password, 10–1024 UTF-16 code units.", "Neues Passwort, 10–1024 UTF-16-Codeeinheiten."),
    "Session": ("Open session handle returned by JobSession().", "Offenes Sitzungs-Handle aus JobSession()."),
    "Job": ("Live job ID returned by an asynchronous start procedure.", "Aktive Auftrags-ID aus einer asynchronen Start-Prozedur."),
    "Index": ("1-based SQL parameter index.", "1-basierter SQL-Parameterindex."),
    "Value": ("Value to copy and bind according to the procedure's SQLite type.", "Zu kopierender und gemäß SQLite-Typ zu bindender Wert."),
    "Buffer": ("SpiderBasic memory pointer; input buffers are copied synchronously.", "SpiderBasic-Speicherzeiger; Eingabebuffer werden synchron kopiert."),
    "SQL": ("Exactly one SQL statement; bind placeholders before starting it.", "Genau eine SQL-Anweisung; Platzhalter vor dem Start binden."),
    "OperationId": ("Stable operation identity using 1–256 permitted ASCII characters.", "Stabile Vorgangskennung mit 1–256 zulässigen ASCII-Zeichen."),
    "Column": ("Zero-based column index.", "Nullbasierter Spaltenindex."),
    "Row": ("Zero-based row index.", "Nullbasierter Zeilenindex."),
}


ASYNC_PRECONDITIONS = {
    "Create": (
        "Requires initialized runtime and an unused namespace. Success creates the protected dataset and opens a session.",
        "Erfordert initialisierte Laufzeit und einen unbenutzten Namespace. Erfolg erstellt den geschützten Datenbestand und öffnet eine Sitzung."
    ),
    "Open": (
        "Requires initialized runtime, an existing dataset, and an available cooperative storage lock. Success opens an authenticated session.",
        "Erfordert initialisierte Laufzeit, einen vorhandenen Datenbestand und eine verfügbare kooperative Speichersperre. Erfolg öffnet eine authentifizierte Sitzung."
    ),
    "Inspect": (
        "Requires initialized runtime but no session or password. It performs a point-in-time structural read and does not reserve or modify the namespace.",
        "Erfordert initialisierte Laufzeit, aber keine Sitzung und kein Passwort. Die punktuelle Strukturprüfung reserviert oder verändert den Namespace nicht."
    ),
    "State": (
        "Requires an open session. It samples state without reserving the session for a later operation.",
        "Erfordert eine offene Sitzung. Die Abfrage liest einen Zustandszeitpunkt, reserviert die Sitzung aber nicht für einen späteren Vorgang."
    ),
    "Update": (
        "Requires an open session. The SQL statement may change in-memory data; sequence dependent jobs and persist changes separately with Commit().",
        "Erfordert eine offene Sitzung. Die SQL-Anweisung kann In-Memory-Daten ändern; abhängige Aufträge nacheinander ausführen und Änderungen separat mit Commit() speichern."
    ),
    "Query": (
        "Requires an open session. Query rows belong to the result job until FinishJob(); query execution does not persist a snapshot.",
        "Erfordert eine offene Sitzung. Abfragezeilen gehören bis FinishJob() dem Ergebnisauftrag; die Abfrage speichert keinen Snapshot."
    ),
    "Commit": (
        "Requires an open persistent session with no open SQL transaction or unresolved commit. A successful job confirms authenticated snapshot persistence.",
        "Erfordert eine offene persistente Sitzung ohne offene SQL-Transaktion oder ungelösten Commit. Ein erfolgreicher Auftrag bestätigt die authentifizierte Snapshot-Speicherung."
    ),
    "ResolveCommit": (
        "Requires an open session with a pending ambiguous commit. It resolves that operation only; it does not retry the commit.",
        "Erfordert eine offene Sitzung mit einem unklaren ausstehenden Commit. Löst nur diesen Vorgang auf und wiederholt den Commit nicht."
    ),
    "Lock": (
        "Requires an open session with canLock=true: no pending commit, SQL transaction, open statement, or unpersisted changes. Success closes the session and invalidates its active key ownership.",
        "Erfordert eine offene Sitzung mit canLock=true: kein ausstehender Commit, keine SQL-Transaktion, offene Anweisung oder ungespeicherte Änderung. Erfolg schließt die Sitzung und invalidiert ihren aktiven Schlüsselbesitz."
    ),
    "Release": (
        "Requires an open unchanged session with no pending commit, SQL transaction, open statement, or unpersisted changes. It closes without committing.",
        "Erfordert eine offene, unveränderte Sitzung ohne ausstehenden Commit, SQL-Transaktion, offene Anweisung oder ungespeicherte Änderung. Schließt ohne Commit."
    ),
    "ChangePassword": (
        "Requires an open persistently confirmed session with no transaction or unpersisted changes, plus the current password. It updates the key envelope, not the database key.",
        "Erfordert eine offene, persistent bestätigte Sitzung ohne Transaktion oder ungespeicherte Änderung sowie das aktuelle Passwort. Aktualisiert die Schlüsselhülle, nicht den Datenbankschlüssel."
    ),
    "ExportBackup": (
        "Requires an open eligible session without pending work or unpersisted changes, and the password that authenticates the exported key envelope. It exports the last confirmed state.",
        "Erfordert eine offene zulässige Sitzung ohne ausstehende Arbeit oder ungespeicherte Änderungen sowie das Passwort der exportierten Schlüsselhülle. Exportiert den zuletzt bestätigten Zustand."
    ),
    "ValidateBackup": (
        "Requires initialized runtime and a caller-owned backup buffer. It authenticates and opens temporary validation state, then cleans it up without importing into a named namespace.",
        "Erfordert initialisierte Laufzeit und einen Sicherungsbuffer im Besitz des Aufrufers. Authentifiziert und öffnet temporären Prüfzustand, bereinigt ihn anschließend und importiert nicht in einen benannten Namespace."
    ),
    "ImportBackup": (
        "Requires initialized runtime, a caller-owned backup buffer, and an empty target namespace. It imports atomically and reports imported metadata in JobInfo(); it does not return a session handle.",
        "Erfordert initialisierte Laufzeit, einen Sicherungsbuffer im Besitz des Aufrufers und einen leeren Zielnamespace. Importiert atomar und meldet importierte Metadaten in JobInfo(); liefert kein Sitzungs-Handle."
    ),
}

ERROR_DESCRIPTIONS = {
    "ERR_NOT_INITIALIZED": ("The runtime is not ready.", "Laufzeit nicht bereit.", "Wait for #Init_Ready or report initialization failure.", "Auf #Init_Ready warten oder Initialisierungsfehler melden."),
    "ERR_BRIDGE_PARAMETER": ("An argument is invalid or outside its allowed range.", "Ein Argument ist ungültig oder außerhalb des zulässigen Bereichs.", "Correct the input; do not retry unchanged.", "Eingabe korrigieren; unveränderte Eingabe nicht wiederholen."),
    "ERR_BRIDGE_BUFFER": ("A memory buffer is missing, malformed, or too large.", "Ein Speicherbuffer fehlt, ist ungültig oder zu groß.", "Check pointer type and size; retain caller ownership of input.", "Zeigertyp und Größe prüfen; Besitz des Eingabebuffers bleibt beim Aufrufer."),
    "ERR_BRIDGE_HANDLE": ("A job or session handle is unknown or released.", "Ein Auftrags- oder Sitzungs-Handle ist unbekannt oder freigegeben.", "Use only live handles; do not reuse a finished job ID.", "Nur aktive Handles verwenden; freigegebene Auftrags-IDs nicht erneut verwenden."),
    "ERR_BRIDGE_JOB_STATE": ("The job is not complete or does not contain the requested result.", "Der Auftrag ist nicht abgeschlossen oder enthält das angeforderte Ergebnis nicht.", "Poll the job and read only results valid for its terminal state.", "Auftrag abfragen und nur zum Endzustand passende Ergebnisse lesen."),
    "ERR_BRIDGE_LIMIT": ("A bounded job or session capacity was reached.", "Eine begrenzte Auftrags- oder Sitzungskapazität ist erreicht.", "Finish completed jobs or close eligible sessions.", "Abgeschlossene Aufträge freigeben oder zulässige Sitzungen schließen."),
    "ERR_BRIDGE_RESULT": ("A result index or numeric conversion is invalid or inexact.", "Ergebnisindex oder Zahlenkonvertierung ist ungültig oder ungenau.", "Check indexes and use GetString() for exact large integers.", "Indizes prüfen; für große exakte Ganzzahlen GetString() verwenden."),
    "ERR_ENVELOPE_AUTH": ("Password authentication or envelope integrity failed.", "Passwortauthentifizierung oder Integrität der Schlüsselhülle fehlgeschlagen.", "Check the password; never treat this as an empty database or overwrite signal.", "Passwort prüfen; niemals als leere Datenbank oder Überschreibfreigabe behandeln."),
    "ERR_UNCOMMITTED_CHANGES": ("The operation is not allowed while changes remain uncommitted.", "Der Vorgang ist bei ungespeicherten Änderungen unzulässig.", "Commit intentionally or preserve the session; do not discard silently.", "Bewusst committen oder Sitzung erhalten; nicht stillschweigend verwerfen."),
    "ERR_SNAPSHOT_BUSY": ("An open SQL transaction or snapshot operation blocks this action.", "Offene SQL-Transaktion oder Snapshot-Vorgang blockiert die Aktion.", "Finish or roll back the SQL transaction and retry only after state is clear.", "SQL-Transaktion abschließen oder zurückrollen; erst bei geklärtem Zustand wiederholen."),
    "ERR_COMMIT_PENDING": ("A previous commit outcome is unresolved.", "Ein vorheriger Commit-Ausgang ist ungeklärt.", "Resolve the existing operation before another commit or release.", "Vor weiterem Commit oder Freigabe bestehenden Vorgang auflösen."),
    "STORAGE_COMMIT_UNKNOWN": ("The commit result could not be confirmed.", "Commit-Ergebnis konnte nicht bestätigt werden.", "Call ResolveCommit(); never automatically retry this operation.", "ResolveCommit() aufrufen; Vorgang niemals automatisch wiederholen."),
    "STORAGE_BUSY": ("Another cooperating tab or operation holds the storage lock.", "Ein anderer kooperierender Tab oder Vorgang hält die Speichersperre.", "Wait for the owner to release it; do not bypass Web Locks.", "Auf Freigabe warten; Web Locks nicht umgehen."),
    "STORAGE_CONFLICT": ("Stored data conflicts with the requested create/import operation.", "Gespeicherte Daten stehen mit Erstellung/Import in Konflikt.", "Preserve existing data and choose an empty namespace if importing.", "Vorhandene Daten erhalten; beim Import leeren Namespace wählen."),
    "STORAGE_UNAVAILABLE": ("Storage or safe namespace enumeration is unavailable.", "Speicher oder sichere Namespace-Aufzählung nicht verfügbar.", "Fail closed; do not assume storage is empty.", "Sicher abbrechen; Speicher nicht als leer annehmen."),
    "STORAGE_VERSION_UNSUPPORTED": ("The existing IndexedDB schema version is unsupported.", "Vorhandene IndexedDB-Schemaversion wird nicht unterstützt.", "Preserve the namespace and use a compatible module version.", "Namespace erhalten und kompatible Modulversion verwenden."),
    "STORAGE_DATASET_INCOMPLETE": ("Persistent records do not form a complete supported dataset.", "Persistente Datensätze bilden keinen vollständigen unterstützten Datenbestand.", "Do not create over or delete the namespace automatically.", "Nicht automatisch darüber erstellen oder Namespace löschen."),
    "STORAGE_QUOTA_EXCEEDED": ("A storage transaction reported a quota failure.", "Eine Speichertransaktion meldete einen Quotenfehler.", "Treat as failed; preserve the current state and offer explicit recovery.", "Als fehlgeschlagen behandeln; Zustand erhalten und explizite Wiederherstellung anbieten."),
    "ERR_BRIDGE_INTERNAL": ("An unexpected exception had no stable lower-layer error code.", "Eine unerwartete Ausnahme besitzt keinen stabilen Fehlercode der unteren Ebene.", "Preserve state, report the failure, and do not retry an uncertain commit.", "Zustand erhalten, Fehler melden und unklaren Commit nicht wiederholen."),
    "ERR_INITIALIZATION": ("Runtime loading or initialization failed, or initialization was requested more than once.", "Laden oder Initialisierung der Laufzeit ist fehlgeschlagen oder wurde mehrfach angefordert.", "Check bridge/runtime loading and wait for the terminal initialization state before database operations.", "Bridge-/Laufzeitladen prüfen und vor Datenbankvorgängen den abschließenden Initialisierungszustand abwarten."),
    "ERR_ENTROPY": ("The browser cryptographic random source could not provide key-generation bytes.", "Die kryptografische Zufallsquelle des Browsers konnte keine Schlüsselbytes liefern.", "Fail closed; do not generate or store a substitute key.", "Sicher abbrechen; keinen Ersatzschlüssel erzeugen oder speichern."),
    "STORAGE_MEMORY_BUDGET_EXCEEDED": ("The bounded storage operation exceeded its supported memory budget.", "Der begrenzte Speichervorgang überschritt sein unterstütztes Speicherbudget.", "Treat the operation as failed, release finished jobs, and retry only with an explicitly supported input size.", "Vorgang als fehlgeschlagen behandeln, abgeschlossene Aufträge freigeben und nur mit ausdrücklich unterstützter Eingabegröße erneut versuchen."),
    "STORAGE_STALE_OPERATION": ("The expected persistent state changed before the operation could be applied.", "Der erwartete persistente Zustand änderte sich vor der Ausführung.", "Re-read session/storage state and resolve pending commits before any deliberate retry.", "Sitzungs-/Speicherzustand erneut lesen und ausstehende Commits vor einem bewussten Retry auflösen."),
}


def esc(value):
    return html.escape(str(value), quote=True)


def inline(value):
    escaped = esc(value)
    return re.sub(r"`([^`]+)`", lambda match: f"<code>{match.group(1)}</code>", escaped)


def slug(value):
    return re.sub(r"[^a-z0-9]+", "-", value.lower()).strip("-")


def split_params(text):
    if not text.strip():
        return []
    return [part.strip() for part in text.split(",")]


def parse_api():
    text = PBI.read_text(encoding="utf-8-sig")
    block = text.split("DeclareModule SQLite", 1)[1].split("EndDeclareModule", 1)[0]
    procedures = []
    constants = []
    for line in block.splitlines():
        match = re.fullmatch(r"\s*Declare(?:\.([isdb]))?\s+(\w+)\((.*)\)\s*", line)
        if match:
            suffix, name, source_params = match.groups()
            procedures.append({
                "name": name,
                "return": {"i": "Integer", "s": "String", "d": "Double", "b": "Byte", None: "None"}[suffix],
                "params": split_params(source_params),
                "signature": line.strip(),
                "group": COMMANDS[name][0],
                "en": COMMANDS[name][1],
                "de": COMMANDS[name][2],
            })
        constant = re.fullmatch(r"\s*(#\w+)\s*=\s*(\d+)\s*", line)
        if constant:
            name, value = constant.groups()
            constants.append({
                "name": name, "value": int(value), "group": CONSTANTS[name][0],
                "en": CONSTANTS[name][1], "de": CONSTANTS[name][2],
                "commands": CONSTANTS[name][3], "usage_en": CONSTANTS[name][4],
                "usage_de": CONSTANTS[name][5],
            })
    if {item["name"] for item in procedures} != set(COMMANDS):
        raise ValueError("Command descriptions do not match DeclareModule.")
    if {item["name"] for item in constants} != set(CONSTANTS):
        raise ValueError("Constant descriptions do not match DeclareModule.")
    for item in procedures:
        item["async"] = item["name"].startswith("Start") and item["name"] != "Initialize"
    job_constant_names = {"#Job_Unknown", "#Job_Running", "#Job_Succeeded", "#Job_Failed"}
    for constant in constants:
        if constant["name"] in job_constant_names:
            constant["commands"] = list(dict.fromkeys(
                constant["commands"] + [item["name"] for item in procedures if item["async"]]
            ))
    return procedures, constants


def argument_name(parameter):
    return parameter.split("=", 1)[0].strip().split(".")[0].lstrip("*")


def parameter_description(param, language):
    name = argument_name(param)
    if name in PARAMETER_TEXT:
        return PARAMETER_TEXT[name][0 if language == "en" else 1]
    return ("Argument as defined by the declared SecureSQLite API signature."
            if language == "en" else
            "Argument gemäß deklarierter SecureSQLite-API-Signatur.")


# Required operations must never depend on the execution of a Debug statement.
def operational_command_example(name):
    def async_error_body(buffer=False):
        body = [
            "Job = SQLite::AsyncJob()",
            "Debug SQLite::AsyncResult()",
        ]
        if buffer:
            body.append("If Buffer : FreeMemory(Buffer) : Buffer = 0 : EndIf")
        body.append("If Job : SQLite::FinishJob(Job) : EndIf")
        return body

    def event_program(cases, globals_line="Global Session.i, Job.i, Database.s"):
        lines = [
            'XIncludeFile "SecureSQLite.pbi"',
            "",
            globals_line,
            "Procedure DatabaseEvent()",
            "  Select SQLite::AsyncType()",
        ]
        for event, body in cases:
            if body:
                lines.append(f"    Case SQLite::#{event} : {body[0]}")
                lines.extend(f"      {line}" for line in body[1:])
            else:
                lines.append(f"    Case SQLite::#{event}")
        lines.extend([
            "  EndSelect : EndProcedure",
            "SQLite::BindASync(@DatabaseEvent()) : SQLite::Initialize()",
        ])
        return "\n".join(lines)

    def database_example(name, created, later=(), globals_line="Global Session.i, Job.i, Database.s"):
        cases = [
            ("Async_Initialized", [
                f'Database = "secure-sqlite-doc-{name.lower()}-" + Str(ElapsedMilliseconds()) + "-" + Str(Random(999999)) : SQLite::Create(Database, "synthetic-documentation-password")',
            ]),
            ("Async_Created", [
                "Session = SQLite::JobSession(SQLite::AsyncJob()) : SQLite::FinishJob(SQLite::AsyncJob())",
                *created,
            ]),
            *later,
        ]
        if not any(event == "Async_Error" for event, _ in cases):
            cases.append(("Async_Error", async_error_body()))
        return event_program(cases, globals_line)

    if name in ("IsSupported", "MissingFeatures"):
        return None
    if name in ("Error", "ErrorName", "ErrorCode"):
        return f'XIncludeFile "SecureSQLite.pbi"\nDebug SQLite::{name}()'
    if name in ("Initialize", "IsReady", "InitializeStatus"):
        output = {
            "Initialize": 'Debug "SQLite initialized."',
            "IsReady": 'Debug "Ready: " + Str(SQLite::IsReady())',
            "InitializeStatus": 'Debug "Initialize status: " + Str(SQLite::InitializeStatus())',
        }[name]
        return event_program([
            ("Async_Initialized", [output]),
            ("Async_Error", async_error_body()),
        ])
    if name == "UnBindAsync":
        return "\n".join([
            'XIncludeFile "SecureSQLite.pbi"',
            "Global Database.s",
            "Procedure CleanupEvent()",
            "  If SQLite::AsyncType() = SQLite::#Async_Inspected",
            '    Debug "Inspection after unbind: " + SQLite::JobInfo(SQLite::AsyncJob())',
            "    SQLite::FinishJob(SQLite::AsyncJob())",
            "  EndIf : EndProcedure",
            "Procedure DatabaseEvent()",
            "  Protected UnbindResult.i",
            "  If SQLite::AsyncType() = SQLite::#Async_Initialized",
            '    Debug "Initialized callback ran."',
            '    UnbindResult = SQLite::UnBindAsync(@DatabaseEvent()) : Debug "Unbound: " + Str(UnbindResult)',
            '    Database = "secure-sqlite-doc-unbind-" + Str(ElapsedMilliseconds()) + "-" + Str(Random(999999))',
            "    SQLite::Inspect(Database)",
            '  ElseIf SQLite::AsyncType() = SQLite::#Async_Inspected : Debug "Unbind failed; application callback ran."',
            "  EndIf",
            "EndProcedure",
            "SQLite::BindASync(@DatabaseEvent())",
            "SQLite::BindASync(@CleanupEvent(), SQLite::#Async_Inspected)",
            "SQLite::Initialize()",
        ])
    if name == "BindASync":
        return database_example(name, [
            'Debug "Created event received: " + Str(SQLite::AsyncJob())',
        ])
    if name in ("AsyncType", "AsyncJob", "AsyncResult"):
        expression = {
            "AsyncType": '"AsyncType: " + Str(SQLite::AsyncType())',
            "AsyncJob": '"AsyncJob: " + Str(SQLite::AsyncJob())',
            "AsyncResult": '"AsyncResult: " + SQLite::AsyncResult()',
        }[name]
        return database_example(name, [f"Debug {expression}"])
    if name == "IsBusy":
        return event_program([
            ("Async_Initialized", [
                'Database = "secure-sqlite-doc-busy-" + Str(ElapsedMilliseconds()) : SQLite::Create(Database, "synthetic-documentation-password") : Debug "Busy after accepted create: " + Str(SQLite::IsBusy())',
            ]),
            ("Async_Created", ["SQLite::FinishJob(SQLite::AsyncJob())"]),
            ("Async_Error", async_error_body()),
        ])
    if name == "Create":
        return database_example(name, [
            'Debug "Created session: " + Str(Session)',
        ])
    if name == "Open":
        return event_program([
            ("Async_Initialized", [
                'Database = "secure-sqlite-doc-open-" + Str(ElapsedMilliseconds()) + "-" + Str(Random(999999)) : SQLite::Create(Database, "synthetic-documentation-password")',
            ]),
            ("Async_Created", [
                'Session = SQLite::JobSession(SQLite::AsyncJob()) : SQLite::FinishJob(SQLite::AsyncJob()) : SQLite::Lock(Session)',
            ]),
            ("Async_Locked", [
                'SQLite::FinishJob(SQLite::AsyncJob()) : SQLite::Open(Database, "synthetic-documentation-password")',
            ]),
            ("Async_Opened", [
                'Session = SQLite::JobSession(SQLite::AsyncJob()) : Debug "Opened session: " + Str(Session) : SQLite::FinishJob(SQLite::AsyncJob()) : SQLite::Release(Session)',
            ]),
            ("Async_Released", [
                'Debug "Session released." : SQLite::FinishJob(SQLite::AsyncJob())',
            ]),
            ("Async_Error", async_error_body()),
        ])
    if name == "Inspect":
        return event_program([
            ("Async_Initialized", [
                'Database = "secure-sqlite-doc-inspect-" + Str(ElapsedMilliseconds()) + "-" + Str(Random(999999)) : SQLite::Inspect(Database)',
            ]),
            ("Async_Inspected", [
                'Debug "Inspection: " + SQLite::JobInfo(SQLite::AsyncJob()) : SQLite::FinishJob(SQLite::AsyncJob())',
            ]),
            ("Async_Error", async_error_body()),
        ])
    if name in ("JobStatus", "JobSession", "JobInfo", "FinishJob"):
        body = {
            "JobStatus": ['Debug "Job status: " + Str(SQLite::JobStatus(SQLite::AsyncJob())) : SQLite::FinishJob(SQLite::AsyncJob())'],
            "JobSession": ['Debug "Job session: " + Str(SQLite::JobSession(SQLite::AsyncJob())) : SQLite::FinishJob(SQLite::AsyncJob())'],
            "JobInfo": ['Debug "Job info: " + SQLite::JobInfo(SQLite::AsyncJob()) : SQLite::FinishJob(SQLite::AsyncJob())'],
            "FinishJob": ['Debug "Released job: " + Str(SQLite::AsyncJob()) : SQLite::FinishJob(SQLite::AsyncJob())'],
        }[name]
        return event_program([
            ("Async_Initialized", [
                f'Database = "secure-sqlite-doc-{name.lower()}-" + Str(ElapsedMilliseconds()) + "-" + Str(Random(999999)) : SQLite::Create(Database, "synthetic-documentation-password")',
            ]),
            ("Async_Created", body),
            ("Async_Error", async_error_body()),
        ])
    if name in ("JobError", "JobErrorName"):
        getter = "JobErrorName" if name == "JobErrorName" else "JobError"
        return event_program([
            ("Async_Initialized", [
                'Database = "secure-sqlite-doc-missing-" + Str(ElapsedMilliseconds()) + "-" + Str(Random(999999))',
                'SQLite::Open(Database, "synthetic-documentation-password")',
            ]),
            ("Async_Error", [
                "Job = SQLite::AsyncJob()",
                f'Debug "{getter}: " + SQLite::{getter}(Job)',
                "SQLite::FinishJob(Job)",
            ]),
        ])
    if name == "State":
        return database_example(name, [
            "SQLite::State(Session)",
        ], [
            ("Async_StateRead", [
                'Debug "Session state: " + SQLite::AsyncResult()',
                "SQLite::FinishJob(SQLite::AsyncJob())",
            ]),
        ])
    if name in ("BindString", "BindLong", "BindDouble", "BindNull", "BindBlob"):
        binding = {
            "BindString": ('SQLite::BindString(Session, 1, "Example")', "SELECT ? AS value", 'SQLite::GetString(SQLite::AsyncJob(), 0, 0)'),
            "BindLong": ("SQLite::BindLong(Session, 1, 42)", "SELECT ? AS value", 'Str(SQLite::GetLong(SQLite::AsyncJob(), 0, 0))'),
            "BindDouble": ("SQLite::BindDouble(Session, 1, 3.5)", "SELECT ? AS value", 'StrD(SQLite::GetDouble(SQLite::AsyncJob(), 0, 0))'),
            "BindNull": ("SQLite::BindNull(Session, 1)", "SELECT ? IS NULL AS value", 'Str(SQLite::GetLong(SQLite::AsyncJob(), 0, 0))'),
            "BindBlob": ("", "SELECT ? AS value", ""),
        }[name]
        bind_call, sql, result = binding
        if name == "BindBlob":
            bind_lines = [
                "Buffer = AllocateMemory(2)",
                "PokeA(Buffer, 0, 65) : PokeA(Buffer, 1, 66)",
                f'Job = SQLite::BindBlob(Session, 1, Buffer) : Debug "Bind accepted: " + Str(Job) : FreeMemory(Buffer) : SQLite::Query(Session, "{sql}")',
            ]
            query_result = [
                'ResultBuffer = SQLite::GetBlob(SQLite::AsyncJob(), 0, 0) : Debug "BLOB bytes: " + Str(MemorySize(ResultBuffer)) : FreeMemory(ResultBuffer) : SQLite::FinishJob(SQLite::AsyncJob())',
            ]
            globals_line = "Global Session.i, Job.i, Database.s, Buffer.i, ResultBuffer.i"
        else:
            bind_lines = [
                f'Job = {bind_call} : Debug "Bind accepted: " + Str(Job) : SQLite::Query(Session, "{sql}")',
            ]
            query_result = [
                f'Debug "Bound value: " + {result} : SQLite::FinishJob(SQLite::AsyncJob())',
            ]
            globals_line = "Global Session.i, Job.i, Database.s"
        return database_example(name, bind_lines, [
            ("Async_QueryCompleted", query_result),
        ], globals_line=globals_line)
    if name in ("Query", "Rows", "Columns", "ColumnName", "ColumnType", "GetString", "GetLong", "GetDouble", "GetBlob"):
        sql = "SELECT 42 AS example_value"
        if name == "GetString":
            sql = "SELECT 'Example' AS example_value"
        elif name == "GetDouble":
            sql = "SELECT 3.5 AS example_value"
        elif name == "GetBlob":
            sql = "SELECT X'4142' AS example_value"
        expression = {
            "Query": '"Query rows: " + Str(SQLite::Rows(SQLite::AsyncJob()))',
            "Rows": '"Rows: " + Str(SQLite::Rows(SQLite::AsyncJob()))',
            "Columns": '"Columns: " + Str(SQLite::Columns(SQLite::AsyncJob()))',
            "ColumnName": '"Column name: " + SQLite::ColumnName(SQLite::AsyncJob(), 0)',
            "ColumnType": '"Column type: " + Str(SQLite::ColumnType(SQLite::AsyncJob(), 0, 0))',
            "GetString": '"String: " + SQLite::GetString(SQLite::AsyncJob(), 0, 0)',
            "GetLong": '"Long: " + Str(SQLite::GetLong(SQLite::AsyncJob(), 0, 0))',
            "GetDouble": '"Double: " + StrD(SQLite::GetDouble(SQLite::AsyncJob(), 0, 0))',
        }
        query_body = [
            f'SQLite::Query(Session, "{sql}")',
        ]
        if name == "GetBlob":
            result = [
                'Buffer = SQLite::GetBlob(SQLite::AsyncJob(), 0, 0) : Debug "BLOB bytes: " + Str(MemorySize(Buffer)) : FreeMemory(Buffer) : SQLite::FinishJob(SQLite::AsyncJob())',
            ]
        else:
            result = [
                f"Debug {expression[name]} : SQLite::FinishJob(SQLite::AsyncJob())",
            ]
        return database_example(
            name, query_body, [("Async_QueryCompleted", result)],
            globals_line="Global Session.i, Job.i, Database.s, Buffer.i",
        )
    if name == "Update":
        return database_example(name, [
            'SQLite::Update(Session, "CREATE TABLE example (value TEXT)")',
        ], [
            ("Async_UpdateCompleted", [
                'Debug "Update completed: " + Str(SQLite::AsyncJob()) : SQLite::FinishJob(SQLite::AsyncJob())',
            ]),
        ])
    if name in ("Commit", "Lock", "Release", "ChangePassword", "ExportBackup", "TakeBuffer", "ValidateBackup", "ImportBackup", "ResolveCommit"):
        if name == "Commit":
            action = [f'SQLite::Commit(Session, "documentation-" + Str(ElapsedMilliseconds()))']
            later = [("Async_Committed", [
                'Debug "Persistent commit confirmed: " + Str(SQLite::AsyncJob()) : SQLite::FinishJob(SQLite::AsyncJob())',
            ])]
            return database_example(name, action, later)
        if name == "ResolveCommit":
            return database_example(name, [
                f'SQLite::Commit(Session, "documentation-" + Str(ElapsedMilliseconds()))',
            ], [
                ("Async_Committed", [
                    'Debug "Commit confirmed: " + Str(SQLite::AsyncJob()) : SQLite::FinishJob(SQLite::AsyncJob())',
                ]),
                ("Async_CommitUnknown", [
                        "SQLite::FinishJob(SQLite::AsyncJob()) : SQLite::ResolveCommit(Session)",
                ]),
                ("Async_CommitResolved", [
                    'Debug "Resolution: " + SQLite::JobInfo(SQLite::AsyncJob()) : SQLite::FinishJob(SQLite::AsyncJob())',
                ]),
            ])
        if name in ("Lock", "Release", "ChangePassword", "ExportBackup", "TakeBuffer", "ValidateBackup", "ImportBackup"):
            later = [("Async_Committed", [
                f'SQLite::FinishJob(SQLite::AsyncJob()) : ' + {
                    "Lock": "SQLite::Lock(Session)",
                    "Release": "SQLite::Release(Session)",
                    "ChangePassword": 'SQLite::ChangePassword(Session, "synthetic-documentation-password", "new-synthetic-documentation-password")',
                    "ExportBackup": 'SQLite::ExportBackup(Session, "synthetic-documentation-password")',
                    "TakeBuffer": 'SQLite::ExportBackup(Session, "synthetic-documentation-password")',
                    "ValidateBackup": 'SQLite::ExportBackup(Session, "synthetic-documentation-password")',
                    "ImportBackup": 'SQLite::ExportBackup(Session, "synthetic-documentation-password")',
                }[name],
            ])]
            extra_globals = "Global Session.i, Job.i, Database.s, Buffer.i"
            cases = [
                ("Async_Initialized", [
                    f'Database = "secure-sqlite-doc-{name.lower()}-" + Str(ElapsedMilliseconds()) + "-" + Str(Random(999999)) : SQLite::Create(Database, "synthetic-documentation-password")',
                ]),
                ("Async_Created", [
                    f'Session = SQLite::JobSession(SQLite::AsyncJob()) : SQLite::FinishJob(SQLite::AsyncJob()) : SQLite::Commit(Session, "documentation-{name.lower()}-" + Str(ElapsedMilliseconds()))',
                ]),
                *later,
            ]
            if name in ("Lock", "Release", "ChangePassword"):
                event, message = {
                    "Lock": ("Async_Locked", "Database locked."),
                    "Release": ("Async_Released", "Session released."),
                    "ChangePassword": ("Async_PasswordChanged", "Password changed."),
                }[name]
                cases.append((event, [f'Debug "{message}" : SQLite::FinishJob(SQLite::AsyncJob())']))
            elif name == "ExportBackup":
                cases.append(("Async_BackupExported", [
                    'Debug "Backup exported: " + Str(SQLite::AsyncJob()) : SQLite::FinishJob(SQLite::AsyncJob())',
                ]))
            elif name == "TakeBuffer":
                cases.append(("Async_BackupExported", [
                    'Buffer = SQLite::TakeBuffer(SQLite::AsyncJob()) : Debug "Backup bytes: " + Str(MemorySize(Buffer)) : FreeMemory(Buffer) : SQLite::FinishJob(SQLite::AsyncJob())',
                ]))
            elif name == "ValidateBackup":
                cases.append(("Async_BackupExported", [
                    'Buffer = SQLite::TakeBuffer(SQLite::AsyncJob()) : SQLite::FinishJob(SQLite::AsyncJob()) : SQLite::ValidateBackup(Buffer, "synthetic-documentation-password")',
                ]))
                cases.append(("Async_BackupValidated", [
                    'Debug "Backup validated: " + Str(SQLite::AsyncJob()) : FreeMemory(Buffer) : SQLite::FinishJob(SQLite::AsyncJob())',
                ]))
            elif name == "ImportBackup":
                cases.append(("Async_BackupExported", [
                    'Buffer = SQLite::TakeBuffer(SQLite::AsyncJob()) : SQLite::FinishJob(SQLite::AsyncJob()) : SQLite::ImportBackup("secure-sqlite-doc-import-" + Str(ElapsedMilliseconds()) + "-" + Str(Random(999999)), Buffer, "synthetic-documentation-password")',
                ]))
                cases.append(("Async_BackupImported", [
                    'Debug "Backup imported: " + Str(SQLite::AsyncJob()) : FreeMemory(Buffer) : SQLite::FinishJob(SQLite::AsyncJob())',
                ]))
            cases.append(("Async_Error", async_error_body(buffer=True)))
            return event_program(cases, extra_globals)
    return None


def command_example_source(name):
    source = operational_command_example(name)
    if source is None:
        raise ValueError(f"No executable command example for {name}.")
    return source


def example_for(item, language):
    name = item["name"]
    complete_source_names = set()
    for directory in (SOURCE / "examples",):
        if directory.is_dir():
            complete_source_names.update(
                re.fullmatch(r"secure-sqlite-([^.]+)\.sb", path.name).group(1)
                for path in directory.glob("*.sb")
                if re.fullmatch(r"secure-sqlite-([^.]+)\.sb", path.name)
            )
    if name not in ("IsSupported", "MissingFeatures", "Rows"):
        return command_example_source(name)
    if name in ("IsSupported", "MissingFeatures"):
        if not COMPATIBILITY_EXAMPLE.is_file():
            raise FileNotFoundError(f"Missing documentation example source: {COMPATIBILITY_EXAMPLE}")
        return COMPATIBILITY_EXAMPLE.read_text(encoding="utf-8-sig").replace(
            'XIncludeFile "..\\..\\..\\SecureSQLite.pbi"',
            'XIncludeFile "SecureSQLite.pbi"',
        )
    if name == "Rows":
        if not ROWS_EXAMPLE.is_file():
            raise FileNotFoundError(f"Missing runnable Rows example source: {ROWS_EXAMPLE}")
        return ROWS_EXAMPLE.read_text(encoding="utf-8-sig").replace(
            'IncludeFile "..\\..\\SecureSQLite.pbi"',
            'XIncludeFile "SecureSQLite.pbi"',
        ).replace(
            'XIncludeFile "..\\..\\SecureSQLite.pbi"',
            'XIncludeFile "SecureSQLite.pbi"',
        )
    arguments = []
    for parameter in item["params"]:
        parameter_type = parameter.split("=", 1)[0].strip()
        argument = parameter_type.lstrip("*").split(".", 1)[0]
        key = parameter_type if parameter_type.startswith("Value.") else argument
        if key not in EXAMPLE_ARGUMENTS:
            raise ValueError(f"Missing concise example argument for {name}: {parameter}")
        arguments.append(EXAMPLE_ARGUMENTS[key])
    call = f"SQLite::{name}({', '.join(arguments)})"
    context = EXAMPLE_CONTEXT[item["group"]]

    if name == "Initialize":
        return (
            f"; {context}\n"
            "If SQLite::Initialize() = 0\n"
            '  Debug SQLite::ErrorName() + ": " + SQLite::Error()\n'
            "Else\n"
            '  Debug "Initialization requested; poll InitializeStatus() until #Init_Ready or #Init_Failed."\n'
            "EndIf"
        )
    if name == "Update":
        call = 'SQLite::Update(Session, "CREATE TABLE IF NOT EXISTS example (value TEXT)")'
    if item["async"]:
        return (
            f"; {context}\n"
            f"Job = {call}\n"
            "If Job = 0\n"
            '  Debug SQLite::ErrorName() + ": " + SQLite::Error()\n'
            "Else\n"
            '  Debug "Accepted job ID: " + Str(Job)\n'
            "  ; Poll JobStatus(); read the result or job error, then call FinishJob().\n"
            "EndIf"
        )
    return f"; {context}\nDebug {call}"


def async_notes(name, language):
    if language == "en":
        return (
            "<p>A positive immediate return means only that the operation was accepted and the value is its job ID. "
            "Zero means the operation did not start; inspect <code>SQLite::ErrorName()</code> and "
            "<code>SQLite::Error()</code>. Poll <code>JobStatus()</code> until "
            "<code>SQLite::#Job_Succeeded</code> or <code>SQLite::#Job_Failed</code>. Read results only after success, or "
            "<code>JobErrorName()</code>/<code>JobError()</code> after failure, then call "
            "<code>FinishJob()</code> exactly once. Job results and job-owned buffers become invalid at release.</p>"
            "<p>The successful job completion is the operation result; the immediate job ID is not a success "
            "indication. Respect required session state and do not automatically retry ambiguous commits.</p>"
        )
    return (
        "<p>Ein positiver unmittelbarer Rückgabewert bedeutet nur, dass der Vorgang angenommen wurde; der Wert ist "
        "die Auftrags-ID. Null bedeutet, dass der Vorgang nicht gestartet wurde; "
        "<code>SQLite::ErrorName()</code> und <code>SQLite::Error()</code> prüfen. "
        "<code>JobStatus()</code> bis <code>SQLite::#Job_Succeeded</code> oder <code>SQLite::#Job_Failed</code> abfragen. "
        "Ergebnisse erst bei Erfolg, Fehler erst bei Misserfolg mit <code>JobErrorName()</code>/"
        "<code>JobError()</code> lesen, danach genau einmal <code>FinishJob()</code> aufrufen. Auftragsergebnisse "
        "und zugehörige Buffer sind danach ungültig.</p>"
        "<p>Erst der erfolgreiche Abschluss belegt das Ergebnis; die Auftrags-ID allein ist kein Erfolg. "
        "Sitzungsvoraussetzungen beachten und unklare Commits nicht automatisch wiederholen.</p>"
    )


def command_specific_notes(name, language):
    en = {
        "IsSupported": "Checks only for secure context, Web Crypto (including getRandomValues() and subtle), Web Locks, IndexedDB open/namespace enumeration, WebAssembly, URL, TextEncoder, and TextDecoder. It is synchronous and side-effect-free, but does not initialize the runtime or guarantee that later storage, cryptographic operations, library loading, or database access will succeed.",
        "MissingFeatures": "Returns the same feature check used by IsSupported(), in stable English technology names separated by commas; returns an empty string when none are missing. It does not initialize the runtime or access browser storage.",
        "Inspect": "A successful result is JSON with state EMPTY, PRESENT, or INCOMPLETE. This is structural and momentary only; it performs no password KDF/decryption and does not reserve the namespace. Enumeration/storage errors fail the job, not return EMPTY.",
        "Commit": "The operation ID must be stable and valid. On STORAGE_COMMIT_UNKNOWN, call ResolveCommit() instead of retrying. Persistent commits are distinct from SQL COMMIT.",
        "ResolveCommit": "This resolves only the pending commit and does not retry it. Inspect the returned JobInfo() before taking further persistence action.",
        "Lock": "A successful lock closes the session and invalidates its active key ownership. Do not clear the session handle before the job succeeds.",
        "Release": "Release does not persist uncommitted changes and rejects pending/active work or dirty state. Use Lock() when a confirmed persistent close is required.",
        "ImportBackup": "Import is atomic and permitted only when every required store in the target namespace is empty. Existing data is never replaced.",
        "ExportBackup": "Exports only the last confirmed persistent state; uncommitted in-memory edits are not included.",
        "TakeBuffer": "The returned memory belongs to the caller. Save or consume it, then call FreeMemory(); the source job bytes are cleared during transfer.",
        "GetBlob": "The returned SpiderBasic buffer is an independent caller-owned copy; call FreeMemory() after use.",
        "BindBlob": "The input is copied synchronously before this procedure returns; caller retains ownership of its buffer.",
        "FinishJob": "This is release, not cancellation. Query result cells and transferable output must be consumed before finishing.",
        "ChangePassword": "Changes password wrapping for the same database key; it does not rotate the DEK.",
        "Open": "An authentication failure is not an empty namespace and must never trigger automatic creation or replacement.",
        "Create": "Creation is protected by atomic conflict checks; an earlier EMPTY inspection is not a reservation.",
        "GetLong": "Only exact JavaScript-safe integer values can be returned. Use GetString() for exact large integer text.",
        "BindLong": "Only exact JavaScript-safe integers are accepted; bind large integer digits as text instead.",
    }
    de = {
        "IsSupported": "Prüft nur sicheren Kontext, Web Crypto (einschließlich getRandomValues() und subtle), Web Locks, IndexedDB open/Namespace-Aufzählung, WebAssembly, URL, TextEncoder und TextDecoder. Der Aufruf ist synchron und nebenwirkungsfrei, initialisiert aber weder die Laufzeit noch garantiert er späteren Speicherzugriff, kryptografische Operationen, das Laden der Libraries oder Datenbankzugriffe.",
        "MissingFeatures": "Liefert dieselbe Feature-Prüfung wie IsSupported() mit stabilen englischen Technologienamen, durch Kommas getrennt; bei vollständiger Verfügbarkeit ist der String leer. Der Aufruf initialisiert die Laufzeit nicht und greift nicht auf Browserspeicher zu.",
        "Inspect": "Ein erfolgreiches Ergebnis enthält JSON mit EMPTY, PRESENT oder INCOMPLETE. Die Prüfung ist nur strukturell und punktuell; sie führt weder Passwort-KDF/Entschlüsselung aus noch reserviert sie den Namespace. Aufzählungs-/Speicherfehler schlagen fehl und ergeben nicht EMPTY.",
        "Commit": "Die Vorgangskennung muss stabil und gültig sein. Bei STORAGE_COMMIT_UNKNOWN ResolveCommit() statt eines erneuten Commits aufrufen. Persistenter Commit ist nicht dasselbe wie SQL-COMMIT.",
        "ResolveCommit": "Löst ausschließlich den ausstehenden Commit auf und wiederholt ihn nicht. Vor weiterer Speicherung das JobInfo()-Ergebnis prüfen.",
        "Lock": "Ein erfolgreicher Sperrvorgang schließt die Sitzung und invalidiert ihren aktiven Schlüsselbesitz. Sitzungs-Handle nicht vor erfolgreichem Job löschen.",
        "Release": "Release speichert keine ungespeicherten Änderungen und lehnt ausstehende/aktive Arbeit oder geänderten Zustand ab. Für bestätigtes persistentes Schließen Lock() verwenden.",
        "ImportBackup": "Import ist atomar und nur zulässig, wenn alle erforderlichen Stores im Zielnamespace leer sind. Vorhandene Daten werden nie ersetzt.",
        "ExportBackup": "Exportiert nur den zuletzt bestätigten persistenten Zustand; ungespeicherte In-Memory-Änderungen sind nicht enthalten.",
        "TakeBuffer": "Der zurückgegebene Speicher gehört dem Aufrufer. Speichern oder verwenden und danach mit FreeMemory() freigeben; Jobbytes werden bei der Übertragung gelöscht.",
        "GetBlob": "Der SpiderBasic-Buffer ist eine unabhängige Kopie im Besitz des Aufrufers; nach Gebrauch FreeMemory() aufrufen.",
        "BindBlob": "Die Eingabe wird synchron vor Rückkehr kopiert; der Aufrufer behält den ursprünglichen Buffer.",
        "FinishJob": "Dies ist Freigabe, keine Abbruchfunktion. Abfragezellen und Ausgabedaten vor FinishJob() übernehmen.",
        "ChangePassword": "Ändert die Passwortverpackung desselben Datenbankschlüssels; der DEK wird nicht rotiert.",
        "Open": "Authentifizierungsfehler bedeutet nicht leerer Namespace und darf nie automatische Erstellung/Ersetzung auslösen.",
        "Create": "Erstellung wird atomar auf Konflikte geprüft; eine frühere EMPTY-Prüfung ist keine Reservierung.",
        "GetLong": "Nur exakt darstellbare JavaScript-sichere Ganzzahlen können zurückgegeben werden. Für große Ganzzahlen GetString() verwenden.",
        "BindLong": "Nur exakt darstellbare JavaScript-sichere Ganzzahlen werden akzeptiert; große Ganzzahlziffern als Text binden.",
    }
    note = (en if language == "en" else de).get(name)
    if not note:
        return ""
    heading = "Notes" if language == "en" else "Hinweise"
    return f"<p><strong>{heading}:</strong> {esc(note)}</p>"


def compatibility_feature_details(name, language):
    if name not in ("IsSupported", "MissingFeatures"):
        return ""
    de = language == "de"
    heading = "Required browser features" if not de else "Erforderliche Browserfunktionen"
    rows = "".join(
        f'<li><code>{esc(feature)}</code> (<code>{esc(api)}</code>) — '
        f'{esc(description_de if de else description_en)}</li>'
        for feature, api, description_en, description_de in COMPATIBILITY_FEATURES
    )
    check_note = (
        "The check is based on feature presence, not browser identification. It does not call these APIs."
        if not de else
        "Die Prüfung basiert auf vorhandenen Funktionen, nicht auf einer Browsererkennung. Die APIs werden dabei nicht aufgerufen."
    )
    return f'<p><strong>{heading}:</strong></p><ul>{rows}</ul><p>{check_note}</p>'


def error_section(name, language):
    if name in ("IsSupported", "MissingFeatures"):
        text = (
            "These synchronous capability queries have no command-specific error codes. Missing features are reported by the return value."
            if language == "en" else
            "Diese synchronen Kompatibilitätsabfragen besitzen keine befehlsspezifischen Fehlercodes. Fehlende Funktionen werden über den Rückgabewert gemeldet."
        )
        return f"<p>{text}</p>"
    if language == "en":
        if name.startswith("Start") and name != "Initialize":
            text = ("Immediate failure is reported by <code>SQLite::ErrorName()</code> and "
                    "<code>SQLite::Error()</code>. After acceptance, read "
                    "<code>SQLite::JobErrorName()</code> and <code>SQLite::JobError()</code> "
                    "when <code>SQLite::#Job_Failed</code> is returned. Release the job with "
                    "<code>SQLite::FinishJob()</code> after reading the error.")
        else:
            text = ("Read immediate failures with <code>SQLite::ErrorName()</code> and "
                    "<code>SQLite::Error()</code>. The complete offline error-code reference is "
                    "available in the <a href=\"../guides/errors.html\">Error codes</a> guide.")
        return f'<p>{text}</p>'
    if name.startswith("Start") and name != "Initialize":
        text = ("Unmittelbare Fehler mit <code>SQLite::ErrorName()</code> und "
                "<code>SQLite::Error()</code> lesen. Nach Annahme "
                "<code>SQLite::JobErrorName()</code> und <code>SQLite::JobError()</code> "
                "bei <code>SQLite::#Job_Failed</code> auslesen. Auftrag danach mit "
                "<code>SQLite::FinishJob()</code> freigeben.")
    else:
        text = ("Unmittelbare Fehler mit <code>SQLite::ErrorName()</code> und "
                "<code>SQLite::Error()</code> lesen. Die vollständige Offline-Fehlerreferenz "
                "steht im Leitfaden <a href=\"../guides/errors.html\">Fehlercodes</a>.")
    return f"<p>{text}</p>"


def page_shell(language, relative_root, title, content, active, counterpart, local_navigation=""):
    de = language == "de"
    nav = ["Übersicht", "Befehle und Konstanten", "Anleitungen", "Beispiele", "Lizenz"] if de else ["Overview", "Commands and constants", "Guides", "Examples", "License"]
    paths = ["index.html", "commands/index.html", "guides/index.html", "examples/index.html", "license/index.html"]
    active_key = ["home", "commands", "guides", "examples", "license"]
    links = "".join(
        f'<a class="{"active" if key == active else ""}" href="{relative_root}{path}">{esc(label)}</a>'
        for key, path, label in zip(active_key, paths, nav)
    )
    css = "../assets/style.css" if relative_root == "" else "../../assets/style.css"
    js = "../assets/documentation.js" if relative_root == "" else "../../assets/documentation.js"
    search = "../assets/search-index.js" if relative_root == "" else "../../assets/search-index.js"
    cross_root = "../" if relative_root == "" else "../../"
    language_link = (cross_root + ("en/" if de else "de/")) + counterpart
    title_text = f"{title} — SecureSQLite {VERSION}"
    return f"""<!doctype html>
<html lang="{language}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="description" content="{esc('Offline API reference and developer guide for SecureSQLite and SpiderBasic 4.00.') if not de else 'Offline-API-Referenz und Entwicklerhandbuch für SecureSQLite und SpiderBasic 4.00.'}">
  <title>{esc(title_text)}</title>
  <link rel="stylesheet" href="{css}">
  <script defer src="{search}"></script>
  <script defer src="{js}"></script>
</head>
<body data-language-root="{relative_root}">
  <a class="skip-link" href="#main">{"Zum Inhalt springen" if de else "Skip to content"}</a>
  <header class="topbar">
    <a class="brand" href="{relative_root}index.html"><span class="brand-mark">S</span><span>SecureSQLite <small>{VERSION}</small></span></a>
    <nav class="topnav" aria-label="{"Hauptnavigation" if de else "Main navigation"}">{links}</nav>
    <div class="top-actions">
      <a class="language-link" href="{language_link}" lang="{"en" if de else "de"}">{"English" if de else "Deutsch"}</a>
      <button class="icon-button" type="button" data-theme-toggle aria-label="{"Hell-/Dunkelmodus umschalten" if de else "Toggle light / dark"}" title="{"Hell-/Dunkelmodus umschalten" if de else "Toggle light / dark"}">◐</button>
      <button class="icon-button menu-toggle" type="button" data-menu-toggle aria-label="{"Navigation öffnen" if de else "Open navigation"}">☰</button>
    </div>
  </header>
  <div class="site-layout">
    <aside class="sidebar">
      <p class="sidebar-label">{"Auf dieser Seite" if de else "On this page"}</p>
      {links}
      <hr>
      {local_navigation}
      <a href="{relative_root}commands/index.html#all-commands">{"Alphabetischer Befehlsindex" if de else "Alphabetical command index"}</a>
      <a href="{relative_root}commands/index.html#all-constants">{"Konstanten und Fehler" if de else "Constants and errors"}</a>
      <div class="sidebar-search">
        <label for="api-search">{"Referenz durchsuchen" if de else "Search reference"}</label>
        <input id="api-search" type="search" placeholder="{"Namen, Signaturen und Themen suchen …" if de else "Search names, signatures, and topics …"}" autocomplete="off" aria-controls="api-search-results">
        <ul id="api-search-results" class="search-results" role="list" hidden></ul>
        <p class="search-empty" data-search-empty hidden>{"Keine passenden Einträge." if de else "No matching entries."}</p>
      </div>
      <p class="sidebar-version">SpiderBasic 4.00<br>SecureSQLite {VERSION}</p>
    </aside>
    <main id="main" class="main-content">
      {content}
      <footer class="footer"><p>{"Diese Dokumentation verwendet ausschließlich lokale relative Ressourcen und funktioniert offline. Keine externe Verbindung ist erforderlich." if de else "This documentation uses only local relative resources and works offline. No external connection is required."}</p><p>SecureSQLite {VERSION} · SpiderBasic 4.00</p></footer>
    </main>
  </div>
</body>
</html>
"""


def render_code(code, language, title=""):
    copy = "Kopieren" if language == "de" else "Copy"
    return f'<div class="code-wrap"><div class="code-heading"><span>{esc(title)}</span><button type="button" class="copy-button" data-copy>{copy}</button></div><pre><code class="language-purebasic">{esc(code)}</code></pre></div>'


def sidebar_group(language, group, procedures, current):
    de = language == "de"
    title = next((g[1] if de else g[0] for g in GROUPS if g[0] == group), group)
    entries = [p for p in procedures if p["group"] == group]
    html_links = "".join(
        f'<a class="sidebar-command{" active" if item["name"] == current else ""}" href="../commands/{slug(item["name"])}.html">{esc(item["name"])}()</a>'
        for item in sorted(entries, key=lambda x: x["name"].lower())
    )
    return f'<p class="sidebar-label">{esc(title)}</p><div class="sidebar-command-list">{html_links}</div><hr>'


def return_description(item, language):
    name = item["name"]
    if item["async"]:
        return ("Positive job ID if accepted; 0 if the job did not start. This is not the operation result."
                if language == "en" else
                "Positive Auftrags-ID bei Annahme; 0, wenn der Auftrag nicht startete. Dies ist nicht das Vorgangsergebnis.")
    if name == "Initialize":
        return ("1 if initialization starts; 0 if it cannot start. Poll InitializeStatus()."
                if language == "en" else "1 bei gestarteter Initialisierung; 0, wenn sie nicht startet. InitializeStatus() abfragen.")
    if name == "IsReady":
        return ("1 when ready; otherwise 0." if language == "en" else "1 bei Bereitschaft, sonst 0.")
    if name == "IsSupported":
        return ("#True when all required browser features are present; otherwise #False. This does not mean that initialization or database access will succeed."
                if language == "en" else "#True, wenn alle erforderlichen Browserfunktionen vorhanden sind, sonst #False. Das garantiert weder eine erfolgreiche Initialisierung noch Datenbankzugriff.")
    if name == "MissingFeatures":
        return ("Comma-separated English feature names; empty when all required features are present."
                if language == "en" else "Kommagetrennte englische Technologienamen; leer, wenn alle erforderlichen Funktionen vorhanden sind.")
    if name == "InitializeStatus":
        return ("One of SQLite::#Init_NotStarted, SQLite::#Init_Initializing, SQLite::#Init_Ready, or SQLite::#Init_Failed."
                if language == "en" else "Einer der Werte SQLite::#Init_NotStarted, SQLite::#Init_Initializing, SQLite::#Init_Ready oder SQLite::#Init_Failed.")
    if name in ("Error", "ErrorName"):
        return ("Latest immediate error message; empty when none is available."
                if language == "en" else "Letzte unmittelbare Fehlermeldung; leer, wenn keine verfügbar ist.")
    if name == "ErrorCode":
        return ("Numeric immediate error category; 0 may mean no error."
                if language == "en" else "Numerische Kategorie des unmittelbaren Fehlers; 0 kann keinen Fehler bedeuten.")
    if name in ("GetString", "ColumnName", "JobError", "JobErrorName", "JobInfo"):
        return ("String value; empty when unavailable or invalid."
                if language == "en" else "Textwert; leer, wenn nicht verfügbar oder ungültig.")
    if name in ("GetBlob", "TakeBuffer"):
        return ("Pointer to caller-owned SpiderBasic memory, or 0 on failure; free it with FreeMemory()."
                if language == "en" else "Zeiger auf SpiderBasic-Speicher im Besitz des Aufrufers oder 0 bei Fehler; mit FreeMemory() freigeben.")
    if name == "GetDouble":
        return ("Floating-point value, or 0 on invalid access/conversion."
                if language == "en" else "Gleitkommawert oder 0 bei ungültigem Zugriff/ungültiger Konvertierung.")
    if name in ("JobStatus", "JobSession", "Rows", "Columns", "ColumnType", "GetLong"):
        return ("Integer value; see the procedure notes for state and conversion rules."
                if language == "en" else "Ganzzahl; Zustands- und Konvertierungsregeln in den Hinweisen beachten.")
    if name.startswith("Bind") or name == "FinishJob":
        return ("1 on immediate success; 0 on immediate failure."
                if language == "en" else "1 bei unmittelbarem Erfolg; 0 bei unmittelbarem Fehler.")
    return ("See the declared return type." if language == "en" else "Deklarierten Rückgabetyp beachten.")


def render_command(item, language, procedures, constants):
    de = language == "de"
    name = item["name"]
    group = item["group"]
    group_title = next((g[1] if de else g[0] for g in GROUPS if g[0] == group), group)
    summary = item["de"] if de else item["en"]
    signature = f"SQLite::{name}({', '.join(item['params'])})"
    counterpart = f"commands/{slug(name)}.html"
    toc_labels = (
        ["Syntax", "Beschreibung", "Parameter", "Rückgabewert", "Hinweise", "Fehlercodes", "Beispiele", "Siehe auch", "Unterstützte Plattformen"]
        if de else
        ["SpiderBasic call", "Description", "Parameters", "Return value", "Remarks", "Error codes", "Example", "See also", "Supported platforms"]
    )
    ids = ["syntax", "description", "parameters", "return", "notes", "errors", "examples", "related", "platforms"]
    toc = "".join(f'<li><a href="#{i}">{esc(label)}</a></li>' for i, label in zip(ids, toc_labels))
    rows = []
    for param in item["params"]:
        raw = param.split("=", 1)[0].strip()
        rows.append(
            f'<tr><td><code>{esc(raw)}</code></td><td>{esc(parameter_description(param, language))}</td>'
            f'<td><code>{esc(param.split("=", 1)[1].strip()) if "=" in param else "—"}</code></td></tr>'
        )
    no_params = "Keine Parameter." if de else "No parameters."
    params_table = (
        f'<table><thead><tr><th>{"Parameter" if de else "Parameter"}</th><th>{"Bedeutung" if de else "Meaning"}</th><th>{"Standard" if de else "Default"}</th></tr></thead><tbody>{"".join(rows)}</tbody></table>'
        if rows else f'<p class="muted">{no_params}</p>'
    )
    description = f'<p>{esc(summary)}</p>'
    note = command_specific_notes(name, language)
    if name == "Rows":
        example_intro = (
            "Complete SpiderBasic source: open this file in SpiderBasic 4.00 and run it. "
            "It creates or reopens a dedicated encrypted sample database and prints the row count in the debugger. "
            "The 1-pixel window is only an asynchronous timer host; the database remains in browser storage."
            if not de else
            "Vollständiger SpiderBasic-Quelltext: Öffnen Sie diese Datei in SpiderBasic 4.00 und starten Sie sie. "
            "Sie erstellt oder öffnet eine eigene verschlüsselte Beispieldatenbank und gibt die Zeilenanzahl im Debugger aus. "
            "Das 1-Pixel-Fenster dient nur als asynchroner Timer; die Datenbank bleibt im Browserspeicher."
        )
        example_download = (
            '<p><a href="../../examples/secure-sqlite-rows.sb">Download the complete SpiderBasic source</a>.</p>'
            if not de else
            '<p><a href="../../examples/secure-sqlite-rows.sb">Vollständigen SpiderBasic-Quelltext herunterladen</a>.</p>'
        )
    else:
        example_intro = (
            "Kurzes, befehlsbezogenes SpiderBasic-Beispiel. Voraussetzungen und asynchrone Abschlussbehandlung stehen oben."
            if de else
            "Short, command-focused SpiderBasic example. Prerequisites and asynchronous completion handling are described above."
        )
        example_download = (
            f'<p><a href="../../examples/secure-sqlite-{slug(name)}.sb">{"Vollständigen SpiderBasic-Quelltext herunterladen" if de else "Download the complete SpiderBasic source"}</a>.</p>'
        )
    if name in ASYNC_PRECONDITIONS:
        detail = ASYNC_PRECONDITIONS[name][0 if not de else 1]
        heading = "Required session state and effects" if not de else "Erforderlicher Sitzungszustand und Nebenwirkungen"
        note += f'<p><strong>{heading}:</strong> {esc(detail)}</p>'
    related_names = [p["name"] for p in procedures if p["name"] != name and p["group"] == group][:4]
    if name.startswith("Start") and name != "Initialize":
        related_names = ["JobStatus", "JobInfo", "JobErrorName", "FinishJob"]
    related_links = "".join(
        f'<li><a href="{slug(other)}.html">SQLite::{esc(other)}()</a></li>'
        for other in dict.fromkeys(related_names) if other in {p["name"] for p in procedures}
    )
    constants_href = "../commands/index.html#all-constants"
    relevant_constants = [constant for constant in constants if name in constant["commands"]]
    constant_heading = "Konstanten" if de else "Constants"
    constant_table = ""
    constant_toc = ""
    if relevant_constants:
        constant_toc = f'<li><a href="#constants">{constant_heading}</a></li>'
        constant_rows = "".join(
            f'<tr><td><code>SQLite::{esc(constant["name"])}</code></td>'
            f'<td>{esc(constant["de"] if de else constant["en"])}</td>'
            f'<td>{esc(constant["usage_de"] if de else constant["usage_en"])}</td></tr>'
            for constant in relevant_constants
        )
        constant_table = (
            f'<section class="command-section" id="constants"><h2>{constant_heading}</h2>'
            f'<table><thead><tr><th>{"Konstante" if de else "Constant"}</th>'
            f'<th>{"Bedeutung" if de else "Meaning"}</th>'
            f'<th>{"Verwendung" if de else "Usage"}</th></tr></thead><tbody>{constant_rows}</tbody></table>'
            f'<p><a href="{constants_href}">{"Zentrale Konstantenübersicht" if de else "Central constants overview"}</a></p></section>'
        )
    toc = toc.replace("</ol>", constant_toc + "</ol>")
    platform = ("SpiderBasic 4.00. Browser runtime requires Web Crypto, IndexedDB, Web Locks, WebAssembly, and same-origin module loading. Microsoft Edge is the reference browser."
                if not de else
                "SpiderBasic 4.00. Die Browserlaufzeit benötigt Web Crypto, IndexedDB, Web Locks, WebAssembly und Same-Origin-Modulladen. Microsoft Edge ist Referenzbrowser.")
    sections = f"""
<nav class="breadcrumbs" aria-label="{"Brotkrumennavigation" if de else "Breadcrumb navigation"}"><a href="../index.html">{"Übersicht" if de else "Overview"}</a><span aria-hidden="true">/</span><a href="index.html">{"Befehle und Konstanten" if de else "Commands and constants"}</a><span aria-hidden="true">/</span><a href="index.html#{slug(group)}">{esc(group_title)}</a></nav>
<header class="page-heading"><p class="eyebrow">{esc(group_title)}</p><h1>SQLite::{esc(name)}()</h1><p>{esc(summary)}</p></header>
<nav class="command-toc" aria-label="{"Auf dieser Seite" if de else "On this page"}"><strong>{"Auf dieser Seite" if de else "On this page"}</strong><ol>{toc}</ol></nav>
<section class="command-section" id="syntax"><h2>{toc_labels[0]}</h2>{render_code(signature, language, "SpiderBasic call" if not de else "SpiderBasic-Aufruf")}</section>
<section class="command-section" id="description"><h2>{toc_labels[1]}</h2>{description}</section>
<section class="command-section" id="parameters"><h2>{toc_labels[2]}</h2>{params_table}</section>
<section class="command-section" id="return"><h2>{toc_labels[3]}</h2><p>{esc(return_description(item, language))}</p></section>
{constant_table}
<section class="command-section" id="notes"><h2>{toc_labels[4]}</h2>{async_notes(name, language) if item["async"] else ""}{note or f'<p>{esc(summary)}</p>'}{compatibility_feature_details(name, language)}</section>
<section class="command-section" id="errors"><h2>{toc_labels[5]}</h2>{error_section(name, language)}</section>
<section class="command-section" id="examples"><h2>{toc_labels[6]}</h2><p>{esc(example_intro)}</p>{example_download}{render_code(example_for(item, language), language)}</section>
<section class="command-section" id="related"><h2>{toc_labels[7]}</h2><ul>{related_links}<li><a href="{constants_href}">{"Konstanten und Fehlercodes" if de else "Constants and error codes"}</a></li><li><a href="../guides/index.html">{"Anleitungen" if de else "Guides"}</a></li></ul></section>
<section class="command-section" id="platforms"><h2>{toc_labels[8]}</h2><p>{esc(platform)}</p></section>
"""
    content = f'<header class="page-heading"><h1>SQLite::{esc(name)}()</h1><p>{esc(summary)}</p></header>{sections}'
    group_nav = sidebar_group(language, group, procedures, name)
    page = page_shell(language, "../", f"SQLite::{name}()", content, "commands", counterpart, group_nav)
    return page


def render_constant(item, language, constants, procedures):
    de = language == "de"
    group = item["group"]
    title = item["name"]
    counterpart = f"constants/{slug(title.lstrip('#'))}.html"
    description = item["de"] if de else item["en"]
    value = item["value"]
    usage = (item["usage_en"], item["usage_de"])
    links = item["commands"]
    en_headers = ["Value", "Meaning", "Function area", "Usage", "Related procedures"]
    de_headers = ["Wert", "Bedeutung", "Funktionsbereich", "Verwendung", "Zugehörige Prozeduren"]
    headers = de_headers if de else en_headers
    related = "".join(f'<li><a href="../commands/{slug(link)}.html">SQLite::{esc(link)}()</a></li>' for link in links)
    content = f"""
<nav class="breadcrumbs"><a href="../index.html">{"Übersicht" if de else "Overview"}</a><span>/</span><a href="../commands/index.html">{"Befehle und Konstanten" if de else "Commands and constants"}</a><span>/</span><a href="../commands/index.html#all-constants">{"Konstanten" if de else "Constants"}</a></nav>
<header class="page-heading"><p class="eyebrow">{esc(group)}</p><h1>SQLite::{esc(title)}</h1><p>{esc(description)}</p></header>
<section class="command-section"><h2>{"Referenz" if de else "Reference"}</h2><table><tbody><tr><th>{headers[0]}</th><td><code>SQLite::{esc(title)}</code></td></tr><tr><th>{headers[1]}</th><td>{esc(description)}</td></tr><tr><th>{headers[2]}</th><td>{esc(group)}</td></tr><tr><th>{headers[3]}</th><td>{esc(usage[1 if de else 0])}</td></tr></tbody></table></section>
<section class="command-section"><h2>{headers[4]}</h2><ul>{related}</ul></section>
"""
    return page_shell(language, "../", f"SQLite::{title}", content, "commands", counterpart)


def render_home(language, procedures, constants):
    de = language == "de"
    title = "SecureSQLite-Referenz" if de else "SecureSQLite reference"
    tagline = ("Offline-Entwicklerhandbuch und vollständige API-Referenz für SecureSQLite und SpiderBasic 4.00."
               if de else "Offline developer guide and complete API reference for SecureSQLite and SpiderBasic 4.00.")
    intro = ("Diese eigenständige Dokumentation folgt Aufbau, Gestaltung, Navigation und technischer Umsetzung der WebUI-Dokumentation. Alle Referenzseiten, Suche, Syntaxhervorhebung und Kopierfunktionen sind lokal verfügbar."
             if de else "This standalone documentation follows the WebUI documentation structure, design, navigation, and technical implementation. All reference pages, search, syntax highlighting, and copy controls are available locally.")
    groups = []
    for key, label_de, summary_en, summary_de in GROUPS:
        count = sum(item["group"] == key for item in procedures)
        count_label = ("Befehl" if count == 1 else "Befehle") if de else ("procedure" if count == 1 else "procedures")
        groups.append(f'<article class="chapter-card"><h2><a href="commands/index.html#{slug(key)}">{esc(label_de if de else key)}</a></h2><p>{esc(summary_de if de else summary_en)} · {count} {count_label}</p></article>')
    content = f"""
<section class="hero"><p class="eyebrow">{"ENTWICKLERDOKUMENTATION" if de else "DEVELOPER DOCUMENTATION"}</p><h1>{esc(title)}</h1><p class="hero-lead">{esc(tagline)}</p><div class="hero-actions"><a class="button primary" href="commands/index.html">{"Befehle und Konstanten" if de else "Commands and constants"}</a><a class="button secondary" href="guides/index.html">{"Anleitungen" if de else "Guides"}</a></div></section>
<section class="content-section intro-copy"><h2>{"Über diese Referenz" if de else "About this reference"}</h2><p>{esc(intro)}</p><p>{"Die Beispiele dieser Dokumentation sind für die Ausführung in der SpiderBasic-IDE mit aktiviertem Debugger vorgesehen. Die Ausgabe der Ergebnisse erfolgt über das Debug-Fenster." if de else "The examples in this documentation are intended to be run in the SpiderBasic IDE with the debugger enabled. Results are displayed in the debug window."}</p><p>{"Nur synthetische Testdaten verwenden. Diese Veröffentlichung ist nicht für uneingeschränkte Produktionsfreigabe bestimmt." if de else "Use synthetic test data only. This release is not intended for unrestricted production approval."}</p></section>
<section class="content-section"><h2>{"Themenübersicht" if de else "API topics"}</h2><div class="chapter-grid">{"".join(groups)}</div></section>
<section class="content-section"><h2>{"Schnellstart" if de else "Quick start"}</h2><p>{inline(GUIDES[1][6] if de else GUIDES[1][5])}</p>{render_code('If SQLite::IsSupported() = #False\n  Debug SQLite::MissingFeatures()\nElse\n  Started = SQLite::Initialize()\n  ; Poll InitializeStatus() until #Init_Ready or #Init_Failed.\nEndIf', language)}</section>
<section class="content-section"><h2>{"Dokumentationsumfang" if de else "Documentation coverage"}</h2><p>{len(procedures)} {"öffentliche Befehle" if de else "public procedures"} · {len(constants)} {"öffentliche Konstanten" if de else "public constants"} · {len(GUIDES)} {"Anleitungen" if de else "guides"}</p><p>{"Jede Befehlsseite enthält Syntax, Beschreibung, Parameter, Rückgabewert, Hinweise, Fehlercodes, Beispiel, Querverweise und Plattformangaben." if de else "Every command page includes syntax, description, parameters, return value, notes, error codes, example, cross-references, and platform information."}</p></section>
"""
    return page_shell(language, "", title, content, "home", "index.html")


def render_command_index(language, procedures, constants):
    de = language == "de"
    all_commands = "".join(
        f'<li><a href="{slug(item["name"])}.html">SQLite::{esc(item["name"])}()</a> <span>{esc(item["de"] if de else item["en"])}</span></li>'
        for item in sorted(procedures, key=lambda p: p["name"].lower())
    )
    constant_rows = "".join(
        f'<tr><td><a href="../constants/{slug(item["name"].lstrip("#"))}.html"><code>SQLite::{esc(item["name"])}</code></a></td><td>{item["value"]}</td><td>{esc(item["de"] if de else item["en"])}</td><td>{esc(item["group"])}</td></tr>'
        for item in sorted(constants, key=lambda c: c["name"].lower())
    )
    groups = []
    for key, de_label, en_summary, de_summary in GROUPS:
        label = de_label if de else key
        members = [p for p in procedures if p["group"] == key]
        links = "".join(f'<li><a href="{slug(p["name"])}.html">SQLite::{esc(p["name"])}()</a> — {esc(p["de"] if de else p["en"])}</li>' for p in members)
        groups.append(f'<section class="api-section" id="{slug(key)}"><h2>{esc(label)}</h2><p>{esc(de_summary if de else en_summary)}</p><ul>{links}</ul></section>')
    title = "Befehle und Konstanten" if de else "Commands and constants"
    content = f"""
<header class="page-heading"><p class="eyebrow">{"ÖFFENTLICHE API" if de else "PUBLIC API"}</p><h1>{title}</h1><p>{"Thematische und alphabetische Referenz der Deklarationen aus SecureSQLite.pbi." if de else "Thematic and alphabetical reference generated from SecureSQLite.pbi declarations."}</p></header>
{"".join(groups)}
<section class="alpha-index" id="all-commands"><h2>{"Alphabetischer Befehlsindex" if de else "Alphabetical command index"}</h2><ul>{all_commands}</ul></section>
<section class="command-section" id="all-constants"><h2>{"Öffentliche Konstanten" if de else "Public constants"}</h2><div class="table-wrap"><table><thead><tr><th>{"Konstante" if de else "Constant"}</th><th>{"Wert" if de else "Value"}</th><th>{"Bedeutung" if de else "Meaning"}</th><th>{"Bereich" if de else "Function area"}</th></tr></thead><tbody>{constant_rows}</tbody></table></div></section>
<section class="command-section" id="errors"><h2>{"Fehlerreferenz" if de else "Error reference"}</h2><p>{"Fehlernamen werden über ErrorName() oder JobErrorName() ausgelesen." if de else "Read error identifiers with ErrorName() or JobErrorName()."}</p><p><a href="../guides/errors.html">{"Vollständige Fehlercodes und Behandlung" if de else "Complete error codes and handling"}</a></p></section>
"""
    return page_shell(language, "../", title, content, "commands", "commands/index.html")


def render_guide_index(language):
    de = language == "de"
    cards = []
    for slug_value, title_en, title_de, intro_en, intro_de, *_ in GUIDES:
        title = title_de if de else title_en
        intro = intro_de if de else intro_en
        cards.append(f'<article class="chapter-card" id="{slug_value}"><h2><a href="{slug_value}.html">{esc(title)}</a></h2><p>{esc(intro)}</p></article>')
    errors = "Fehlerreferenz" if de else "Error reference"
    return f'<header class="page-heading"><p class="eyebrow">{"HANDBUCH" if de else "GUIDES"}</p><h1>{"Anleitungen" if de else "Guides"}</h1><p>{"Grundlagen, Abläufe und Sicherheitsgrenzen der öffentlichen API." if de else "Foundations, workflows, and security boundaries of the public API."}</p></header><div class="chapter-grid">{"".join(cards)}<article class="chapter-card"><h2><a href="errors.html">{errors}</a></h2><p>{"Bedeutung, Ursache, Behandlung und zulässige Folgeoperationen." if de else "Meaning, cause, handling, and permitted next operations."}</p></article></div>'


def render_guide(language, guide):
    de = language == "de"
    slug_value, title_en, title_de, intro_en, intro_de, body_en, body_de = guide
    title = title_de if de else title_en
    body = body_de if de else body_en
    installation_detail = ""
    if slug_value == "installation":
        installation_detail = (
            '<section class="content-section"><h2>'
            + ("Einheitliche Moduleinbindung" if de else "Unified module inclusion")
            + '</h2><pre><code class="language-purebasic">XIncludeFile "SecureSQLite.pbi"</code></pre>'
            + ('<p>Speichern Sie kopierte .sb-Beispiele in dasselbe Verzeichnis wie SecureSQLite.pbi. Legen Sie das vollständige Libraries-Verzeichnis neben die erzeugte HTML-Datei. Der SpiderBasic-Compiler kopiert Libraries nicht automatisch.</p>'
               if de else
               '<p>Save copied .sb examples in the same directory as SecureSQLite.pbi. Place the complete Libraries directory beside the generated HTML file. The SpiderBasic compiler does not copy Libraries automatically.</p>')
            + "</section>"
        )
    related = {
        "getting-started": ["installation", "database-creation", "asynchronous-jobs"],
        "structural-inspection": ["database-opening", "security-architecture"],
        "sql-transactions": ["sql-queries-and-updates", "persistent-storage", "commit-resolution"],
        "backup-and-restore": ["blob-processing", "database-opening"],
        "known-limitations": ["security-architecture", "notes-reference"],
    }.get(slug_value, [])
    links = "".join(f'<li><a href="{name}.html">{esc(next((g[2] if de else g[1] for g in GUIDES if g[0] == name), name))}</a></li>' for name in related)
    demo_manual = (
        f'<p><a href="../../../Demo/SecureSQLite_Notes/README.md">{"Demo-Handbuch (Markdown)" if de else "Demo manual (Markdown)"}</a></p>'
        if slug_value == "notes-reference" else ""
    )
    platform = ("SpiderBasic 4.00; Browser APIs vary by supported runtime. Microsoft Edge is the reference browser."
                if not de else "SpiderBasic 4.00; Browser-APIs richten sich nach der unterstützten Laufzeit. Microsoft Edge ist Referenzbrowser.")
    content = f"""
<nav class="breadcrumbs"><a href="../index.html">{"Übersicht" if de else "Overview"}</a><span>/</span><a href="index.html">{"Anleitungen" if de else "Guides"}</a></nav>
<header class="page-heading"><p class="eyebrow">{"HANDBUCH" if de else "GUIDE"}</p><h1>{esc(title)}</h1><p>{esc(intro_de if de else intro_en)}</p></header>
<section class="content-section"><h2>{"Beschreibung" if de else "Overview"}</h2><p>{inline(body)}</p>{demo_manual}</section>
{installation_detail}
<section class="content-section"><h2>{"Sicherheitshinweis" if de else "Security note"}</h2><p>{"Nur synthetische Daten verwenden. Kein Produktionsfreigabestatus." if de else "Use synthetic data only. No production approval is granted."}</p></section>
<section class="content-section"><h2>{"Unterstützte Plattformen" if de else "Supported platforms"}</h2><p>{esc(platform)}</p></section>
<section class="content-section"><h2>{"Siehe auch" if de else "See also"}</h2><ul>{links}</ul></section>
"""
    return page_shell(language, "../", title, content, "guides", f"guides/{slug_value}.html")


def error_action(code, language):
    en = {
        "STORAGE_BUSY": "Keep the cooperative Web Lock requirement; retry only after the owner has released it.",
        "STORAGE_COMMIT_UNKNOWN": "Call ResolveCommit(); do not automatically repeat the commit.",
        "STORAGE_CONFLICT": "Preserve the existing namespace and use a different empty target if importing.",
        "STORAGE_QUOTA_EXCEEDED": "Treat the operation as failed, preserve the current state, and offer explicit recovery.",
        "STORAGE_UNAVAILABLE": "Fail closed and report that persistent storage is unavailable.",
        "STORAGE_BLOCKED": "Wait for the blocking database connection to close; do not bypass the lock.",
    }
    de = {
        "STORAGE_BUSY": "Kooperative Web-Lock-Pflicht beibehalten; erst nach Freigabe durch den Besitzer erneut versuchen.",
        "STORAGE_COMMIT_UNKNOWN": "ResolveCommit() aufrufen; Commit nicht automatisch wiederholen.",
        "STORAGE_CONFLICT": "Vorhandenen Namespace erhalten; beim Import anderes leeres Ziel verwenden.",
        "STORAGE_QUOTA_EXCEEDED": "Vorgang als fehlgeschlagen behandeln, aktuellen Zustand erhalten und explizite Wiederherstellung anbieten.",
        "STORAGE_UNAVAILABLE": "Sicher abbrechen und nicht verfügbaren persistenten Speicher melden.",
        "STORAGE_BLOCKED": "Warten, bis die blockierende Datenbankverbindung geschlossen ist; Sperre nicht umgehen.",
    }
    actions = de if language == "de" else en
    action = actions.get(code)
    if action:
        return action
    if code.startswith(("ERR_ENVELOPE_", "ERR_BACKUP_AUTH", "ERR_COMMIT_AUTH", "ERR_SNAPSHOT_AUTH")):
        return ("Authentifizierungsfehler nicht als leeren Speicher behandeln; Eingabe ablehnen und Zustand erhalten."
                if language == "de" else
                "Do not treat authentication failure as empty storage; reject the input and preserve state.")
    if code.startswith(("ERR_SNAPSHOT_", "ERR_COMMIT_", "ERR_DATABASE_", "STORAGE_SNAPSHOT_", "STORAGE_DATASET_")):
        return ("Datenbestand nicht überschreiben; konkreten Fehler melden und nur einen ausdrücklich unterstützten Wiederherstellungspfad verwenden."
                if language == "de" else
                "Do not overwrite the dataset; report the exact error and use only an explicitly supported recovery path.")
    if code.startswith(("ERR_KEY_", "ERR_STALE_KEY")):
        return ("Schlüsselzustand nicht wiederverwenden; Sitzung sicher schließen und Fehler melden."
                if language == "de" else
                "Do not reuse the key state; close the session safely and report the error.")
    if code.startswith(("ERR_WASM_", "ERR_SQLCIPHER_", "ERR_CRYPTO_")):
        return ("Kryptografischen/Laufzeitfehler als fatal behandeln; keine unsichere Wiederholung ausführen."
                if language == "de" else
                "Treat the cryptographic/runtime failure as fatal; do not retry unsafely.")
    return ("Exakten Fehlerkontext auslesen, Vorgang nicht als erfolgreich behandeln und nur nach geklärtem Zustand fortfahren."
            if language == "de" else
            "Read the exact error context, do not treat the operation as successful, and continue only after resolving state.")


def render_errors(language, error_codes, error_messages):
    de = language == "de"
    rows = []
    for code in error_codes:
        desc = ERROR_DESCRIPTIONS.get(code)
        if desc:
            meaning = desc[1 if de else 0]
            action = desc[3 if de else 2]
        else:
            source_message = error_messages.get(code, "")
            meaning = (
                f"Implementierungsfehler: {source_message}" if de and source_message else
                "Spezifischer interner Fehler; die Laufzeit lieferte keine feste Meldung." if de else
                f"Implementation error: {source_message}" if source_message else
                "Specific internal failure; the runtime supplied no fixed message."
            )
            action = error_action(code, language)
        rows.append(f'<tr><td><code>{esc(code)}</code></td><td>{esc(meaning)}</td><td>{esc(action)}</td></tr>')
    content = f"""
<nav class="breadcrumbs"><a href="../index.html">{"Übersicht" if de else "Overview"}</a><span>/</span><a href="index.html">{"Anleitungen" if de else "Guides"}</a></nav>
<header class="page-heading"><p class="eyebrow">{"FEHLERREFERENZ" if de else "ERROR REFERENCE"}</p><h1>{"Fehlercodes" if de else "Error codes"}</h1><p>{"Laufzeitfehler über ErrorName()/Error() und Auftragsfehler über JobErrorName()/JobError() lesen. Der konkrete Fehlername bleibt für die Behandlung maßgeblich." if de else "Read runtime errors through ErrorName()/Error() and job errors through JobErrorName()/JobError(). The actual error identifier determines handling."}</p></header>
<section class="command-section"><div class="table-wrap"><table><thead><tr><th>{"Code" if de else "Code"}</th><th>{"Bedeutung / typische Ursache" if de else "Meaning / typical cause"}</th><th>{"Empfohlene Behandlung und Folgeoperation" if de else "Recommended handling and next operation"}</th></tr></thead><tbody>{"".join(rows)}</tbody></table></div></section>
<p>{"Bei STORAGE_COMMIT_UNKNOWN ResolveCommit() verwenden; nie automatisch erneut committen. STORAGE_CONFLICT, STORAGE_UNAVAILABLE und Authentifizierungsfehler niemals als EMPTY behandeln." if de else "For STORAGE_COMMIT_UNKNOWN use ResolveCommit(); never retry automatically. Never treat STORAGE_CONFLICT, STORAGE_UNAVAILABLE, or authentication errors as EMPTY."}</p>
"""
    return page_shell(language, "../", "Fehlercodes" if de else "Error codes", content, "guides", "guides/errors.html")


def render_examples(language):
    de = language == "de"
    examples = [
        ("SecureSQLite_Basic.sb", "Initialization, create, parameter binding, query, commit, and lock.", "Initialisierung, Erstellung, Parameterbindung, Abfrage, Commit und Sperrung."),
        ("SecureSQLite_Password.sb", "Change password and reopen with the new password.", "Passwort ändern und mit dem neuen Passwort erneut öffnen."),
        ("SecureSQLite_Backup.sb", "Authenticated backup export and import into an empty namespace.", "Authentifizierter Backup-Export und Import in einen leeren Namespace."),
        ("SecureSQLite_Inactivity.sb", "Application-level inactivity policy with explicit lock handling.", "Anwendungsseitige Inaktivitätsrichtlinie mit expliziter Sperrbehandlung."),
    ]
    cards = "".join(
        f'<article class="chapter-card"><h2><a href="../../../Demo/{esc(file)}">{esc(file)}</a></h2><p>{esc(de_text if de else en_text)}</p></article>'
        for file, en_text, de_text in examples
    )
    integrated = (
        f'<article class="chapter-card"><h2><a href="../../../SecureSQLite.pbi">SecureSQLite.pbi</a></h2>'
        f'<p>{"Öffnen Sie die Moduldatei direkt in SpiderBasic 4.00 und starten Sie sie mit F5. Das integrierte Demo fragt ein Passwort ab; die vollständigen Libraries müssen neben der erzeugten HTML-Datei liegen." if de else "Open the module file directly in SpiderBasic 4.00 and run it with F5. The integrated demo prompts for a password; the complete Libraries directory must be beside the generated HTML file."}</p></article>'
    )
    content = f'<header class="page-heading"><p class="eyebrow">{"BEISPIELE" if de else "EXAMPLES"}</p><h1>{"Beispiele" if de else "Examples"}</h1><p>{"Vier eigenständig kompilierbare SpiderBasic-4.00-Programme mit synthetischen Daten sowie das direkt ausführbare Anwendungsdemo in SecureSQLite.pbi. Alle bestehen aus regulärem SpiderBasic-Code und der öffentlichen API, ohne eigenes JavaScript." if de else "Four standalone SpiderBasic 4.00 programs using synthetic data, plus the runnable integrated application demo in SecureSQLite.pbi. All consist of regular SpiderBasic code and the public API, without hand-written JavaScript."}</p></header><div class="chapter-grid">{integrated}{cards}</div><p>{"Die Beispielpasswörter der vier separaten Programme sind öffentlich und dürfen nicht wiederverwendet werden. Das integrierte Demo speichert das eingegebene Passwort nicht." if de else "The sample passwords in the four standalone programs are public and must never be reused. The integrated demo does not store the entered password."}</p>'
    return page_shell(language, "../", "Beispiele" if de else "Examples", content, "examples", "examples/index.html")


def render_license(language):
    de = language == "de"
    items = [
        ("SQLCipher 4.20.0 community", "Zetetic BSD-style license; bundled as Licenses/SQLCipher-LICENSE.txt.", "Zetetic-BSD-artige Lizenz; enthalten als Licenses/SQLCipher-LICENSE.txt."),
        ("SQLite 3.54.1", "Public domain.", "Gemeinfrei (Public Domain)."),
        ("OpenSSL provider 3.5.9", "Apache License 2.0; bundled as Licenses/OpenSSL-LICENSE.txt.", "Apache-Lizenz 2.0; enthalten als Licenses/OpenSSL-LICENSE.txt."),
        ("SpiderBasic 4.00", "Third-party compiler/runtime; not included or relicensed.", "Compiler/Laufzeit eines Drittanbieters; nicht enthalten und nicht neu lizenziert."),
    ]
    rows = "".join(f'<tr><th>{esc(name)}</th><td>{esc(en if not de else de_text)}</td></tr>' for name, en, de_text in items)
    content = f'<header class="page-heading"><p class="eyebrow">{"LIZENZ" if de else "LICENSE"}</p><h1>{"Komponenten und Hinweise" if de else "Components and notices"}</h1></header><section class="command-section"><table><tbody>{rows}</tbody></table></section><p>{"Dieses isolierte Entwicklungs-Release ist nicht für Produktion freigegeben." if de else "This isolated development release is not production-approved."}</p>'
    return page_shell(language, "../", "Lizenz" if de else "License", content, "license", "license/index.html")


def render_search_index(procedures, constants, error_codes, error_messages):
    result = {"de": [], "en": []}
    for language in ("de", "en"):
        for item in procedures:
            group = next((g[1] if language == "de" else g[0] for g in GROUPS if g[0] == item["group"]), item["group"])
            result[language].append({
                "title": f"SQLite::{item['name']}()",
                "description": item[language],
                "category": group,
                "terms": f"{item['name']} {item['signature']} {group} {item['en']} {item['de']}",
                "href": f"commands/{slug(item['name'])}.html",
            })
        for item in constants:
            result[language].append({
                "title": f"SQLite::{item['name']}",
                "description": item[language],
                "category": item["group"],
                "terms": f"{item['name']} {item['value']} {item['group']} {item['en']} {item['de']}",
                "href": f"constants/{slug(item['name'].lstrip('#'))}.html",
            })
        for code in error_codes:
            result[language].append({
                "title": code,
                "description": ERROR_DESCRIPTIONS.get(code, (error_messages.get(code, "Error code"),))[0],
                "category": "Errors",
                "terms": f"{code} {error_messages.get(code, '')} {' '.join(ERROR_DESCRIPTIONS.get(code, ('',))) }",
                "href": "guides/errors.html",
            })
        for item in GUIDES:
            result[language].append({
                "title": item[2] if language == "de" else item[1],
                "description": item[4] if language == "de" else item[3],
                "category": "Anleitungen" if language == "de" else "Guides",
                "terms": " ".join(item),
                "href": f"guides/{item[0]}.html",
            })
    return "window.SecureSQLiteSearchIndex = " + json.dumps(result, ensure_ascii=False, separators=(",", ":")) + ";\n"


def main():
    procedures, constants = parse_api()
    example_directory = SITE / "examples"
    example_directory.mkdir(parents=True, exist_ok=True)
    compatibility_download = COMPATIBILITY_EXAMPLE.read_text(encoding="utf-8-sig")
    (example_directory / "secure-sqlite-compatibility.sb").write_bytes(
        b"\xef\xbb\xbf" + compatibility_download.encode("utf-8")
    )
    for item in procedures:
        source_name = f"secure-sqlite-{slug(item['name'])}.sb"
        source = example_for(item, "en")
        (example_directory / source_name).write_bytes(
            b"\xef\xbb\xbf" + source.encode("utf-8")
        )
    runtime = DEV_ROOT / "src"
    entry = runtime / "phase050" / "secure-sqlite-runtime.mjs"
    pending = [entry]
    included = set()
    while pending:
        file = pending.pop().resolve()
        if file in included:
            continue
        included.add(file)
        if file.suffix not in (".mjs", ".js") or "internal-test-hooks" in file.name:
            continue
        text = file.read_text(encoding="utf-8-sig")
        for dependency in re.findall(r"from\s+['\"](\.[^'\"]+)['\"]", text):
            path = (file.parent / dependency).resolve()
            if "internal-test-hooks" not in path.name:
                pending.append(path)
    codes = set()
    for file in included:
        if file.suffix in (".mjs", ".js") and "internal-test-hooks" not in file.name:
            codes.update(re.findall(r"['\"]((?:ERR|STORAGE)_[A-Z0-9_]+)['\"]", file.read_text(encoding="utf-8-sig")))
    codes = sorted(code for code in codes if not code.endswith("_"))
    source_texts = [file.read_text(encoding="utf-8-sig") for file in sorted(included) if file.suffix in (".mjs", ".js")]
    error_messages = {}
    for code in codes:
        pattern = re.compile(r"['\"]" + re.escape(code) + r"['\"]\s*,\s*(['\"`])(.*?)\1", re.DOTALL)
        for source_text in source_texts:
            match = pattern.search(source_text)
            if match:
                error_messages[code] = match.group(2).replace("\\n", " ").strip()
                break
    if not TEMPLATE.exists():
        raise FileNotFoundError("The WebUI documentation template is required at " + str(TEMPLATE))
    for generated in ("de", "en", "assets", "index.html", "api-manifest.json"):
        path = SITE / generated
        if path.is_dir():
            shutil.rmtree(path)
        elif path.exists():
            path.unlink()
    for directory in ("de/commands", "en/commands", "de/constants", "en/constants",
                      "de/guides", "en/guides", "de/examples", "en/examples",
                      "de/license", "en/license", "assets"):
        (SITE / directory).mkdir(parents=True, exist_ok=True)
    shutil.copyfile(TEMPLATE / "assets/style.css", ASSETS / "style.css")
    javascript = (TEMPLATE / "assets/documentation.js").read_text(encoding="utf-8")
    javascript = javascript.replace("WebUISearchIndex", "SecureSQLiteSearchIndex")
    javascript = javascript.replace("WebUI::", "SQLite::")
    (ASSETS / "documentation.js").write_text(javascript, encoding="utf-8")
    (ASSETS / "search-index.js").write_text(render_search_index(procedures, constants, codes, error_messages), encoding="utf-8")
    (SITE / "index.html").write_text(f"""<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>SecureSQLite {VERSION} — Documentation</title><link rel="stylesheet" href="assets/style.css"><script defer src="assets/documentation.js"></script></head>
<body class="language-picker"><button class="icon-button language-theme" type="button" data-theme-toggle aria-label="Toggle light / dark">◐</button>
<main class="language-card"><div class="brand-mark">S</div><p class="eyebrow">SPIDERBASIC 4.00 · SECURESQLITE {VERSION}</p><h1>SecureSQLite Documentation</h1>
<p>Offline HTML developer guide and API reference. Choose a language to continue.</p>
<div class="language-options"><a class="button primary" href="en/index.html">English reference <span>→</span></a>
<a class="button secondary" href="de/index.html">Deutsche Referenz <span>→</span></a></div>
<p class="muted">Open this file directly in a browser. No server, Internet access, or development tools are required.</p>
</main></body></html>
""", encoding="utf-8")
    for language in ("de", "en"):
        (SITE / language / "index.html").write_text(render_home(language, procedures, constants), encoding="utf-8")
        (SITE / language / "commands" / "index.html").write_text(render_command_index(language, procedures, constants), encoding="utf-8")
        for item in procedures:
            (SITE / language / "commands" / f"{slug(item['name'])}.html").write_text(
                render_command(item, language, procedures, constants), encoding="utf-8")
        for item in constants:
            (SITE / language / "constants" / f"{slug(item['name'].lstrip('#'))}.html").write_text(
                render_constant(item, language, constants, procedures), encoding="utf-8")
        (SITE / language / "guides" / "index.html").write_text(
            page_shell(language, "../", "Anleitungen" if language == "de" else "Guides",
                       render_guide_index(language), "guides", "guides/index.html"), encoding="utf-8")
        for guide in GUIDES:
            (SITE / language / "guides" / f"{guide[0]}.html").write_text(
                render_guide(language, guide), encoding="utf-8")
        (SITE / language / "guides" / "errors.html").write_text(
            render_errors(language, codes, error_messages), encoding="utf-8")
        (SITE / language / "examples" / "index.html").write_text(
            render_examples(language), encoding="utf-8")
        (SITE / language / "license" / "index.html").write_text(
            render_license(language), encoding="utf-8")
    manifest = {
        "publicProcedureCount": len(procedures),
        "publicConstantCount": len(constants),
        "errorIdentifierCount": len(codes),
        "guideCount": len(GUIDES),
        "languages": ["de", "en"],
        "procedures": [item["name"] for item in procedures],
        "constants": [
            {"name": item["name"], "value": item["value"], "commands": item["commands"]}
            for item in constants
        ],
        "errorIdentifiers": codes,
    }
    (SITE / "api-manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Generated {len(procedures)} command and {len(constants)} constant pages in two languages.")
    print(f"Documented {len(codes)} error identifiers and {len(GUIDES)} bilingual guides.")


if __name__ == "__main__":
    main()
