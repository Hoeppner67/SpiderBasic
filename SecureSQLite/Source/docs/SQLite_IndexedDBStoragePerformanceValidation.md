# Phase 0.4.5.2b – Storage performance validation

The earlier integrated Chromium measurement used synthetic, deterministic
snapshot bytes at each requested size, with three repetitions per size.
Times below are the recorded medians in milliseconds: buffer construction /
commit API / readback. Storage deltas are approximate browser
`navigator.storage.estimate()` differences.

| Requested payload | Build median | Commit median | Read median | Approx. storage delta |
|---:|---:|---:|---:|---:|
| 64 KiB | 0.1 | 1.8 | 0.6 | 68 KB |
| 1 MiB | 2.3 | 5.7 | 3.5 | 1.05 MB |
| 8 MiB | 104.2 | 20.7 | 24.0 | 8.39 MB |
| 16 MiB | 36.4 | 38.0 | 46.4 | 16.75 MB |
| 32 MiB | 72.6 | 79.8 | 99.0 | 33.56 MB |
| 64 MiB | 145.4 | 153.9 | 155.5 | 67.11 MB |

All six sizes were read back with byte-integrity checks. The browser was
integrated Chromium 150, not Edge. The retained evidence contains medians, but
not the three raw samples needed to reproduce min/median/max. Accordingly,
the required min/median/max comparison is DEFERRED; do not infer missing
extrema from the medians. These figures are observations, not performance
acceptance thresholds.

The full app performance run in the current session did not finish producing a
report. The machine-readable summary records retained measurements and marks
raw extrema unavailable.
