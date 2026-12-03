# SpiderBasic PWA Toolkit 1.0.0

[Deutsch](README.md)

The toolkit adds a web app manifest, a service worker and PWA installation
features to an exported SpiderBasic web app. PWA Manager manages projects
through a graphical interface; PWA Builder validates the configuration and
creates the PWA files. The optional `PWA.sbi` module provides status,
installation and update functions, plus browser leave warnings and explicit
reload support for SpiderBasic applications.

## System requirements

- SpiderBasic 4.00 to export a web app and compile the SpiderBasic examples.
- Windows x64 for the supplied executable programs.
- PureBasic 6.41 x64 to compile the PureBasic programs.

The builder is intended only for trusted local development and export
directories. Do not use it in shared or untrusted directories with concurrent
write access.

## Installation

1. Extract the package into a dedicated directory.
2. Verify the files using `SHA256SUMS.txt`.
3. Keep `PWA-Manager.exe` and `PWA-Builder.exe` in the same directory.

## Quick start

1. Export your SpiderBasic application as a web app.
2. Start `PWA-Manager.exe` and create a project configuration outside the
   export directory.
3. Enter the export directory and HTML entry file, check resources and icons,
   and first run **Prüfen** (validate), **Diagnose** (diagnostics) and
   **Dry-Run**.
4. Create the PWA files and serve the export over HTTPS or a local HTTP server.

Installation and offline functionality depend on the browser and the resources
actually available. Dynamically loaded files may need to be explicitly added to
the configuration.

## Documentation

The [offline manual](Documentation/index.html) contains guides, references and
examples in German and English. Open the HTML documentation directly through
`Documentation/index.html`.

## License

Project-owned toolkit components are subject to the
[SpiderBasic Module License (SBML) 1.0](LICENSE). The
[German translation](LICENSE-DE.md) is informative. Commercial independent
applications are permitted; standalone sale of the module or tool requires
prior express permission. See the [third-party notices](THIRD-PARTY-NOTICES.md)
as well.
