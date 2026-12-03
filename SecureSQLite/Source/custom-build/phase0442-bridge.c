#include "sqlite3.h"

#include <ctype.h>
#include <stddef.h>

static int equals_ascii(const char *left, const char *right) {
    if (left == NULL || right == NULL) {
        return left == right;
    }

    while (*left != '\0' && *right != '\0') {
        if (tolower((unsigned char)*left) != tolower((unsigned char)*right)) {
            return 0;
        }
        left++;
        right++;
    }
    return *left == *right;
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
            if (equals_ascii(name, no_argument[index])) {
                return 1;
            }
        }
    }

    if (argument != NULL) {
        for (index = 0; index < sizeof(table_argument) / sizeof(table_argument[0]); index++) {
            if (equals_ascii(name, table_argument[index])) {
                return 1;
            }
        }
        if (equals_ascii(name, "integrity_check") ||
            equals_ascii(name, "cipher_integrity_check")) {
            return 1;
        }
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
        "unlikely", "upper", "zeroblob",
        "json", "json_array", "json_array_length", "json_error_position",
        "json_extract", "json_insert", "json_object", "json_patch",
        "json_remove", "json_replace", "json_set", "json_type", "json_valid",
        "json_quote", "json_each", "json_tree"
    };
    size_t index;

    for (index = 0; index < sizeof(functions) / sizeof(functions[0]); index++) {
        if (equals_ascii(name, functions[index])) {
            return 1;
        }
    }
    return 0;
}

static int phase0442_authorizer(
    void *context,
    int action,
    const char *argument1,
    const char *argument2,
    const char *database,
    const char *trigger
) {
    (void)context;
    (void)database;
    (void)trigger;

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
        case SQLITE_TRANSACTION:
        case SQLITE_SAVEPOINT:
        case SQLITE_RECURSIVE:
            return SQLITE_OK;
        case SQLITE_PRAGMA:
            return allowed_read_pragma(argument1, argument2) ? SQLITE_OK : SQLITE_DENY;
        case SQLITE_FUNCTION:
            return allowed_function(argument2) ? SQLITE_OK : SQLITE_DENY;
        default:
            return SQLITE_DENY;
    }
}

int phase0442_set_key(sqlite3 *database, const unsigned char *key, int key_length) {
    if (database == NULL || key == NULL || key_length < 12 || key_length > 1024) {
        return SQLITE_MISUSE;
    }
    return sqlite3_key(database, key, key_length);
}

int phase0442_install_authorizer(sqlite3 *database) {
    if (database == NULL) {
        return SQLITE_MISUSE;
    }
    return sqlite3_set_authorizer(database, phase0442_authorizer, NULL);
}

int phase0442_transaction_state(sqlite3 *database) {
    return database == NULL ? -1 : sqlite3_txn_state(database, NULL);
}

int phase0442_open_statement_count(sqlite3 *database) {
    sqlite3_stmt *statement;
    int count = 0;

    if (database == NULL) {
        return -1;
    }
    for (statement = sqlite3_next_stmt(database, NULL);
         statement != NULL;
         statement = sqlite3_next_stmt(database, statement)) {
        if (count == 2147483647) {
            return -1;
        }
        count++;
    }
    return count;
}

int phase0442_close(sqlite3 *database) {
    return database == NULL ? SQLITE_MISUSE : sqlite3_close(database);
}
