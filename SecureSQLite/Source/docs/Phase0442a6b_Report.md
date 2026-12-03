# Phase 0.4.4.2a.6b - Final Validation and NormalRestore Report

## Status

The existing pinned Emscripten 7.0.1 environment was successfully reactivated.
Two independent clean builds produced bit-identical final JavaScript and
embedded WASM. The Node, fault-injection, and real-browser checks passed, and
a compiled SpiderBasic application initiated the Phase .5 adapter scenario.

**The user approved the isolated NormalRestore policy, and the implementation
and available post-change regression runs passed.** The approval accepts the
full-local-reset NoAntiRollback limitation for this evaluation only; it is not
production risk acceptance. TechnicalRecovery and HistoricalRestore remain
unimplemented, and Phase 0.4.4.3 must not start.

## 1. Build environment and reproducibility

WSL initially started as `root`, where `emcc` was not on `PATH`. The installed
SDK was present at
`/home/sqlcipher-build/sqlcipher-tools/emsdk`. Running as the unprivileged
`sqlcipher-build` user and sourcing `emsdk_env.sh` exposed the pinned compiler:

```sh
source /home/sqlcipher-build/sqlcipher-tools/emsdk/emsdk_env.sh
emcc --version
# 7.0.1 (ac0578743420bcbe9a4f77d0b6599c25f8d43702)
```

The Nix profile's Emscripten 4.0.12 was not used. No compiler was installed
or substituted. SQLCipher 4.20.0 / SQLite 3.54.1, OpenSSL 3.5.9, bridge
sources, and build options remained pinned. The exact input hashes and outputs
are in [`phase0442a6b-build-result.json`](../tests/phase0442a6b-build-result.json).

Build I and J used separate fresh output directories and `EM_CACHE` paths.
Both produced:

- JavaScript SHA-256:
  `debff2e5f46fe5ba94273a04d27f8e9de6681a751eaf108acc772af65d3043b3`
- Embedded WASM: **3,214,248 bytes**,
  SHA-256 `2c3bd8d4b532a335a71005dbff9d3ac35da906d8a4033ec337bda4332b6f8655`

The raw `sqlite3.o` and bridge object SHA-256 values differ. Textual LLVM IR
for both object pairs becomes identical after normalizing the per-build
output/cache paths. The observed raw differences are in the IR ModuleID and
debug-info file references to the separate output/cache directories. The
final linked artifacts are bit-identical; functional and final-artifact
reproducibility are established for this pinned WSL environment, not across
different hosts or independently provisioned toolchains.

A preliminary root-run setup left two empty root-owned directories and did
not produce an artifact. They were inspected and removed. The successful I/J
builds then ran as `sqlcipher-build` with newly created, separate paths.

The normal candidate exports the expected Phase .5 C/WASM symbols and omits
the test-only fault-injection function. Runtime `PRAGMA compile_options`
includes `ENABLE_PREUPDATE_HOOK`, `HAS_CODEC`, `TEMP_STORE=2`, SQLCipher
extra-init/shutdown hooks, math/percentile functions, and `THREADSAFE=1`.
The generated objects also pass the build script's `sqlite3_preupdate_hook`
symbol check.

The two existing compiler warnings remain: an unsequenced volatile access in
the pinned `sqlite3.c`, and Emscripten's deprecation warning for the existing
`$allocateUTF8` JS-library symbol. Neither caused a failed build or test.

## 2. Restore policy implementation

The Phase .5 adapter now keeps private in-memory comparison information per
session: internally confirmed committed revision, snapshot generation,
database identity, lifecycle/operation state, and a SHA-256 fingerprint of
the encrypted database bytes from the last successfully returned snapshot.
That fingerprint is only used to recognize an exact known byte image.
Different encrypted bytes are treated as unverifiable for a same-revision
candidate; they are not treated as proof of different logical content.

NormalRestore checks HMAC and profile before WASM filesystem import, rejects
known stale revisions and generations (even when an older revision carries a
higher generation), rejects unlinked future revisions and ambiguous
same-revision snapshots, and requires current session comparison information.
It then validates internal/external identity and revision plus SQLCipher
integrity before transferring exclusive key ownership. Rejections preserve
the closed source and comparison state. Staged metadata revisions are
confirmed only at SQLite autocommit, so a transaction rollback cannot lower
the trusted session revision.

