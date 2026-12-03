#include "sqlite3.h"

#include <limits.h>
#include <stdint.h>
#include <stdlib.h>
#include <string.h>

#define PHASE0442A5_METADATA "__phase0442a5_meta"
#define PHASE0442A5_STATEMENT_SAVEPOINT "__phase0442a5_statement"
#define PHASE0442A5_MAX_REVISION INT64_C(9007199254740991)
#define PHASE0442A5_FAULT_METADATA_READ 1
#define PHASE0442A5_FAULT_REVISION_STAGE 2
#define PHASE0442A5_FAULT_STATEMENT_ROLLBACK 3
#define PHASE0442A5_FAULT_COMMIT_AFTER_REVISION_STAGE 4
#define PHASE0443_5_FAULT_BACKUP_INIT 5
#define PHASE0443_5_FAULT_BACKUP_STEP_BEFORE_FIRST 6
#define PHASE0443_5_FAULT_BACKUP_STEP_PARTIAL 7
#define PHASE0443_5_FAULT_BACKUP_BUSY 8
#define PHASE0443_5_FAULT_BACKUP_FINISH 9
#define PHASE0443_5_FAULT_TARGET_METADATA 10
#define PHASE0443_5_FAULT_TARGET_VERIFY 11
#define PHASE0443_5_FAULT_CLEANUP 12

#ifdef PHASE0442A5_TEST_FAULT_INJECTION
static int phase0442a5_pending_test_fault;

static int take_test_fault(int fault) {
    if (phase0442a5_pending_test_fault != fault) return 0;
    phase0442a5_pending_test_fault = 0;
    return 1;
}

int phase0442a5_test_inject_fault(int fault) {
    if (fault < PHASE0442A5_FAULT_METADATA_READ ||
        fault > PHASE0442A5_FAULT_COMMIT_AFTER_REVISION_STAGE ||
        phase0442a5_pending_test_fault != 0) {
        return SQLITE_MISUSE;
    }
    phase0442a5_pending_test_fault = fault;
    return SQLITE_OK;
}

int phase0443_5_test_inject_fault(int fault) {
    if (fault < PHASE0443_5_FAULT_BACKUP_INIT ||
        fault > PHASE0443_5_FAULT_CLEANUP ||
        phase0442a5_pending_test_fault != 0) {
        return SQLITE_MISUSE;
    }
    phase0442a5_pending_test_fault = fault;
    return SQLITE_OK;
}
#else
#define take_test_fault(fault) 0
#endif

typedef struct managed_database managed_database;
typedef struct managed_statement managed_statement;
typedef struct tracked_savepoint tracked_savepoint;

enum control_operation {
    CONTROL_NONE = 0,
    CONTROL_BEGIN,
    CONTROL_COMMIT,
    CONTROL_ROLLBACK,
    CONTROL_SAVEPOINT_BEGIN,
    CONTROL_SAVEPOINT_RELEASE,
    CONTROL_SAVEPOINT_ROLLBACK
};

struct tracked_savepoint {
    char *name;
    int data_dirty;
    int schema_dirty;
    int revision_staged;
    int64_t staged_revision;
    tracked_savepoint *next;
};

struct managed_statement {
    sqlite3_stmt *statement;
    enum control_operation control;
    char *savepoint_name;
    tracked_savepoint *reserved_savepoint;
    int started;
    int private_savepoint;
    int began_in_autocommit;
    int before_data_dirty;
    int before_schema_dirty;
    int before_revision_staged;
    int64_t before_staged_revision;
    int before_schema_version;
    managed_statement *next;
};

struct managed_database {
    uint32_t handle;
    sqlite3 *database;
    int key_applied;
    int authorizer_installed;
    int faulted;
    int internal_operation;
    int snapshot_active;
    int historical_source;
    int historical_target;
    int data_dirty;
    int schema_dirty;
    int revision_staged;
    int64_t staged_revision;
    int64_t revision;
    enum control_operation pending_control;
    char *pending_savepoint_name;
    managed_statement *statements;
    tracked_savepoint *savepoints;
    managed_database *next;
};

static managed_database *managed_databases;
static uint32_t next_managed_handle = 1;

static int equals_ascii(const char *left, const char *right) {
    unsigned char a;
    unsigned char b;
    if (left == NULL || right == NULL) return left == right;
    while (*left != '\0' && *right != '\0') {
        a = (unsigned char)*left++;
        b = (unsigned char)*right++;
        if (a >= 'A' && a <= 'Z') a = (unsigned char)(a + ('a' - 'A'));
        if (b >= 'A' && b <= 'Z') b = (unsigned char)(b + ('a' - 'A'));
        if (a != b) return 0;
    }
    return *left == *right;
}

static char *copy_string(const char *value) {
    size_t length;
    char *copy;
    if (value == NULL) return NULL;
    length = strlen(value);
    if (length == SIZE_MAX) return NULL;
    copy = (char *)malloc(length + 1);
    if (copy != NULL) memcpy(copy, value, length + 1);
    return copy;
}

static managed_database *find_managed_database(uint32_t handle) {
    managed_database *entry;
    for (entry = managed_databases; entry != NULL; entry = entry->next) {
        if (entry->handle == handle) return entry;
    }
    return NULL;
}

static managed_database *find_managed_by_database(sqlite3 *database) {
    managed_database *entry;
    for (entry = managed_databases; entry != NULL; entry = entry->next) {
        if (entry->database == database) return entry;
    }
    return NULL;
}

static managed_statement *find_statement(managed_database *entry, sqlite3_stmt *statement) {
    managed_statement *item;
    for (item = entry->statements; item != NULL; item = item->next) {
        if (item->statement == statement) return item;
    }
    return NULL;
}

static void free_savepoints(tracked_savepoint *savepoint) {
    while (savepoint != NULL) {
        tracked_savepoint *next = savepoint->next;
        free(savepoint->name);
        free(savepoint);
        savepoint = next;
    }
}

static void clear_transaction_state(managed_database *entry) {
    entry->data_dirty = 0;
    entry->schema_dirty = 0;
    entry->revision_staged = 0;
    entry->staged_revision = 0;
    free_savepoints(entry->savepoints);
    entry->savepoints = NULL;
}

static void commit_transaction_state(managed_database *entry) {
    if (entry->revision_staged) entry->revision = entry->staged_revision;
    clear_transaction_state(entry);
}

static void free_statement(managed_database *entry, managed_statement *statement) {
    managed_statement **cursor = &entry->statements;
    while (*cursor != NULL && *cursor != statement) cursor = &(*cursor)->next;
    if (*cursor == statement) *cursor = statement->next;
    free(statement->savepoint_name);
    if (statement->reserved_savepoint != NULL) {
        free(statement->reserved_savepoint->name);
        free(statement->reserved_savepoint);
    }
    free(statement);
}

