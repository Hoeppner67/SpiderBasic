# Import-/Export-API-Vorschlag

## Empfohlene Trennung

Die operaiven Sicherheitsschnittstellen sollten ueber `Security::` laufen.
Normale Datenbankoperationen bleiben in `SQLite::`. Die folgenden Signaturen
sind Vorschlaege fuer die Implementierungsphase und aendern keine
oeffentlichen Module.

## Vorschlag Security-Namespace

```text
Security::StartSnapshotExport(Database, Options?)
  -> JobHandle

Security::StartSnapshotImport(Database, RestoreMode, Options?)
  -> JobHandle

Security::CancelFileJob(JobHandle)
  -> Result

Security::GetFileJobStatus(JobHandle)
  -> JobStatus

Security::GetFileJobError(JobHandle)
  -> ErrorCode
```

Einfache Wrapper koennten `SQLite::Export(Database, FileHandle)` und
`SQLite::Import(Database, FileHandle, RestoreMode)` anbieten. Das native
SpiderBasic-Binaerspeicherbruecke ist aber nicht nachgewiesen.
`SQLite::ExportMemory()` darf nicht als public supported Funktion verstanden
werden, bevor eine native Binaerspeicherbruecke gemessen und sicher
benannt wurde.

## Job-Zustaende

- `Started`
- `Preparing`
- `DownloadReady`
- `DownloadTriggered`
- `FileSelectionCancelled`
- `ImportReading`
- `FormatValidated`
- `Authenticating`
- `PolicyChecking`
- `IntegrityChecking`
- `KeyTransferring`
- `Completed`
- `Failed`
- `Stale`
- `Cancelled`

## Result-Codes

- `ERR_IMPORT_CANCELLED`
- `ERR_IMPORT_TOO_LARGE`
- `ERR_SNAPSHOT_FORMAT`
- `ERR_SNAPSHOT_VERSION`
- `ERR_SNAPSHOT_PROFILE`
- `ERR_SNAPSHOT_AUTH`
- `ERR_SNAPSHOT_KEY_STATE`
- `ERR_RESTORE_IDENTITY`
- `ERR_RESTORE_STALE_REVISION`
- `ERR_RESTORE_STALE_GENERATION`
- `ERR_RESTORE_HISTORY`
- `ERR_RESTORE_BUSY`
- `ERR_RESOURCE_ALLOCATION`
- `ERR_STALE_OPERATION`
- `ERR_DATABASE_POISONED`

Alle Job-IDs sind generationsgebunden. Nach Close, Release oder Reload darf
ein spaeteres Resultat keine Datenbank reaktivieren.
