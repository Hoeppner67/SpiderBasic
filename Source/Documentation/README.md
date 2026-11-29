# Documentation source

The generated bilingual website is kept separate from its development source.
This directory contains:

- `content.json`: German and English guide text, localized labels and
  functional-attribute summaries.
- `api_details.json`: shared functional-attribute definitions, defaults and
  component flag data with localized explanations.
- `command_details.json`: command-specific flag lists, parameter and return
  notes, state defaults and component compatibility tables.
- `component_examples.json`: shared code snippets and bilingual context for
  individual command pages, including local enumeration constants for example
  gadget and menu IDs. The generator wraps each snippet in a complete
  SpiderBasic application with a module include, page setup and `Start()` call,
  so the copied example can be run from the IDE when saved beside `WebUI.sbi`.
- `command_chapters.json`: bilingual summaries and guide links for the public
  command groups; chapter pages and local navigation are generated from it.
- `api.json`: generated API manifest.
- `build_docs.py`: standard-library generator for standalone command pages,
  thematic chapter overviews, the offline search index and the API manifest.

The generated `Documentation/assets/search-index.js` contains localized
command, flag, attribute, constant and chapter entries. It is loaded locally
by the HTML pages; the website does not make network requests.

From the WebUI project directory, regenerate the site with:

```powershell
python Source\Documentation\build_docs.py
```

The generator reads `WebUI.sbi` and the shared source files here, writes only
to the root `Documentation\` directory, and does not require third-party
Python packages. Open `Documentation\index.html` directly in a browser; the
generated website needs no Python, server, network connection or external
assets.

The generator synchronizes signatures, parameter types and defaults, return
types, constants and source values with the module declaration. Verify
behavioral descriptions and examples against `WebUI.sbi`, `README.md`,
`Demo\Demo.sb` and `CHANGELOG.md` when the public API changes.