static int register_database(
    managed_database *entry,
    sqlite3 *database,
    sqlite3 **out_database,
    uint32_t *out_handle
) {
    if (entry == NULL || database == NULL || out_database == NULL ||
        out_handle == NULL || next_managed_handle == 0 ||
        next_managed_handle > INT_MAX) {
        return SQLITE_MISUSE;
    }
    entry->handle = next_managed_handle++;
    entry->database = database;
    entry->next = managed_databases;
    managed_databases = entry;
    *out_database = database;
    *out_handle = entry->handle;
    return SQLITE_OK;
}

static int open_managed_database(
    const char *filename,
    int flags,
    sqlite3 **out_database,
    uint32_t *out_handle
) {
    sqlite3 *database = NULL;
    managed_database *entry;
    int result;
    int close_result;

    if (filename == NULL || out_database == NULL || out_handle == NULL ||
        (flags != SQLITE_OPEN_READWRITE &&
         flags != (SQLITE_OPEN_READWRITE | SQLITE_OPEN_CREATE | SQLITE_OPEN_EXCLUSIVE))) {
        return SQLITE_MISUSE;
    }
    *out_database = NULL;
    *out_handle = 0;
    if (next_managed_handle == 0 || next_managed_handle > INT_MAX) return SQLITE_MISUSE;

    if ((flags & SQLITE_OPEN_EXCLUSIVE) != 0) {
        sqlite3_vfs *vfs;
        int exists = 0;
        result = sqlite3_initialize();
        if (result != SQLITE_OK) return result;
        vfs = sqlite3_vfs_find(NULL);
        if (vfs == NULL || vfs->xAccess == NULL) return SQLITE_CANTOPEN;
        result = vfs->xAccess(vfs, filename, SQLITE_ACCESS_EXISTS, &exists);
        if (result != SQLITE_OK) return result;
        if (exists) return SQLITE_CANTOPEN;
    }

    entry = (managed_database *)calloc(1, sizeof(*entry));
    if (entry == NULL) return SQLITE_NOMEM;
    result = sqlite3_open_v2(filename, &database, flags, NULL);
    if (result != SQLITE_OK) {
        if (database != NULL) {
            close_result = sqlite3_close(database);
            if (close_result != SQLITE_OK) {
                int register_result = register_database(entry, database, out_database, out_handle);
                return register_result == SQLITE_OK ? close_result : register_result;
            }
        }
        free(entry);
        return result;
    }
    result = register_database(entry, database, out_database, out_handle);
    if (result != SQLITE_OK) {
        close_result = sqlite3_close(database);
        if (close_result == SQLITE_OK) {
            free(entry);
            return result;
        }
        return close_result;
    }
    return SQLITE_OK;
}

int phase0442a5_open_new(const char *filename, sqlite3 **database, uint32_t *handle) {
    return open_managed_database(
        filename,
        SQLITE_OPEN_READWRITE | SQLITE_OPEN_CREATE | SQLITE_OPEN_EXCLUSIVE,
        database,
        handle
    );
}

int phase0442a5_open_existing(const char *filename, sqlite3 **database, uint32_t *handle) {
    return open_managed_database(filename, SQLITE_OPEN_READWRITE, database, handle);
}

static int read_metadata(managed_database *entry, unsigned char *identity, int64_t *revision);
static void wipe_format(unsigned char *buffer, size_t length);

int phase0443_4_mark_historical_source(
    uint32_t handle,
    const unsigned char *identity,
    int identity_length,
    int64_t revision
) {
    managed_database *entry = find_managed_database(handle);
    unsigned char actual_identity[16];
    int64_t actual_revision = 0;
    int result;
    if (entry == NULL || !entry->key_applied || entry->authorizer_installed == 0 ||
        entry->historical_source || entry->historical_target ||
        identity == NULL || identity_length != 16 ||
        revision < 1 || revision > PHASE0442A5_MAX_REVISION ||
        !sqlite3_get_autocommit(entry->database) ||
        sqlite3_next_stmt(entry->database, NULL) != NULL) {
        return SQLITE_MISUSE;
    }
    entry->internal_operation = 1;
    result = read_metadata(entry, actual_identity, &actual_revision);
    entry->internal_operation = 0;
    if (result == SQLITE_OK &&
        (actual_revision != revision ||
         memcmp(actual_identity, identity, 16) != 0)) {
        result = SQLITE_CORRUPT;
    }
    wipe_format(actual_identity, sizeof(actual_identity));
    if (result == SQLITE_OK) entry->historical_source = 1;
    return result;
}

int phase0443_4_prepare_historical_target(uint32_t handle) {
    managed_database *entry = find_managed_database(handle);
    sqlite3_stmt *statement = NULL;
    int result;
    int application_schema_count = -1;
    if (entry == NULL || !entry->key_applied || entry->authorizer_installed == 0 ||
        entry->historical_source || entry->historical_target ||
        entry->revision != 1 ||
        !sqlite3_get_autocommit(entry->database) ||
        sqlite3_next_stmt(entry->database, NULL) != NULL) {
        return SQLITE_MISUSE;
    }
    entry->internal_operation = 1;
    result = sqlite3_prepare_v2(
        entry->database,
        "SELECT count(*) FROM main.sqlite_schema "
        "WHERE lower(name) <> lower('__phase0442a5_meta')",
        -1,
        &statement,
        NULL
    );
    if (result == SQLITE_OK) result = sqlite3_step(statement);
    if (result == SQLITE_ROW) {
        application_schema_count = sqlite3_column_int(statement, 0);
        result = sqlite3_step(statement);
        if (result == SQLITE_DONE) result = SQLITE_OK;
    }
    if (statement != NULL) {
        int finalize_result = sqlite3_finalize(statement);
        if (result == SQLITE_OK && finalize_result != SQLITE_OK) result = finalize_result;
    }
    entry->internal_operation = 0;
    if (result == SQLITE_OK && application_schema_count != 0) result = SQLITE_MISUSE;
    if (result == SQLITE_OK) entry->historical_target = 1;
    return result;
}

