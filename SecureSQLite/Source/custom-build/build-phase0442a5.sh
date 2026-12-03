#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
: "${SQLCIPHER_BUILD_DIR:?Set SQLCIPHER_BUILD_DIR to a pinned generated SQLCipher build tree}"
: "${OPENSSL_ROOT:?Set OPENSSL_ROOT to the pinned OpenSSL WASM build directory}"
: "${OUTPUT_DIR:?Set OUTPUT_DIR to an isolated phase .5 output directory}"
: "${EXPECTED_EMCC_VERSION:?Set EXPECTED_EMCC_VERSION to the pinned Emscripten version}"

EMCC_VERSION="$(emcc --version | head -n1 | grep -oE '[0-9]+\.[0-9]+\.[0-9]+' | head -n1)"
if [[ "$EMCC_VERSION" != "$EXPECTED_EMCC_VERSION" ]]; then
    echo "Expected Emscripten $EXPECTED_EMCC_VERSION, found $EMCC_VERSION" >&2
    exit 1
fi

for input in \
    "$SQLCIPHER_BUILD_DIR/sqlite3.c" \
    "$SQLCIPHER_BUILD_DIR/sqlite3.h" \
    "$SQLCIPHER_BUILD_DIR/sqlite_cfg.h" \
    "$OPENSSL_ROOT/include/openssl/opensslv.h" \
    "$OPENSSL_ROOT/lib/libcrypto.a"; do
    test -f "$input" || { echo "Required build input not found: $input" >&2; exit 1; }
done

mkdir -p "$OUTPUT_DIR"

SQLITE_CFLAGS=(
    "-DNDEBUG"
    "-fPIC"
    "-O2"
    "-g"
    "-flto"
    "-DSQLITE_HAS_CODEC"
    "-DSQLCIPHER_CRYPTO_OPENSSL"
    "-DSQLITE_TEMP_STORE=2"
    "-DSQLITE_ENABLE_PREUPDATE_HOOK"
    "-DSQLITE_EXTRA_INIT=sqlcipher_extra_init"
    "-DSQLITE_EXTRA_SHUTDOWN=sqlcipher_extra_shutdown"
    "-DSQLITE_ENABLE_MATH_FUNCTIONS"
    "-DSQLITE_ENABLE_PERCENTILE"
    "-DSQLITE_THREADSAFE=1"
    "-D_HAVE_SQLITE_CONFIG_H"
    "-DBUILD_sqlite"
    "-I$SQLCIPHER_BUILD_DIR"
    "-I$SQLCIPHER_BUILD_DIR/src"
    "-I$SQLCIPHER_BUILD_DIR/ext/rtree"
    "-I$SQLCIPHER_BUILD_DIR/ext/icu"
    "-I$SQLCIPHER_BUILD_DIR/ext/fts3"
    "-I$SQLCIPHER_BUILD_DIR/ext/session"
    "-I$SQLCIPHER_BUILD_DIR/ext/misc"
    "-I$OPENSSL_ROOT/include"
)

EXPORTED_FUNCTIONS="_malloc,_free,_sqlite3_errmsg,_sqlite3_column_count,_sqlite3_column_name,_sqlite3_column_type,_sqlite3_column_blob,_sqlite3_column_bytes,_sqlite3_column_text,_sqlite3_bind_blob,_sqlite3_bind_text,_sqlite3_bind_int64,_sqlite3_bind_double,_sqlite3_bind_null,_sqlite3_bind_parameter_count,_sqlite3_get_autocommit,_sqlite3_backup_init,_sqlite3_backup_step,_sqlite3_backup_finish,_phase0442a5_open_new,_phase0442a5_open_existing,_phase0442a5_apply_raw_key,_phase0442a5_initialize,_phase0442a5_install_authorizer,_phase0442a5_read_metadata,_phase0442a5_prepare,_phase0442a5_step,_phase0442a5_finalize,_phase0442a5_transaction_state,_phase0442a5_open_statement_count,_phase0442a5_snapshot_begin,_phase0442a5_snapshot_end,_phase0442a5_close,_phase0443_4_mark_historical_source,_phase0443_4_prepare_historical_target,_phase0443_4_copy_database"
if [[ "${PHASE0442A5_TEST_FAULT_INJECTION:-0}" == "1" ]]; then
    SQLITE_CFLAGS+=("-DPHASE0442A5_TEST_FAULT_INJECTION")
    EXPORTED_FUNCTIONS+=",_phase0442a5_test_inject_fault,_phase0443_5_test_inject_fault"
elif [[ "${PHASE0442A5_TEST_FAULT_INJECTION:-0}" != "0" ]]; then
    echo "PHASE0442A5_TEST_FAULT_INJECTION must be 0 or 1." >&2
    exit 1
fi

EMCC_FLAGS=(
    "-sENVIRONMENT=web"
    "-sEXPORT_NAME=initSqlcipher"
    "-sSINGLE_FILE=1"
    "-sMODULARIZE=1"
    "-sINITIAL_MEMORY=16777216"
    "-sMAXIMUM_MEMORY=2147483648"
    "-sALLOW_MEMORY_GROWTH=1"
    "-sSTACK_SIZE=524288"
    "-sEXPORTED_RUNTIME_METHODS=FS,getValue,UTF8ToString,allocateUTF8,lengthBytesUTF8,HEAPU8"
    "-sEXPORTED_FUNCTIONS=$EXPORTED_FUNCTIONS"
    "-O3"
    "-flto"
    "--closure"
    "0"
)

emcc "${SQLITE_CFLAGS[@]}" \
    -c "$SQLCIPHER_BUILD_DIR/sqlite3.c" \
    -o "$OUTPUT_DIR/sqlite3.o"

emcc "${SQLITE_CFLAGS[@]}" \
    -c "$SCRIPT_DIR/phase0442a5-bridge.c" \
    -o "$OUTPUT_DIR/phase0442a5-bridge.o"

if ! emnm "$OUTPUT_DIR/sqlite3.o" | grep 'T sqlite3_preupdate_hook' >/dev/null; then
    echo "The generated SQLCipher object does not contain sqlite3_preupdate_hook." >&2
    exit 1
fi

emcc "${EMCC_FLAGS[@]}" \
    "$OUTPUT_DIR/sqlite3.o" \
    "$OUTPUT_DIR/phase0442a5-bridge.o" \
    "$OPENSSL_ROOT/lib/libcrypto.a" \
    -o "$OUTPUT_DIR/sqlcipher.mjs"