Only NormalRestore is exposed. TechnicalRecovery and HistoricalRestore have
no caller-accessible bypass and remain future architecture work.

## 3. Regression results

- `npm.cmd test`: **60 passed, 0 failed, 0 skipped**.
- Focused NormalRestore suite: **6 passed, 0 failed, 0 skipped**.
- Separate test-only C fault-injection build: **4 passed, 0 failed,
  0 skipped**. It covers metadata-read failure/retry, revision-stage failure,
  commit failure after staging, and statement rollback failure/close/reopen.
- Normal candidate: the test fault export is absent.
- The new clean-build JavaScript SHA is the same as the candidate used by the
  full regression suite; the embedded WASM SHA was independently extracted
  and validated as a WebAssembly module.
- Across the full Node, C fault-injection, and three browser runs: **91
  passed, 0 failed, 0 skipped**. The separately rerun focused six-test suite
  is included in the Node total and is not added a second time.

The C fault-hook build is not a production artifact and has a distinct
JavaScript hash. See the manifest for its isolated cache, output path, and
test result. An initial fault-test invocation passed an unsupported reporter
argument that Node interpreted as a module path; no tests ran in that
invocation. The corrected invocation then executed and passed all four cases.

## 4. Browser and SpiderBasic results

The post-change consolidated Edge run completed **10/10** checks on Microsoft
Edge 158.0.4370.45, including a real page reload. Its stale-snapshot check
rejected a known older revision and confirmed that the current committed data
remained available. It observed a fresh MEMFS, zero managed database files
and active keys at boot, no reactivated prior key state, and no external
network requests. The Phase .5 adapter page completed **7/7** checks,
including rejection of an older revision.

A separate SpiderBasic 4.00 application was compiled using the isolated test
adapter and rerun in Edge after the restore change. The SpiderBasic
application started the Phase .5 C/WASM adapter scenario and published
**10/10** checks: database creation,
identity and revisions, transactions/savepoints, snapshot authentication
and restore, close/reopen, resource cleanup, and a real page reload. This
does not exercise the historical public `SQLite.pbi` call surface.

The integrated Chromium/CDP connection previously timed out. Chrome and
Firefox executables were not found in their standard installation paths.
Vivaldi 8.3.4191.47 was found and attempted, but its DevTools endpoint did not
respond to `Network.enable` within 12 seconds. The runner stopped before page
navigation, executed zero candidate checks, and cleaned up its test profile.
This is a blocked runner/browser integration result, not an application test
failure; see [`phase0442a6b-vivaldi-attempt.json`](../tests/phase0442a6b-vivaldi-attempt.json).

The historical SpiderBasic main suite (134 cases) and five supporting suites
remain blocked for the Phase .5 candidate. Their old `.3` results are not
reused as evidence. The public wrapper's synchronous API cannot be safely
pointed at the asynchronous Phase .5 adapter without a separately approved
integration layer or test-suite conversion.

The machine-readable Edge results are
[`phase0442a6b-edge-restore-result.json`](../tests/phase0442a6b-edge-restore-result.json),
[`phase0442a6b-restore-phase5-edge-result.json`](../tests/phase0442a6b-restore-phase5-edge-result.json),
and
[`phase0442a6b-spiderbasic-restore-edge-result.json`](../tests/phase0442a6b-spiderbasic-restore-edge-result.json).
The consolidated post-change run counts, source hashes, and limitations are
recorded in
[`phase0442a6b-restore-result.json`](../tests/phase0442a6b-restore-result.json);
the separate test-only C fault build and its 4/4 rerun are recorded in
[`phase0442a6b-fault-result.json`](../tests/phase0442a6b-fault-result.json).
Only runs that actually navigated to the candidate page count as browser
evidence; the prior Vivaldi timeout remains blocked.

## 5. Performance and resource observations

The reproducible benchmark uses Node 24.18.0, Windows x64, SQLite 3.54.1,
SQLCipher 4.20.0, one warm-up, and five timed samples. Medians:

