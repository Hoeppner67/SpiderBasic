# Final source and archive cleanup

The final public layout and test evidence are recorded in
[`PROJECT_STRUCTURE.md`](PROJECT_STRUCTURE.md),
[`docs/Phase100_FinalReleaseReport.md`](docs/Phase100_FinalReleaseReport.md),
and [`docs/Phase100_TestReport.md`](docs/Phase100_TestReport.md).

Before cleanup: 10,385 files, 1,779 directories, 618,786,689 bytes.
After cleanup: 885 files, 84 directories, 54,975,032 bytes.

Removed or relocated:
- Superseded RC2-RC5 staging workspaces and temporary RC5 attempts.
- Old build/staging candidates, generated website worktrees and caches.
- Reproducibly installed `Source/node_modules/`; restore with `npm ci`.
- The top-level diagnostic `index.html` and generated `spiderbasic.js`.
- Historical RC2-RC6 archive copies were moved outside the active module.

Retained:
- RC5 documentation/compatibility and RC6 Notes evidence required by the
  stable package wrapper.
- The stable 1.0.0 archive, external checksums and release manifest.
- Current runtime, demos, 205-page documentation, licenses, build scripts,
  regression sources, security reports and reproducible build inputs.

Two empty top-level `edge-async-smoke*` directories could not be removed while
browser/server processes held directory handles. They contain no files.

The cleanup removed no database, backup or user data file and did not alter
the final 1.0.0 ZIP SHA-256.
