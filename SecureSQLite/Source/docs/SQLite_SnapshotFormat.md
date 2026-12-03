# Binary snapshot format

## Version 1

All multibyte integers are unsigned big-endian. The header has a fixed length
of 56 bytes. The encrypted database bytes follow immediately; a 32-byte
authentication tag follows the database.

| Offset | Length | Field | Encoding and rule |
|---:|---:|---|---|
| 0 | 8 | Magic | ASCII `SBSNAUTH` |
| 8 | 2 | Format version | `uint16`, value `1` |
| 10 | 2 | Authentication algorithm | `uint16`, value `1` = HKDF-SHA-256 + HMAC-SHA-256 |
| 12 | 4 | Flags/profile | `uint32`: `0` = Phase .4 profile; `1` = opt-in Phase .5 profile; all other values are reserved and rejected |
| 16 | 16 | Database identity | Opaque random identity, authenticated but not tied to an SQLite row |
| 32 | 8 | Snapshot generation | `uint64`, accepted range `1..Number.MAX_SAFE_INTEGER` |
| 40 | 8 | Data revision | `uint64`, accepted range `1..Number.MAX_SAFE_INTEGER` |
| 48 | 8 | Encrypted database length | `uint64`, exact byte count, 16 bytes minimum and 72 MiB maximum |
| 56 | variable | Encrypted database | Complete SQLCipher file, unchanged |
| `56 + length` | 32 | Authentication tag | HMAC-SHA-256 over bytes `[0, 56 + length)` |

The full encoded length must equal `56 + encryptedDatabaseLength + 32`.
Truncation, trailing bytes, unsupported versions/algorithms, unsupported flag
values, invalid counters, and out-of-range database lengths are rejected.
Profile `0` is the Phase .4 format. The Phase .5 parser accepts profile `1` only
when its caller explicitly opts in with `allowPhase5: true`; the Phase .5
restore path requires that profile and does not silently migrate or fall back
to Phase .4. There is no legacy-format fallback.

## Size bounds

- Minimum encrypted database: 16 bytes.
- Maximum encrypted database: 75,497,472 bytes (72 MiB).
- Maximum snapshot: 75,497,560 bytes (72 MiB + 88 bytes).
- Minimum snapshot: 104 bytes (56-byte header + 16-byte database + 32-byte tag).

The upper bound accommodates the measured 64-MiB synthetic payload, whose
encrypted database was 68,521,984 bytes and whose complete snapshot was
68,522,072 bytes. This is an evaluation cap, not a production memory budget;
the browser heap observations are not peak-memory measurements.

## Ownership and cleanup

Parsing creates an owned copy before exposing views of the header, database,
and tag. SharedArrayBuffer-backed inputs and invalid/detached views are
rejected. Callers must destroy the verified result when they finish; the
authenticator wipes its owned snapshot copy on destroy and on verification
failure.

## Profile and rollback semantics

The Phase .5 profile authenticates the database identity, snapshot generation,
data revision, encrypted database bytes, and the complete header. A snapshot
does not increment the data revision; it advances the snapshot generation.
Authentication detects modification but does not detect replay of an older,
previously authentic snapshot. Preventing that replay requires a trusted
monotonic freshness anchor stored outside the replaceable snapshot. The current
evaluation intentionally has no such anchor, so a valid historical snapshot
can restore its older data and revision.

