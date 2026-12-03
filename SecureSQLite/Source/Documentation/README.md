# SecureSQLite documentation source

The bilingual static HTML documentation is generated from the root
`SecureSQLite.pbi` and the localized content in `build_docs.py`.
The generator uses only the Python standard library and writes to the
repository's `Documentation/` directory.

Run from the SecureSQLite project root:

```powershell
python Source\Documentation\build_docs.py
```

The generated site follows the WebUI documentation layout. Its CSS, syntax
highlighting, search, language navigation, and copy controls are local files;
the site can be opened from disk without a server or Internet access.
The WebUI CSS and JavaScript were reviewed in the WebUI documentation and are
kept in `template-assets/assets/` so generation does not depend on a sibling
repository being installed.

Every generated procedure declaration is read directly from the public PBI.
Descriptions, examples, guide text, and constant explanations are authored in
both languages here and must be checked against the public API and runtime
behavior when either changes.
