# SecureSQLite example programs

The four programs under `Demo/` are standalone SpiderBasic
4.00 sources. Each includes the public `SecureSQLite.pbi`, uses synthetic
database names and values, and follows the asynchronous job lifecycle. Each
includes the root module and relies on its relative Libraries bootstrap.

| File | Demonstrates |
|---|---|
| `SecureSQLite_Basic.sb` | Initialization, create, parameterized insert, query, persistent commit, lock. |
| `SecureSQLite_Password.sb` | Confirmed-state password change, lock, rejection of the old password, and reopen with the new one. |
| `SecureSQLite_Backup.sb` | Authenticated backup export/download, user-selected file validation, and atomic import into a new empty namespace. |
| `SecureSQLite_Inactivity.sb` | Configurable idle threshold (default 15 minutes), user-activity tracking, immediate sensitive-content hiding, job/state checks, explicit commit/resolve handling, lock failure handling, and password re-entry. |

These are learning examples, not drop-in production application code. They
contain no hand-written JavaScript: file download (`CreateFile()`,
`WriteData()`, `ExportFile()`), file selection (`OpenFileRequester()`,
`ReadFile()`, `ReadData()`), password input (gadgets) and activity tracking
(gadget events) use regular SpiderBasic commands. Sample
passwords are public synthetic values and must never be reused. Password
strings in JavaScript cannot be reliably zeroed. The inactivity example makes
one explicit policy choice: pending, non-transactional changes are committed
once before idle locking. An open SQL transaction, failed commit, unknown
commit that cannot be confirmed, or failed cryptographic lock leaves sensitive
content hidden and is reported as a failure. It never silently discards
uncommitted data or repeats an unknown commit.

The backup UI downloads a `.ssbackup` file and then requires the user to select
that file. It does not import over an existing namespace. Activity counts only
as gadget events (click, typing); mouse movement alone does not.

Place the complete `Libraries/` directory next to the generated HTML file.
The module's automatic bootstrap loads the bridge from that relative path;
the examples do not contain a separately maintained bridge loader.

Open each `.sb` file in SpiderBasic 4.00 and compile it as a web application.
Copy the complete `Libraries/` directory next to the generated HTML file, then
serve both from the same HTTP(S) origin. Running the packaged examples does not
require Node.js or npm.
