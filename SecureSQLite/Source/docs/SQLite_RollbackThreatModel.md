# SQLite Rollback Threat Model - Phase .6b

## Assets and attacker model

The protected assets are the encrypted SQLCipher database, its internal
database identity and data revision, the DEK managed by KeyManager, the
authenticated snapshot, and session-local restore comparison state.

The in-scope attacker can supply, replace, replay, truncate, or modify snapshot
bytes but does not possess the DEK or arbitrary control over the active
same-origin JavaScript/WASM runtime. Compromised application JavaScript or a
modified WASM module is outside the managed C authorizer's security boundary.

## Mitigated rollback paths

- While a session remains active, NormalRestore rejects a snapshot with a
  lower internally confirmed committed revision.
- A higher snapshot-generation number cannot override a lower revision.
- A known generation older than the session's confirmed generation is
  rejected.
- An unlinked higher revision and same-revision candidate with a different
  encrypted database image are rejected as unverifiable history.
- Failed authentication, identity/revision mismatch, integrity failure, or
  lifecycle staleness cannot transfer key ownership.

The encrypted database fingerprint is used only to recognize an exact
previously confirmed image. Unequal ciphertext is not evidence that logical
database contents differ; the policy responds by refusing to guess.

## Not mitigated: full local rollback

No external monotonic counter, server, remote account, or central collection
is used. The approved fully local Offline-First design intentionally accepts
that a complete rollback of all local data and comparison information cannot
be reliably detected.

None of the following alone provides complete Anti-Rollback protection:

- HMAC or SQLCipher page authentication.
- Data revision or snapshot generation.
- Local authenticated head.
- Snapshot chaining.
- Local timestamps.

The current MEMFS comparison state does not survive page reload. A reload
starts without the prior session, files, keys, or trusted comparison record.
That is not a successful freshness check and must not be represented as one.

## Risk disposition

Known stale-session rollback paths are technically rejected. The broader
full-local-reset risk remains documented as MEDIUM and accepted only for the
isolated evaluation. This is not a claim that complete Anti-Rollback passed,
not production risk acceptance, and not a production release recommendation.