int phase0443_4_copy_database(
    uint32_t source_handle,
    uint32_t target_handle,
    const unsigned char *identity,
    int identity_length
) {
    managed_database *source = find_managed_database(source_handle);
    managed_database *target = find_managed_database(target_handle);
    sqlite3_backup *backup = NULL;
    sqlite3_stmt *statement = NULL;
    int result = SQLITE_OK;
    int finish_result = SQLITE_OK;

    if (source == NULL || target == NULL || !source->key_applied ||
        !target->key_applied || source->faulted || target->faulted ||
        source->snapshot_active || target->snapshot_active ||
        !source->historical_source || !target->historical_target ||
        identity == NULL || identity_length != 16 ||
        sqlite3_next_stmt(source->database, NULL) != NULL ||
        sqlite3_next_stmt(target->database, NULL) != NULL ||
        !sqlite3_get_autocommit(source->database) ||
        !sqlite3_get_autocommit(target->database) ||
        sqlite3_db_filename(source->database, "main") == NULL ||
        sqlite3_db_filename(target->database, "main") == NULL ||
        strcmp(sqlite3_db_filename(source->database, "main"),
               sqlite3_db_filename(target->database, "main")) == 0) {
        return SQLITE_MISUSE;
    }

    source->internal_operation = 1;
    target->internal_operation = 1;
    if (take_test_fault(PHASE0443_5_FAULT_BACKUP_INIT)) {
        result = SQLITE_IOERR;
    } else if (take_test_fault(PHASE0443_5_FAULT_BACKUP_BUSY)) {
        result = SQLITE_BUSY;
    }
    if (take_test_fault(PHASE0443_5_FAULT_BACKUP_STEP_BEFORE_FIRST)) {
        result = SQLITE_IOERR;
    }
    if (result == SQLITE_OK) {
        backup = sqlite3_backup_init(target->database, "main", source->database, "main");
        if (backup == NULL) {
            result = sqlite3_errcode(target->database);
        } else {
            result = sqlite3_backup_step(backup, 1);
            if (take_test_fault(PHASE0443_5_FAULT_BACKUP_STEP_PARTIAL) &&
                (result == SQLITE_OK || result == SQLITE_ROW)) {
                result = SQLITE_IOERR;
            }
            if (result == SQLITE_OK || result == SQLITE_ROW) {
                while (result == SQLITE_OK || result == SQLITE_ROW) {
                    result = sqlite3_backup_step(backup, 1);
                }
            }
            finish_result = sqlite3_backup_finish(backup);
            if (take_test_fault(PHASE0443_5_FAULT_BACKUP_FINISH)) {
                result = SQLITE_IOERR;
            } else if (result == SQLITE_DONE) {
                result = finish_result;
            } else if (finish_result != SQLITE_OK) {
                result = finish_result;
            }
        }
    }
    /*
     * The existing normal build never sets a test fault; fault injection is
     * compiled only in the separate test artifact.
     */

    if (result == SQLITE_OK &&
        take_test_fault(PHASE0443_5_FAULT_TARGET_METADATA)) {
        result = SQLITE_IOERR;
    }
    if (result == SQLITE_OK) result = sqlite3_exec(
        target->database,
        "BEGIN",
        NULL,
        NULL,
        NULL
    );
    if (result == SQLITE_OK) {
        result = sqlite3_prepare_v2(
            target->database,
            "UPDATE main.\"__phase0442a5_meta\" "
            "SET database_identity=?, data_revision=1 WHERE id=1",
            -1,
            &statement,
            NULL
        );
    }
    if (result == SQLITE_OK) {
        result = sqlite3_bind_blob(statement, 1, identity, identity_length, SQLITE_TRANSIENT);
    }
    if (result == SQLITE_OK) {
        result = sqlite3_step(statement);
        if (result == SQLITE_DONE) result = SQLITE_OK;
    }
    if (statement != NULL) {
        int finalize_result = sqlite3_finalize(statement);
        if (result == SQLITE_OK && finalize_result != SQLITE_OK) result = finalize_result;
        statement = NULL;
    }
    if (result == SQLITE_OK) {
        result = sqlite3_exec(
            target->database,
            "COMMIT",
            NULL,
            NULL,
            NULL
        );
    } else {
        sqlite3_exec(target->database, "ROLLBACK", NULL, NULL, NULL);
    }

    if (result == SQLITE_OK &&
        take_test_fault(PHASE0443_5_FAULT_TARGET_VERIFY)) {
        result = SQLITE_IOERR;
    }
    if (result == SQLITE_OK) {
        unsigned char copied_identity[16];
        int64_t copied_revision = 0;
        result = read_metadata(target, copied_identity, &copied_revision);
        if (result == SQLITE_OK &&
            (copied_revision != 1 ||
             memcmp(copied_identity, identity, 16) != 0)) {
            result = SQLITE_CORRUPT;
        }
        wipe_format(copied_identity, sizeof(copied_identity));
        if (result == SQLITE_OK) target->revision = 1;
    }

    if (result == SQLITE_OK &&
        take_test_fault(PHASE0443_5_FAULT_CLEANUP)) {
        result = SQLITE_IOERR;
    }
    target->internal_operation = 0;
    source->internal_operation = 0;
    target->historical_target = 0;
    source->historical_source = 0;
    return result;
}

static void wipe_format(unsigned char *buffer, size_t length) {
    volatile unsigned char *target = (volatile unsigned char *)buffer;
    size_t index;
    for (index = 0; index < length; index++) target[index] = 0;
}

int phase0442a5_apply_raw_key(uint32_t handle, const unsigned char *key, int key_length) {
    static const unsigned char hex[] = "0123456789abcdef";
    managed_database *entry = find_managed_database(handle);
    unsigned char format[68];
    int result;
    int index;
    if (entry == NULL || entry->key_applied || entry->authorizer_installed ||
        key == NULL || key_length != 32) {
        return SQLITE_MISUSE;
    }
    format[0] = 'x';
    format[1] = '\'';
    for (index = 0; index < 32; index++) {
        format[2 + index * 2] = hex[key[index] >> 4];
        format[3 + index * 2] = hex[key[index] & 0x0f];
    }
    format[66] = '\'';
    format[67] = '\0';
    result = sqlite3_key_v2(entry->database, "main", format, 67);
    wipe_format(format, sizeof(format));
    if (result == SQLITE_OK) entry->key_applied = 1;
    return result;
}

static int internal_exec(managed_database *entry, const char *sql) {
    int result;
    entry->internal_operation = 1;
    result = sqlite3_exec(entry->database, sql, NULL, NULL, NULL);
    entry->internal_operation = 0;
    return result;
}

static int internal_read_schema_version(managed_database *entry, int *version) {
    sqlite3_stmt *statement = NULL;
    int result;
    entry->internal_operation = 1;
    result = sqlite3_prepare_v2(
        entry->database, "PRAGMA main.schema_version", -1, &statement, NULL
    );
    if (result == SQLITE_OK) {
        result = sqlite3_step(statement);
        if (result == SQLITE_ROW && sqlite3_column_type(statement, 0) == SQLITE_INTEGER) {
            *version = sqlite3_column_int(statement, 0);
            result = SQLITE_OK;
        } else if (result == SQLITE_ROW) {
            result = SQLITE_CORRUPT;
        }
    }
    if (statement != NULL) {
        int finalize_result = sqlite3_finalize(statement);
        if (result == SQLITE_OK && finalize_result != SQLITE_OK) result = finalize_result;
    }
    entry->internal_operation = 0;
    return result;
}