| Synthetic payload | Snapshot | HMAC create | HMAC verify | Restore |
|---:|---:|---:|---:|---:|
| 64 KiB | 2.113 ms | 0.626 ms | 0.518 ms | 3.320 ms |
| 1 MiB | 12.040 ms | 2.812 ms | 3.029 ms | 23.731 ms |
| 8 MiB | 167.006 ms | 18.278 ms | 20.619 ms | 157.792 ms |
| 32 MiB | 629.376 ms | 68.189 ms | 67.469 ms | 643.874 ms |
| 64 MiB | 1380.846 ms | 131.795 ms | 133.104 ms | 1327.871 ms |

These measurements predate the final session-revision confirmation work and
must not be interpreted as a benchmark of the updated per-operation adapter.
The WASM artifact did not change.

For 100 writes, the medians were 39.718 ms across 100 autocommits and
1.626 ms in one transaction. This is an observed operation comparison, not a
pure revision-overhead measurement against an otherwise identical
unmanaged build.

Across 50 before/after samples, observed process RSS ranged from 87,695,360
to 568,397,824 bytes, JS heap from 6,276,832 to 12,254,088 bytes, external
memory from 33,765,528 to 448,144,288 bytes, and WASM memory remained at
16,777,216 bytes. These are endpoint samples, not operation peak-memory
measurements or a device-budget guarantee. Full data:
[`phase0442a6b-performance-result.json`](../tests/phase0442a6b-performance-result.json).

## 6. Restore policy and revision semantics

The approved policy and implementation boundary are recorded in
[`Phase0442a6b_RestorePolicyProposal.md`](./Phase0442a6b_RestorePolicyProposal.md)
and the dedicated restore documents. The detector prevents known stale
revisions within the active session; it does not persist a trusted head.
HMAC, SQLCipher page authentication, revision, generation, local timestamps,
and an authenticated local head alone cannot detect a complete rollback of
all local state. That residual NoAntiRollback limitation is explicitly
accepted for isolated evaluation and is not reported as technically fixed.

HistoricalRestore is specified for a later phase as a separate database
with a new random identity, new DEK, revision 1, and independent history.
TechnicalRecovery is not implemented. Neither mode is exposed as a bypass.

## 7. Documentation and open items

Updated or added evaluation documentation:

- `Phase0442a6_Report.md` and `Phase0442a6_AcceptanceMatrix.md` (updated
  current evidence while retaining the original criteria)
- `Phase0442a6b_Report.md` and `Phase0442a6b_AcceptanceMatrix.md`
- `Phase0442a6b_RestorePolicyProposal.md`
- `SQLite_RestorePolicy.md`, `SQLite_RollbackThreatModel.md`, and
  `SQLite_RestoreRevisionSemantics.md`
- `SecurityLibrary_OpenSecurityTasks.md` and `SecurityLibrary_RegressionMatrix.md`
- `SQLite_SnapshotThreatModel.md`
- `SQLCipher_BuildConsolidation.md`
- `phase0442a6b-build-result.json`, `phase0442a6b-restore-result.json`, and
  `phase0442a6b-fault-result.json`

The requested SecurityLibrary task/matrix files did not exist in the
workspace; scoped evaluation copies now record the Phase .6b evidence. No
root SecurityLibrary, vendor, or public `SQLite.pbi` files were changed.

Open items:

1. Keep full-local-reset NoAntiRollback as a documented residual limitation;
   this is not complete anti-rollback protection.
2. Run the legacy 134-case and five supporting SpiderBasic suites against a
   suitable Phase .5 adapter, or document an explicit scope disposition.
3. Retry the integrated Chromium browser connection and Vivaldi CDP test if
   the harness/browser combination becomes available.
4. If required for a later release gate, measure operation peak memory and
   compare revision overhead against a controlled baseline.

**Recommendation:** conditionally accept the implemented NormalRestore for
the isolated synthetic-data evaluation: the post-change Node suite passed
60/60, C fault-injection 4/4, Phase .5 Edge 7/7, consolidated Edge 10/10, and
SpiderBasic-initiated Edge 10/10. Do not mark the entire .6b acceptance matrix
fully complete while the legacy 134-case/five-suite tests and integrated
Chromium remain blocked. Retain NoAntiRollback as an accepted residual risk,
not a passed control. No production approval or Phase 0.4.4.3 authorization
is granted.
