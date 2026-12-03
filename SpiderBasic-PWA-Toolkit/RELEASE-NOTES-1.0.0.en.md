# SpiderBasic PWA Toolkit 1.0.0 – Release Notes

## Release status

The Windows x64 user and Source packages were prepared and verified locally.
They have not been published online. SHA-256 values for both archives are in
the accompanying `SHA256SUMS.txt`.

## Package contents

- **User package:** PWA module, Builder and Manager executables, examples,
  bilingual offline documentation, licenses, and third-party notices.
- **Source package:** all user-package files plus the selected PureBasic
  sources, build/documentation scripts, reports, and reproducibility inputs.

The WebUI and SecureSQLite modules, generated integration-test exports, and
development dependencies are not included. The independent WebUI project
remains subject to WFUL 1.0; its required license and attribution are
retained.

## Verification scope

Built with PureBasic 6.41 x64 for Windows. The final archives passed
independent package checks and checksum validation. SpiderBasic 4.00 examples
and PWA exports were compiled; a browser smoke test confirmed service-worker
control, cached offline readiness, blocking of an uncached request while
offline, and successful reload of the cached application.

## Limitations

Use the Builder only with trusted local development/export directories.
SB-001 remains **OPEN – RISK ACCEPTED WITH RESTRICTIONS**. Actual Origin quota
exhaustion remains **NOT TESTED** under the approved deferral, and the
integrated unknown-commit test remains **BLOCKED / NOT TESTED** under its
approved deferral. Linux and macOS were not natively tested; no compatibility
guarantee is made for those platforms.