static const char metadata_schema[] =
    "CREATE TABLE \"__phase0442a5_meta\"("
    "id INTEGER PRIMARY KEY CHECK(id=1),"
    "schema_version INTEGER NOT NULL CHECK(schema_version=1),"
    "database_identity BLOB NOT NULL "
    "CHECK(typeof(database_identity)='blob' AND length(database_identity)=16),"
    "data_revision INTEGER NOT NULL "
    "CHECK(typeof(data_revision)='integer' AND data_revision BETWEEN 1 AND 9007199254740991)"
    ") STRICT";

int phase0442a5_initialize(uint32_t handle, const unsigned char *identity, int identity_length) {
    managed_database *entry = find_managed_database(handle);
    sqlite3_stmt *statement = NULL;
    int result;
    if (entry == NULL || !entry->key_applied || entry->authorizer_installed ||
        identity == NULL || identity_length != 16) {
        return SQLITE_MISUSE;
    }
    entry->internal_operation = 1;
    result = sqlite3_exec(entry->database, metadata_schema, NULL, NULL, NULL);
    if (result == SQLITE_OK) {
        result = sqlite3_prepare_v2(
            entry->database,
            "INSERT INTO \"__phase0442a5_meta\""
            "(id,schema_version,database_identity,data_revision) VALUES(1,1,?,1)",
            -1,
            &statement,
            NULL
        );
    }
    if (result == SQLITE_OK) {
        result = sqlite3_bind_blob(statement, 1, identity, identity_length, SQLITE_TRANSIENT);
    }
    if (result == SQLITE_OK) result = sqlite3_step(statement);
    if (result == SQLITE_DONE) result = SQLITE_OK;
    if (statement != NULL) {
        int finalize_result = sqlite3_finalize(statement);
        if (result == SQLITE_OK && finalize_result != SQLITE_OK) result = finalize_result;
    }
    entry->internal_operation = 0;
    if (result == SQLITE_OK) entry->revision = 1;
    return result;
}

static int read_metadata(managed_database *entry, unsigned char *identity, int64_t *revision) {
    static const char query[] =
        "SELECT id,schema_version,database_identity,data_revision "
        "FROM main.\"__phase0442a5_meta\"";
    sqlite3_stmt *statement = NULL;
    int result;
    int rows = 0;

    if (entry->faulted) return SQLITE_ABORT;
    entry->internal_operation = 1;
    if (take_test_fault(PHASE0442A5_FAULT_METADATA_READ)) {
        entry->internal_operation = 0;
        return SQLITE_IOERR_READ;
    }
    result = sqlite3_prepare_v2(entry->database, query, -1, &statement, NULL);
    if (result == SQLITE_OK) {
        result = sqlite3_step(statement);
        if (result == SQLITE_ROW) {
            sqlite3_int64 value;
            const void *blob;
            if (sqlite3_column_count(statement) != 4 ||
                sqlite3_column_type(statement, 0) != SQLITE_INTEGER ||
                sqlite3_column_int(statement, 0) != 1 ||
                sqlite3_column_type(statement, 1) != SQLITE_INTEGER ||
                sqlite3_column_int(statement, 1) != 1 ||
                sqlite3_column_type(statement, 2) != SQLITE_BLOB ||
                sqlite3_column_bytes(statement, 2) != 16 ||
                sqlite3_column_type(statement, 3) != SQLITE_INTEGER) {
                result = SQLITE_CORRUPT;
            } else {
                blob = sqlite3_column_blob(statement, 2);
                value = sqlite3_column_int64(statement, 3);
                if (blob == NULL || value < 1 || value > PHASE0442A5_MAX_REVISION) {
                    result = SQLITE_CORRUPT;
                } else {
                    memcpy(identity, blob, 16);
                    *revision = (int64_t)value;
                    rows = 1;
                    result = sqlite3_step(statement);
                    if (result == SQLITE_DONE) result = SQLITE_OK;
                    else if (result == SQLITE_ROW) result = SQLITE_CORRUPT;
                }
            }
        } else if (result == SQLITE_DONE) {
            result = SQLITE_CORRUPT;
        }
    }
    if (statement != NULL) {
        int finalize_result = sqlite3_finalize(statement);
        if (result == SQLITE_OK && finalize_result != SQLITE_OK) result = finalize_result;
    }
    entry->internal_operation = 0;
    if (result == SQLITE_OK && rows != 1) result = SQLITE_CORRUPT;
    return result;
}

static int validate_metadata_schema(managed_database *entry) {
    static const char schema_query[] =
        "SELECT type,name,sql FROM main.sqlite_schema "
        "WHERE lower(name)=lower('__phase0442a5_meta')";
    static const char dependent_query[] =
        "SELECT count(*) FROM main.sqlite_schema "
        "WHERE type IN ('trigger','index') "
        "AND lower(tbl_name)=lower('__phase0442a5_meta')";
    sqlite3_stmt *statement = NULL;
    unsigned char identity[16];
    int64_t revision = 0;
    int result;
    int row_count = 0;
    const unsigned char *type;
    const unsigned char *name;
    const unsigned char *sql;

    entry->internal_operation = 1;
    result = sqlite3_prepare_v2(entry->database, schema_query, -1, &statement, NULL);
    if (result == SQLITE_OK) {
        result = sqlite3_step(statement);
        if (result == SQLITE_ROW) {
            type = sqlite3_column_text(statement, 0);
            name = sqlite3_column_text(statement, 1);
            sql = sqlite3_column_text(statement, 2);
            if (sqlite3_column_count(statement) != 3 ||
                type == NULL || strcmp((const char *)type, "table") != 0 ||
                name == NULL || strcmp((const char *)name, PHASE0442A5_METADATA) != 0 ||
                sql == NULL || strcmp((const char *)sql, metadata_schema) != 0) {
                result = SQLITE_CORRUPT;
            } else {
                row_count = 1;
                result = sqlite3_step(statement);
                if (result == SQLITE_DONE) result = SQLITE_OK;
                else if (result == SQLITE_ROW) result = SQLITE_CORRUPT;
            }
        } else if (result == SQLITE_DONE) {
            result = SQLITE_CORRUPT;
        }
    }
    if (statement != NULL) {
        int finalize_result = sqlite3_finalize(statement);
        if (result == SQLITE_OK && finalize_result != SQLITE_OK) result = finalize_result;
        statement = NULL;
    }
    if (result == SQLITE_OK && row_count != 1) result = SQLITE_CORRUPT;

    if (result == SQLITE_OK) {
        result = sqlite3_prepare_v2(entry->database, dependent_query, -1, &statement, NULL);
        if (result == SQLITE_OK) {
            result = sqlite3_step(statement);
            if (result == SQLITE_ROW && sqlite3_column_type(statement, 0) == SQLITE_INTEGER &&
                sqlite3_column_int(statement, 0) == 0) {
                result = SQLITE_OK;
            } else if (result == SQLITE_ROW || result == SQLITE_DONE) {
                result = SQLITE_CORRUPT;
            }
        }
        if (statement != NULL) {
            int finalize_result = sqlite3_finalize(statement);
            if (result == SQLITE_OK && finalize_result != SQLITE_OK) result = finalize_result;
        }
    }
    entry->internal_operation = 0;
    if (result == SQLITE_OK) result = read_metadata(entry, identity, &revision);
    wipe_format(identity, sizeof(identity));
    if (result == SQLITE_OK) entry->revision = revision;
    return result;
}

