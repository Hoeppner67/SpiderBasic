import { Phase0442Database } from '../phase0442-snapshot.mjs';

const SQLITE_OK = 0;
const SQLITE_ROW = 100;
const SQLITE_DONE = 101;
const SQLITE_INTEGER = 1;
const SQLITE_FLOAT = 2;
const SQLITE_TEXT = 3;
const SQLITE_BLOB = 4;
const SQLITE_NULL = 5;
const SQLITE_TRANSIENT = -1;

export class Phase0442a5Database extends Phase0442Database {
  constructor(module, dbPtr, handle) {
    super(module, dbPtr);
    this.handle = handle;
  }

  run(sql, parameters, wantsRows) {
    if (this.closed) throw new Error('Database is closed.');
    if (typeof sql !== 'string' || !Array.isArray(parameters)) {
      throw new TypeError('SQL and parameter values have invalid types.');
    }

    const module = this.module;
    let sqlPointer = 0;
    let statementPointer = 0;
    let tailPointer = 0;
    let statement = 0;
    let failure;
    let rows = [];

    try {
      sqlPointer = module.allocateUTF8(sql);
      statementPointer = module._malloc(4);
      tailPointer = module._malloc(4);
      if (!sqlPointer || !statementPointer || !tailPointer) {
        throw new Error('Unable to allocate SQL statement memory.');
      }
      const prepareResult = module._phase0442a5_prepare(
        this.handle, sqlPointer, -1, statementPointer, tailPointer
      );
      if (prepareResult !== SQLITE_OK) {
        throw new Error(`SQL prepare failed: ${this.getErrorMessage()}`);
      }
      statement = module.getValue(statementPointer, 'i32');
      if (!statement) throw new Error('SQL statement is empty.');
      const tail = module.getValue(tailPointer, 'i32');
      if (tail && module.UTF8ToString(tail).trim()) {
        throw new Error('Only one SQL statement is allowed per call.');
      }

      const parameterCount = module._sqlite3_bind_parameter_count(statement);
      if (parameters.length !== parameterCount) {
        throw new Error(`Expected ${parameterCount} SQL parameters, received ${parameters.length}.`);
      }
      for (let index = 0; index < parameters.length; index++) {
        const value = parameters[index];
        const parameter = index + 1;
        let result;
        if (value === null) {
          result = module._sqlite3_bind_null(statement, parameter);
        } else if (typeof value === 'string') {
          const valuePointer = module.allocateUTF8(value);
          if (!valuePointer) throw new Error('Unable to allocate SQL text parameter.');
          try {
            result = module._sqlite3_bind_text(
              statement, parameter, valuePointer, module.lengthBytesUTF8(value), SQLITE_TRANSIENT
            );
          } finally {
            module._free(valuePointer);
          }
        } else if (value instanceof Uint8Array) {
          const valuePointer = module._malloc(Math.max(value.byteLength, 1));
          if (!valuePointer) throw new Error('Unable to allocate SQL BLOB parameter.');
          try {
            if (value.byteLength > 0) module.HEAPU8.set(value, valuePointer);
            result = module._sqlite3_bind_blob(
              statement, parameter, valuePointer, value.byteLength, SQLITE_TRANSIENT
            );
          } finally {
            module._free(valuePointer);
          }
        } else if (typeof value === 'number' && Number.isFinite(value)) {
          result = Number.isSafeInteger(value)
            ? module._sqlite3_bind_int64(statement, parameter, BigInt(value))
            : module._sqlite3_bind_double(statement, parameter, value);
        } else {
          throw new TypeError(`Unsupported SQL parameter type: ${typeof value}.`);
        }
        if (result !== SQLITE_OK) {
          throw new Error(`SQL parameter binding failed: ${this.getErrorMessage()}`);
        }
      }

      const columnCount = module._sqlite3_column_count(statement);
      if (!wantsRows && columnCount !== 0) {
        throw new Error('SQL execution unexpectedly returned rows.');
      }
      const names = Array.from({ length: columnCount }, (_, index) => {
        const pointer = module._sqlite3_column_name(statement, index);
        return pointer ? module.UTF8ToString(pointer) : '';
      });
      rows = [];
      while (true) {
        const stepResult = module._phase0442a5_step(this.handle, statement);
        if (stepResult === SQLITE_DONE) break;
        if (stepResult !== SQLITE_ROW) {
          throw new Error(`SQL execution failed with ${stepResult}: ${this.getErrorMessage()}`);
        }
        rows.push(Object.fromEntries(names.map((name, index) => {
          const storageClass = module._sqlite3_column_type(statement, index);
          if (storageClass === SQLITE_NULL) return [name, null];
          if (storageClass === SQLITE_BLOB) {
            const pointer = module._sqlite3_column_blob(statement, index);
            const length = module._sqlite3_column_bytes(statement, index);
            return [name, module.HEAPU8.slice(pointer, pointer + length)];
          }
          if (storageClass === SQLITE_INTEGER ||
              storageClass === SQLITE_FLOAT ||
              storageClass === SQLITE_TEXT) {
            const pointer = module._sqlite3_column_text(statement, index);
            return [name, pointer ? module.UTF8ToString(pointer) : ''];
          }
          throw new Error(`Unsupported SQLite storage class: ${storageClass}.`);
        })));
      }
    } catch (error) {
      failure = error;
    } finally {
      try {
        if (statement) {
          const finalizeResult = module._phase0442a5_finalize(this.handle, statement);
          if (finalizeResult !== SQLITE_OK) {
            const finalizeError = new Error(
              `SQL finalize failed with ${finalizeResult}: ${this.getErrorMessage()}`
            );
            failure = failure
              ? new AggregateError(
                [failure, finalizeError],
                'SQL execution and statement finalization both failed.'
              )
              : finalizeError;
          }
        }
      } catch (error) {
        failure = failure
          ? new AggregateError(
            [failure, error],
            'SQL execution and statement finalization both failed.'
          )
          : error;
      } finally {
        if (tailPointer) module._free(tailPointer);
        if (statementPointer) module._free(statementPointer);
        if (sqlPointer) module._free(sqlPointer);
      }
    }

    if (failure) throw failure;
    return wantsRows ? rows : undefined;
  }
}
