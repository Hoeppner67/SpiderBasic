#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
: "${SQLCIPHER_BUILD_DIR:?Set SQLCIPHER_BUILD_DIR to the pinned SQLCipher build directory}"
: "${OPENSSL_ROOT:?Set OPENSSL_ROOT to the pinned OpenSSL WASM build directory}"
: "${OUTPUT_DIR:?Set OUTPUT_DIR to an isolated WSL output directory}"
: "${EXPECTED_EMCC_VERSION:?Set EXPECTED_EMCC_VERSION to the pinned Emscripten version}"

EMCC_VERSION="$(emcc --version | head -n1 | grep -oE '[0-9]+\.[0-9]+\.[0-9]+' | head -n1)"
if [[ "$EMCC_VERSION" != "$EXPECTED_EMCC_VERSION" ]]; then
    echo "Expected Emscripten $EXPECTED_EMCC_VERSION, found $EMCC_VERSION" >&2
    exit 1
fi

for input in \
    "$SQLCIPHER_BUILD_DIR/sqlite3.o" \
    "$SQLCIPHER_BUILD_DIR/sqlite3.h" \
    "$OPENSSL_ROOT/lib/libcrypto.a"; do
    test -f "$input" || { echo "Required build input not found: $input" >&2; exit 1; }
done

mkdir -p "$OUTPUT_DIR"

SQLITE_CFLAGS=(
    "-DSQLITE_HAS_CODEC"
    "-DSQLCIPHER_CRYPTO_OPENSSL"
    "-DSQLITE_TEMP_STORE=2"
    "-I$OPENSSL_ROOT/include"
    "-I$SQLCIPHER_BUILD_DIR"
    "-O3"
    "-flto"
)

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
    "-sEXPORTED_FUNCTIONS=_malloc,_free,_sqlite3_open,_sqlite3_open_v2,_sqlite3_exec,_sqlite3_prepare_v2,_sqlite3_step,_sqlite3_finalize,_sqlite3_close,_sqlite3_errmsg,_sqlite3_column_count,_sqlite3_column_name,_sqlite3_column_type,_sqlite3_column_blob,_sqlite3_column_bytes,_sqlite3_column_text,_sqlite3_column_int,_sqlite3_column_int64,_sqlite3_column_double,_sqlite3_bind_blob,_sqlite3_bind_text,_sqlite3_bind_int,_sqlite3_bind_int64,_sqlite3_bind_double,_sqlite3_bind_null,_sqlite3_bind_parameter_count,_sqlite3_changes,_sqlite3_total_changes,_sqlite3_last_insert_rowid,_sqlite3_get_autocommit,_phase0442_set_key,_phase0442_install_authorizer,_phase0442_transaction_state,_phase0442_open_statement_count,_phase0442_close,_phase0442a3_open_new,_phase0442a3_open_existing,_phase0442a3_apply_raw_key,_phase0442a3_install_authorizer,_phase0442a3_transaction_state,_phase0442a3_open_statement_count,_phase0442a3_close"
    "-O3"
    "-flto"
    "--closure"
    "0"
)

emcc "${SQLITE_CFLAGS[@]}" \
    -c "$SCRIPT_DIR/phase0442-bridge.c" \
    -o "$OUTPUT_DIR/phase0442-bridge.o"

emcc "${SQLITE_CFLAGS[@]}" \
    -c "$SCRIPT_DIR/phase0442a3-bridge.c" \
    -o "$OUTPUT_DIR/phase0442a3-bridge.o"

emcc "${SQLITE_CFLAGS[@]}" "${EMCC_FLAGS[@]}" \
    "$SQLCIPHER_BUILD_DIR/sqlite3.o" \
    "$OUTPUT_DIR/phase0442-bridge.o" \
    "$OUTPUT_DIR/phase0442a3-bridge.o" \
    "$OPENSSL_ROOT/lib/libcrypto.a" \
    -o "$OUTPUT_DIR/sqlcipher.mjs"