static int allowed_read_pragma(const char *name, const char *argument) {
    static const char *const no_argument[] = {
        "application_id", "auto_vacuum", "cipher_integrity_check",
        "cipher_version", "compile_options", "data_version",
        "database_list", "encoding", "foreign_keys", "freelist_count",
        "foreign_key_check", "integrity_check", "journal_mode", "page_count",
        "page_size", "schema_version", "table_list", "user_version"
    };
    static const char *const table_argument[] = {
        "foreign_key_check", "foreign_key_list", "index_info",
        "index_list", "index_xinfo", "table_info", "table_list",
        "table_xinfo"
    };
    size_t index;
    if (argument == NULL) {
        for (index = 0; index < sizeof(no_argument) / sizeof(no_argument[0]); index++) {
            if (equals_ascii(name, no_argument[index])) return 1;
        }
    } else {
        for (index = 0; index < sizeof(table_argument) / sizeof(table_argument[0]); index++) {
            if (equals_ascii(name, table_argument[index])) return 1;
        }
        if (equals_ascii(name, "integrity_check") ||
            equals_ascii(name, "cipher_integrity_check")) return 1;
    }
    return 0;
}

static int allowed_function(const char *name) {
    static const char *const functions[] = {
        "abs", "avg", "char", "coalesce", "concat", "concat_ws", "count",
        "date", "datetime", "glob", "hex", "ifnull", "iif", "instr",
        "julianday", "length", "like", "likelihood", "likely", "lower",
        "ltrim", "max", "min", "nullif", "octet_length", "printf", "quote",
        "random", "randomblob", "replace", "round", "rtrim", "sign",
        "soundex", "sqlite_compileoption_get", "sqlite_compileoption_used",
        "sqlite_source_id", "sqlite_version", "strftime", "substr",
        "substring", "sum", "time", "total", "trim", "typeof", "unicode",
        "unlikely", "upper", "zeroblob", "json", "json_array",
        "json_array_length", "json_error_position", "json_extract",
        "json_insert", "json_object", "json_patch", "json_remove",
        "json_replace", "json_set", "json_type", "json_valid", "json_quote",
        "json_each", "json_tree"
    };
    size_t index;
    for (index = 0; index < sizeof(functions) / sizeof(functions[0]); index++) {
        if (equals_ascii(name, functions[index])) return 1;
    }
    return 0;
}

static int metadata_name(const char *name) {
    return equals_ascii(name, PHASE0442A5_METADATA);
}

static int remember_control(
    managed_database *entry,
    enum control_operation operation,
    const char *savepoint_name
) {
    char *copy = NULL;
    if (savepoint_name != NULL) {
        copy = copy_string(savepoint_name);
        if (copy == NULL) {
            entry->pending_control = CONTROL_NONE;
            free(entry->pending_savepoint_name);
            entry->pending_savepoint_name = NULL;
            return SQLITE_NOMEM;
        }
    }
    free(entry->pending_savepoint_name);
    entry->pending_savepoint_name = copy;
    entry->pending_control = operation;
    return SQLITE_OK;
}

static int phase0442a5_authorizer(
    void *context,
    int action,
    const char *argument1,
    const char *argument2,
    const char *database,
    const char *trigger
) {
    managed_database *entry = (managed_database *)context;
    (void)database;
    (void)trigger;
    if (entry == NULL) return SQLITE_DENY;
    if (entry->internal_operation) return SQLITE_OK;

    if ((action == SQLITE_READ || action == SQLITE_INSERT ||
         action == SQLITE_UPDATE || action == SQLITE_DELETE) &&
        metadata_name(argument1)) {
        return SQLITE_DENY;
    }
    if (action == SQLITE_PRAGMA && metadata_name(argument2)) return SQLITE_DENY;
    if ((action == SQLITE_CREATE_INDEX || action == SQLITE_CREATE_TABLE ||
         action == SQLITE_CREATE_TRIGGER || action == SQLITE_CREATE_VIEW ||
         action == SQLITE_DROP_INDEX || action == SQLITE_DROP_TABLE ||
         action == SQLITE_DROP_TRIGGER || action == SQLITE_DROP_VIEW) &&
        (metadata_name(argument1) || metadata_name(argument2))) {
        return SQLITE_DENY;
    }
    if (action == SQLITE_ALTER_TABLE && metadata_name(argument2)) return SQLITE_DENY;

    switch (action) {
        case SQLITE_SELECT:
        case SQLITE_READ:
        case SQLITE_INSERT:
        case SQLITE_UPDATE:
        case SQLITE_DELETE:
        case SQLITE_CREATE_INDEX:
        case SQLITE_CREATE_TABLE:
        case SQLITE_CREATE_TRIGGER:
        case SQLITE_CREATE_VIEW:
        case SQLITE_DROP_INDEX:
        case SQLITE_DROP_TABLE:
        case SQLITE_DROP_TRIGGER:
        case SQLITE_DROP_VIEW:
        case SQLITE_ALTER_TABLE:
        case SQLITE_RECURSIVE:
            return SQLITE_OK;
        case SQLITE_REINDEX:
            return metadata_name(argument1) ? SQLITE_DENY : SQLITE_OK;
        case SQLITE_SAVEPOINT:
            if (equals_ascii(argument2, PHASE0442A5_STATEMENT_SAVEPOINT)) return SQLITE_DENY;
            if (equals_ascii(argument1, "BEGIN")) {
                return remember_control(entry, CONTROL_SAVEPOINT_BEGIN, argument2) == SQLITE_OK
                    ? SQLITE_OK : SQLITE_DENY;
            } else if (equals_ascii(argument1, "RELEASE")) {
                return remember_control(entry, CONTROL_SAVEPOINT_RELEASE, argument2) == SQLITE_OK
                    ? SQLITE_OK : SQLITE_DENY;
            } else if (equals_ascii(argument1, "ROLLBACK")) {
                return remember_control(entry, CONTROL_SAVEPOINT_ROLLBACK, argument2) == SQLITE_OK
                    ? SQLITE_OK : SQLITE_DENY;
            } else {
                return SQLITE_DENY;
            }
        case SQLITE_TRANSACTION:
            if (equals_ascii(argument1, "BEGIN")) {
                entry->pending_control = CONTROL_BEGIN;
            } else if (equals_ascii(argument1, "COMMIT")) {
                entry->pending_control = CONTROL_COMMIT;
            } else if (equals_ascii(argument1, "ROLLBACK")) {
                entry->pending_control = CONTROL_ROLLBACK;
            }
            return SQLITE_OK;
        case SQLITE_PRAGMA:
            return allowed_read_pragma(argument1, argument2) ? SQLITE_OK : SQLITE_DENY;
        case SQLITE_FUNCTION:
            return allowed_function(argument2) ? SQLITE_OK : SQLITE_DENY;
        default:
            return SQLITE_DENY;
    }
}

