# Internal development files

This directory contains development-only material and is not part of the
public WebUI package. The package contents are defined by
`Source\release-allowlist.txt`.

## Project layout

- `WebUI.sbi` at the project root is the module source and public include file.
- `Demo\Demo.sb` and `Demo\icons\` contain the interactive component catalog
  and its application-specific resources.
- `Documentation\` contains only the generated, offline HTML website.
- `Source\AGENTS.md` contains the authoritative development guidelines.
- `Source\Archive\README-0.3.30.md` preserves the previous long-form README.
- `Source\Documentation\` contains the documentation generator and its shared
  source data.
- `Source\Tests\` contains SpiderBasic fixtures and automated test sources.
- `Source\Tools\` contains development scripts.
- `Source\TESTPLAN.md` records validation evidence and remaining checks.

## Development commands

Run these commands from the WebUI project directory:

```powershell
npm ci --prefix Source
python Source\Tools\run_tests.py
python Source\Documentation\build_docs.py
python Source\Tools\serve_demo.py
```

The test runner accepts `--compiler` or the `SPIDERBASIC_COMPILER` environment
variable to select the SpiderBasic compiler. It runs Python tests, SpiderBasic
syntax checks, a temporary demo build, JavaScript syntax validation and
isolated implementation checks. It does not replace browser or device tests.

The demo server binds to localhost and serves the project at
`http://127.0.0.1:8765/Demo/Demo.html`. Set `SPIDERBASIC_RUNTIME_ROOT` or pass
`--runtime-root` if the SpiderBasic installation is outside its default path.

The documentation generator uses only the Python standard library. Run it
after updating the module API or documentation source; it writes the finished
website to the root `Documentation\` directory. The generated website itself
does not depend on these development sources.

## Release boundary

Update the explicit allowlist whenever public package files intentionally
change. Do not copy `Source\`, build outputs, caches or local dependency
directories into a release package.
