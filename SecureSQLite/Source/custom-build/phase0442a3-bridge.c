#include "sqlite3.h"

#include <limits.h>
#include <stdint.h>
#include <stdlib.h>

int phase0442_install_authorizer(sqlite3 *database);
int phase0442_transaction_state(sqlite3 *database);
int phase0442_open_statement_count(sqlite3 *database);

typedef struct managed_database managed_database;
struct managed_database {
    uint32_t handle;
    sqlite3 *database;
    int key_applied;
    int authorizer_installed;
    managed_database *next;
};

static managed_database *managed_databases;
static uint32_t next_managed_handle = 1;

static managed_database *find_managed_database(uint32_t handle) {
    managed_database *entry;
    for (entry = managed_databases; entry != NULL; entry = entry->next) {
        if (entry->handle == handle) {
            return entry;
        }
    }
    return NULL;
}

static int register_database(
    managed_database *entry,
    sqlite3 *database,
    sqlite3 **out_database,
    uint32_t *out_handle
) {
    if (database == NULL || out_database == NULL || out_handle == NULL ||
        entry == NULL || next_managed_handle == 0 || next_managed_handle > INT_MAX) {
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

    if (out_database == NULL || out_handle == NULL || filename == NULL ||
        (flags != SQLITE_OPEN_READWRITE &&
         flags != (SQLITE_OPEN_READWRITE | SQLITE_OPEN_CREATE | SQLITE_OPEN_EXCLUSIVE))) {
        return SQLITE_MISUSE;
    }
    *out_database = NULL;
    *out_handle = 0;
    if (next_managed_handle == 0 || next_managed_handle > INT_MAX) {
        return SQLITE_MISUSE;
    }

    if ((flags & SQLITE_OPEN_EXCLUSIVE) != 0) {
        sqlite3_vfs *vfs;
        int exists = 0;

        result = sqlite3_initialize();
        if (result != SQLITE_OK) {
            return result;
        }
        vfs = sqlite3_vfs_find(NULL);
        if (vfs == NULL || vfs->xAccess == NULL) {
            return SQLITE_CANTOPEN;
        }
        result = vfs->xAccess(vfs, filename, SQLITE_ACCESS_EXISTS, &exists);
        if (result != SQLITE_OK) {
            return result;
        }
        if (exists) {
            return SQLITE_CANTOPEN;
        }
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

int phase0442a3_open_new(
    const char *filename,
    sqlite3 **out_database,
    uint32_t *out_handle
) {
    return open_managed_database(
        filename,
        SQLITE_OPEN_READWRITE | SQLITE_OPEN_CREATE | SQLITE_OPEN_EXCLUSIVE,
        out_database,
        out_handle
    );
}

int phase0442a3_open_existing(
    const char *filename,
    sqlite3 **out_database,
    uint32_t *out_handle
) {
    return open_managed_database(filename, SQLITE_OPEN_READWRITE, out_database, out_handle);
}

static void wipe_format(unsigned char *buffer, size_t length) {
    volatile unsigned char *target = (volatile unsigned char *)buffer;
    size_t index;
    for (index = 0; index < length; index++) {
        target[index] = 0;
    }
}

int phase0442a3_apply_raw_key(
    uint32_t handle,
    const unsigned char *key,
    int key_length
) {
    static const unsigned char hex[] = "0123456789abcdef";
    managed_database *entry = find_managed_database(handle);
    unsigned char format[68];
    int result = SQLITE_MISUSE;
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

int phase0442a3_install_authorizer(uint32_t handle) {
    managed_database *entry = find_managed_database(handle);
    int result;
    if (entry == NULL || !entry->key_applied || entry->authorizer_installed) {
        return SQLITE_MISUSE;
    }
    result = phase0442_install_authorizer(entry->database);
    if (result == SQLITE_OK) entry->authorizer_installed = 1;
    return result;
}

int phase0442a3_transaction_state(uint32_t handle) {
    managed_database *entry = find_managed_database(handle);
    return entry == NULL || !entry->authorizer_installed
        ? -1
        : phase0442_transaction_state(entry->database);
}

int phase0442a3_open_statement_count(uint32_t handle) {
    managed_database *entry = find_managed_database(handle);
    return entry == NULL || !entry->authorizer_installed
        ? -1
        : phase0442_open_statement_count(entry->database);
}

int phase0442a3_close(uint32_t handle) {
    managed_database *entry = managed_databases;
    managed_database *previous = NULL;
    int result;

    while (entry != NULL && entry->handle != handle) {
        previous = entry;
        entry = entry->next;
    }
    if (entry == NULL) {
        return SQLITE_MISUSE;
    }

    result = sqlite3_close(entry->database);
    if (result != SQLITE_OK) {
        return result;
    }
    if (previous == NULL) {
        managed_databases = entry->next;
    } else {
        previous->next = entry->next;
    }
    free(entry);
    return SQLITE_OK;
}