static void preupdate_change(
    void *context,
    sqlite3 *database,
    int operation,
    const char *database_name,
    const char *table_name,
    sqlite3_int64 old_rowid,
    sqlite3_int64 new_rowid
) {
    managed_database *entry = (managed_database *)context;
    (void)database;
    (void)operation;
    (void)old_rowid;
    (void)new_rowid;
    if (entry != NULL && !entry->internal_operation &&
        equals_ascii(database_name, "main") && !metadata_name(table_name)) {
        entry->data_dirty = 1;
    }
}

int phase0442a5_install_authorizer(uint32_t handle) {
    managed_database *entry = find_managed_database(handle);
    int foreign_keys_enabled = 0;
    int result;
    if (entry == NULL || !entry->key_applied || entry->authorizer_installed) {
        return SQLITE_MISUSE;
    }
    result = sqlite3_db_config(
        entry->database,
        SQLITE_DBCONFIG_ENABLE_FKEY,
        1,
        &foreign_keys_enabled
    );
    if (result != SQLITE_OK || !foreign_keys_enabled) return result == SQLITE_OK ? SQLITE_ERROR : result;
    result = validate_metadata_schema(entry);
    if (result != SQLITE_OK) return result;
    result = sqlite3_set_authorizer(entry->database, phase0442a5_authorizer, entry);
    if (result != SQLITE_OK) return result;
    sqlite3_preupdate_hook(entry->database, preupdate_change, entry);
    entry->authorizer_installed = 1;
    return SQLITE_OK;
}

int phase0442a5_read_metadata(
    uint32_t handle,
    unsigned char *identity,
    int64_t *revision
) {
    managed_database *entry = find_managed_database(handle);
    int result;
    if (entry == NULL || !entry->authorizer_installed || entry->faulted ||
        identity == NULL || revision == NULL) return SQLITE_MISUSE;
    result = read_metadata(entry, identity, revision);
    if (result == SQLITE_OK) entry->revision = *revision;
    return result;
}

static int stage_revision(managed_database *entry) {
    static const char update_sql[] =
        "UPDATE \"__phase0442a5_meta\" SET data_revision=?1 "
        "WHERE id=1 AND data_revision=?2";
    sqlite3_stmt *statement = NULL;
    sqlite3_int64 current;
    int result;
    if (entry->faulted) return SQLITE_ABORT;
    if (entry->revision_staged || (!entry->data_dirty && !entry->schema_dirty)) {
        return SQLITE_OK;
    }
    if (entry->revision < 1 || entry->revision >= PHASE0442A5_MAX_REVISION) {
        return SQLITE_FULL;
    }
    current = entry->revision;
    entry->internal_operation = 1;
    if (take_test_fault(PHASE0442A5_FAULT_REVISION_STAGE)) {
        entry->internal_operation = 0;
        return SQLITE_IOERR_WRITE;
    }
    result = sqlite3_prepare_v2(entry->database, update_sql, -1, &statement, NULL);
    if (result == SQLITE_OK) result = sqlite3_bind_int64(statement, 1, current + 1);
    if (result == SQLITE_OK) result = sqlite3_bind_int64(statement, 2, current);
    if (result == SQLITE_OK) result = sqlite3_step(statement);
    if (result == SQLITE_DONE) {
        result = sqlite3_changes(entry->database) == 1 ? SQLITE_OK : SQLITE_CORRUPT;
    }
    if (statement != NULL) {
        int finalize_result = sqlite3_finalize(statement);
        if (result == SQLITE_OK && finalize_result != SQLITE_OK) result = finalize_result;
    }
    entry->internal_operation = 0;
    if (result == SQLITE_OK) {
        entry->revision_staged = 1;
        entry->staged_revision = current + 1;
    }
    return result;
}

static int statement_savepoint(managed_database *entry, const char *operation) {
    if (strcmp(operation, "SAVEPOINT") == 0) {
        return internal_exec(entry, "SAVEPOINT \"__phase0442a5_statement\"");
    }
    if (strcmp(operation, "ROLLBACK TO") == 0) {
        return internal_exec(entry, "ROLLBACK TO \"__phase0442a5_statement\"");
    }
    if (strcmp(operation, "RELEASE") == 0) {
        return internal_exec(entry, "RELEASE \"__phase0442a5_statement\"");
    }
    return SQLITE_MISUSE;
}

static tracked_savepoint *find_savepoint(managed_database *entry, const char *name) {
    tracked_savepoint *item;
    for (item = entry->savepoints; item != NULL; item = item->next) {
        if (equals_ascii(item->name, name)) return item;
    }
    return NULL;
}

static void push_savepoint(managed_database *entry, tracked_savepoint *item) {
    item->data_dirty = entry->data_dirty;
    item->schema_dirty = entry->schema_dirty;
    item->revision_staged = entry->revision_staged;
    item->staged_revision = entry->staged_revision;
    item->next = entry->savepoints;
    entry->savepoints = item;
}

static void restore_savepoint_state(managed_database *entry, tracked_savepoint *target) {
    entry->data_dirty = target->data_dirty;
    entry->schema_dirty = target->schema_dirty;
    entry->revision_staged = target->revision_staged;
    entry->staged_revision = target->staged_revision;
}

static void remove_savepoints_through(managed_database *entry, tracked_savepoint *target) {
    while (entry->savepoints != NULL) {
        tracked_savepoint *item = entry->savepoints;
        entry->savepoints = item->next;
        if (item == target) {
            free(item->name);
            free(item);
            return;
        }
        free(item->name);
        free(item);
    }
}

static int revision_stage_needed_for_release(managed_database *entry, const char *name) {
    tracked_savepoint *target = find_savepoint(entry, name);
    return target != NULL && target->next == NULL;
}

static int update_control_state(
    managed_database *entry,
    managed_statement *statement,
    int autocommit_before,
    int result
) {
    tracked_savepoint *target;
    if (result != SQLITE_DONE) {
        if (sqlite3_get_autocommit(entry->database)) clear_transaction_state(entry);
        return SQLITE_OK;
    }
    switch (statement->control) {
        case CONTROL_BEGIN:
            entry->data_dirty = 0;
            entry->schema_dirty = 0;
            entry->revision_staged = 0;
            entry->staged_revision = 0;
            free_savepoints(entry->savepoints);
            entry->savepoints = NULL;
            break;
        case CONTROL_COMMIT:
            if (sqlite3_get_autocommit(entry->database)) commit_transaction_state(entry);
            break;
        case CONTROL_SAVEPOINT_RELEASE:
            target = find_savepoint(entry, statement->savepoint_name);
            if (target == NULL) {
                int rollback_result = internal_exec(entry, "ROLLBACK");
                clear_transaction_state(entry);
                return rollback_result == SQLITE_OK ? SQLITE_CORRUPT : rollback_result;
            }
            if (sqlite3_get_autocommit(entry->database)) commit_transaction_state(entry);
            else {
                remove_savepoints_through(entry, target);
            }
            break;
        case CONTROL_ROLLBACK:
            if (sqlite3_get_autocommit(entry->database)) clear_transaction_state(entry);
            break;
        case CONTROL_SAVEPOINT_BEGIN:
            if (autocommit_before) clear_transaction_state(entry);
            if (statement->reserved_savepoint == NULL ||
                statement->savepoint_name == NULL ||
                statement->savepoint_name[0] == '\0') {
                int rollback_result = internal_exec(entry, "ROLLBACK");
                clear_transaction_state(entry);
                return rollback_result == SQLITE_OK ? SQLITE_NOMEM : rollback_result;
            }
            push_savepoint(entry, statement->reserved_savepoint);
            statement->reserved_savepoint = NULL;
            break;
        case CONTROL_SAVEPOINT_ROLLBACK:
            target = find_savepoint(entry, statement->savepoint_name);
            if (target != NULL) {
                restore_savepoint_state(entry, target);
                while (entry->savepoints != target) {
                    tracked_savepoint *item = entry->savepoints;
                    entry->savepoints = item->next;
                    free(item->name);
                    free(item);
                }
            } else {
                int rollback_result = internal_exec(entry, "ROLLBACK");
                clear_transaction_state(entry);
                return rollback_result == SQLITE_OK ? SQLITE_CORRUPT : rollback_result;
            }
            break;
        case CONTROL_NONE:
        default:
            break;
    }
    if (sqlite3_get_autocommit(entry->database)) {
        if (statement->control == CONTROL_COMMIT ||
            statement->control == CONTROL_SAVEPOINT_RELEASE) {
            commit_transaction_state(entry);
        } else {
            clear_transaction_state(entry);
        }
    }
    return SQLITE_OK;
}

int phase0442a5_prepare(
    uint32_t handle,
    const char *sql,
    int byte_count,
    sqlite3_stmt **statement,
    const char **tail
) {
    managed_database *entry = find_managed_database(handle);
    managed_statement *item;
    int result;
    if (entry == NULL || !entry->authorizer_installed || entry->faulted || sql == NULL ||
        statement == NULL || byte_count < -1) return SQLITE_MISUSE;
    *statement = NULL;
    free(entry->pending_savepoint_name);
    entry->pending_savepoint_name = NULL;
    entry->pending_control = CONTROL_NONE;
    result = sqlite3_prepare_v2(entry->database, sql, byte_count, statement, tail);
    if (result != SQLITE_OK || *statement == NULL) return result;
    item = (managed_statement *)calloc(1, sizeof(*item));
    if (item == NULL) {
        sqlite3_finalize(*statement);
        *statement = NULL;
        return SQLITE_NOMEM;
    }
    item->statement = *statement;
    item->control = entry->pending_control;
    item->savepoint_name = entry->pending_savepoint_name;
    entry->pending_savepoint_name = NULL;
    entry->pending_control = CONTROL_NONE;
    if (item->control == CONTROL_SAVEPOINT_BEGIN) {
        item->reserved_savepoint = (tracked_savepoint *)calloc(1, sizeof(*item->reserved_savepoint));
        if (item->reserved_savepoint != NULL) {
            item->reserved_savepoint->name = copy_string(item->savepoint_name);
        }
        if (item->reserved_savepoint == NULL || item->reserved_savepoint->name == NULL) {
            if (item->reserved_savepoint != NULL) free(item->reserved_savepoint);
            free(item->savepoint_name);
            free(item);
            sqlite3_finalize(*statement);
            *statement = NULL;
            return SQLITE_NOMEM;
        }
    }
    item->next = entry->statements;
    entry->statements = item;
    return SQLITE_OK;
}

static void refresh_statement_control(managed_database *entry, managed_statement *item) {
    if (entry->pending_control != CONTROL_NONE) {
        item->control = entry->pending_control;
        free(item->savepoint_name);
        item->savepoint_name = entry->pending_savepoint_name;
        entry->pending_savepoint_name = NULL;
    }
    free(entry->pending_savepoint_name);
    entry->pending_savepoint_name = NULL;
    entry->pending_control = CONTROL_NONE;
}

static int rollback_private_statement(managed_database *entry, managed_statement *item) {
    int result;
    if (!item->private_savepoint) return SQLITE_OK;
    if (take_test_fault(PHASE0442A5_FAULT_STATEMENT_ROLLBACK)) {
        entry->faulted = 1;
        return SQLITE_IOERR;
    }
    result = statement_savepoint(entry, "ROLLBACK TO");
    if (result == SQLITE_OK) result = statement_savepoint(entry, "RELEASE");
    if (result != SQLITE_OK) {
        entry->faulted = 1;
        return result;
    }
    item->private_savepoint = 0;
    entry->data_dirty = item->before_data_dirty;
    entry->schema_dirty = item->before_schema_dirty;
    entry->revision_staged = item->before_revision_staged;
    entry->staged_revision = item->before_staged_revision;
    return SQLITE_OK;
}

int phase0442a5_step(uint32_t handle, sqlite3_stmt *statement) {
    managed_database *entry = find_managed_database(handle);
    managed_statement *item;
    int result;
    int autocommit_before;
    if (entry == NULL || statement == NULL || !entry->authorizer_installed || entry->faulted) {
        return SQLITE_MISUSE;
    }
    item = find_statement(entry, statement);
    if (item == NULL) return SQLITE_MISUSE;
    if (item->started) {
        free(entry->pending_savepoint_name);
        entry->pending_savepoint_name = NULL;
        entry->pending_control = CONTROL_NONE;
    }
    autocommit_before = sqlite3_get_autocommit(entry->database);
    if (!item->started) {
        item->started = 1;
        if (item->control == CONTROL_NONE) {
            item->before_data_dirty = entry->data_dirty;
            item->before_schema_dirty = entry->schema_dirty;
            item->before_revision_staged = entry->revision_staged;
            item->before_staged_revision = entry->staged_revision;
            item->began_in_autocommit = autocommit_before;
            result = statement_savepoint(entry, "SAVEPOINT");
            if (result != SQLITE_OK) return result;
            item->private_savepoint = 1;
            result = internal_read_schema_version(entry, &item->before_schema_version);
            if (result != SQLITE_OK) {
                rollback_private_statement(entry, item);
                return result;
            }
        } else if (item->control == CONTROL_COMMIT ||
                   (item->control == CONTROL_SAVEPOINT_RELEASE &&
                    revision_stage_needed_for_release(entry, item->savepoint_name))) {
            result = stage_revision(entry);
            if (result != SQLITE_OK) return result;
            if (item->control == CONTROL_COMMIT &&
                take_test_fault(PHASE0442A5_FAULT_COMMIT_AFTER_REVISION_STAGE)) {
                return SQLITE_IOERR;
            }
        }
    }
    result = sqlite3_step(statement);
    if (!item->started) return result;
    refresh_statement_control(entry, item);
    if (item->control != CONTROL_NONE) {
        if (result == SQLITE_DONE) {
            int state_result = update_control_state(entry, item, autocommit_before, result);
            if (state_result != SQLITE_OK) return state_result;
        } else if (result != SQLITE_ROW && sqlite3_get_autocommit(entry->database)) {
            clear_transaction_state(entry);
        }
    } else if (result == SQLITE_DONE) {
        int schema_version = item->before_schema_version;
        int finish_result = internal_read_schema_version(entry, &schema_version);
        if (finish_result == SQLITE_OK && schema_version != item->before_schema_version) {
            entry->schema_dirty = 1;
        }
        if (finish_result == SQLITE_OK && item->began_in_autocommit) {
            finish_result = stage_revision(entry);
        }
        if (finish_result == SQLITE_OK) {
            finish_result = statement_savepoint(entry, "RELEASE");
        }
        if (finish_result != SQLITE_OK) {
            int rollback_result = rollback_private_statement(entry, item);
            return rollback_result == SQLITE_OK ? finish_result : rollback_result;
        }
        item->private_savepoint = 0;
        if (item->began_in_autocommit) {
            commit_transaction_state(entry);
        }
    } else if (result != SQLITE_ROW) {
        if (sqlite3_get_autocommit(entry->database)) {
            clear_transaction_state(entry);
            item->private_savepoint = 0;
        } else {
            int rollback_result = rollback_private_statement(entry, item);
            if (rollback_result != SQLITE_OK) return rollback_result;
        }
    }
    return result;
}

int phase0442a5_finalize(uint32_t handle, sqlite3_stmt *statement) {
    managed_database *entry = find_managed_database(handle);
    managed_statement *item;
    int cleanup_result = SQLITE_OK;
    int result;
    if (entry == NULL || statement == NULL) return SQLITE_MISUSE;
    item = find_statement(entry, statement);
    if (item != NULL && item->private_savepoint) {
        if (sqlite3_get_autocommit(entry->database)) {
            clear_transaction_state(entry);
            item->private_savepoint = 0;
        } else {
            cleanup_result = rollback_private_statement(entry, item);
        }
    }
    result = sqlite3_finalize(statement);
    if (item != NULL) free_statement(entry, item);
    return cleanup_result == SQLITE_OK ? result : cleanup_result;
}

int phase0442a5_transaction_state(uint32_t handle) {
    managed_database *entry = find_managed_database(handle);
    return entry == NULL || !entry->authorizer_installed || entry->faulted
        ? -1
        : sqlite3_txn_state(entry->database, NULL);
}

int phase0442a5_open_statement_count(uint32_t handle) {
    managed_database *entry = find_managed_database(handle);
    sqlite3_stmt *statement;
    int count = 0;
    if (entry == NULL || !entry->authorizer_installed || entry->faulted) return -1;
    for (statement = sqlite3_next_stmt(entry->database, NULL);
         statement != NULL;
         statement = sqlite3_next_stmt(entry->database, statement)) {
        if (count == INT_MAX) return -1;
        count++;
    }
    return count;
}

int phase0442a5_snapshot_begin(
    uint32_t handle,
    unsigned char *identity,
    int64_t *revision
) {
    managed_database *entry = find_managed_database(handle);
    int result;
    if (entry == NULL || !entry->authorizer_installed || entry->faulted ||
        identity == NULL || revision == NULL || entry->snapshot_active ||
        sqlite3_get_autocommit(entry->database) != 1 ||
        sqlite3_next_stmt(entry->database, NULL) != NULL ||
        entry->savepoints != NULL) {
        return SQLITE_BUSY;
    }
    result = internal_exec(entry, "BEGIN");
    if (result == SQLITE_OK) {
        entry->snapshot_active = 1;
        result = read_metadata(entry, identity, revision);
    }
    if (result != SQLITE_OK) {
        int rollback_result = internal_exec(entry, "ROLLBACK");
        if (rollback_result == SQLITE_OK) entry->snapshot_active = 0;
        else result = rollback_result;
        wipe_format(identity, 16);
        return result;
    }
    return SQLITE_OK;
}

int phase0442a5_snapshot_end(uint32_t handle) {
    managed_database *entry = find_managed_database(handle);
    int result;
    if (entry == NULL || !entry->snapshot_active) return SQLITE_MISUSE;
    result = internal_exec(entry, "ROLLBACK");
    if (result == SQLITE_OK) entry->snapshot_active = 0;
    return result;
}

int phase0442a5_close(uint32_t handle) {
    managed_database *entry = managed_databases;
    managed_database *previous = NULL;
    int result;
    while (entry != NULL && entry->handle != handle) {
        previous = entry;
        entry = entry->next;
    }
    if (entry == NULL) return SQLITE_MISUSE;
    if (entry->snapshot_active) return SQLITE_BUSY;
    result = sqlite3_close(entry->database);
    if (result != SQLITE_OK) return result;
    if (previous == NULL) managed_databases = entry->next;
    else previous->next = entry->next;
    free_savepoints(entry->savepoints);
    while (entry->statements != NULL) {
        managed_statement *item = entry->statements;
        entry->statements = item->next;
        free(item->savepoint_name);
        if (item->reserved_savepoint != NULL) {
            free(item->reserved_savepoint->name);
            free(item->reserved_savepoint);
        }
        free(item);
    }
    free(entry->pending_savepoint_name);
    free(entry);
    return SQLITE_OK;
}
