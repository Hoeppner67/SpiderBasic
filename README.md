# WebUI 1.0.0 — First Public Release

WebUI is an independently developed, free-to-use, source-available extension
module for SpiderBasic 4.00. It builds responsive user interfaces on
SpiderBasic's native MobileUI functionality. WebUI is not an official
SpiderBasic component or distribution and is not an OSI-approved open-source
module.

Copyright © 2026 Thorsten Hoeppner

## Requirements

- SpiderBasic 4.00 with its native MobileUI functionality

## Features

- Pages, navigation bars, menus, containers, grids, fields, cards, accordions
  and tabs.
- Native controls and extended inputs, including editors, lists, tables and
  file pickers.
- Themes, appearance modes, shared state and item management, CSS
  customization, and SVG/font icon registration.
- Dialogs, notifications, calendars, date selection and timetables.
- Responsive line, area, bar, column, pie and donut charts with statistics.

## Project contents

- `WebUI.sbi` is the module include file and contains a compact standalone
  example that runs only when the module is compiled directly.
- `Demo/` contains the interactive component catalog, its resources and a
  short [demo guide](Demo/README.md).
- `Documentation/` contains the complete German and English HTML reference.
  Open [Documentation/index.html](Documentation/index.html) directly in a
  browser; no web server or internet connection is required.
- Development and maintenance files are kept separately from the files needed
  to use the module, demo and finished documentation.

The source file also includes a compact runnable example guarded so it runs
only when `WebUI.sbi` is compiled directly.

## License

The WebUI Free Use License (WFUL), Version 1.0, is subject to final approval
by the copyright holder. The project-specific identifier
`LicenseRef-WebUI-Free-Use-1.0` is not an officially registered SPDX license.
The following is a simplified summary, not a substitute for the complete
[authoritative English license](LICENSE) or its
[German translation](LICENSE.de.md):

- Private, educational and commercial use, modification, and free redistribution
  under the license conditions are permitted.
- Independent applications may be sold or kept closed-source; paid development,
  consulting, training and support services are permitted.
- Third parties may not sell WebUI itself as a reusable standalone module
  without prior express permission, including by renaming, modifying or bundling
  it to circumvent that restriction.
- Required copyright and license notices must be retained. Distributed
  applications containing WebUI must include the applicable notices and license.

The WFUL covers WebUI project materials. See
[third-party license notices](THIRD_PARTY_NOTICES.md) for Tabler Icons, which
remain separately licensed under MIT.
SpiderBasic and generated runtime files have their own license terms.
The demo's [Tabler Icons](Demo/icons/LICENSE-Tabler.txt) are separately
MIT-licensed; see the [third-party notices](THIRD_PARTY_NOTICES.md).

## Support, feedback and repository

There is no entitlement to technical support, fixes or future updates. Bug
reports and suggestions may be considered voluntarily, subject to applicable
law. For bug reports, suggestions, licensing questions or requests for
permission for standalone commercial module distribution, contact
[Thorsten.Hoeppner@mailbox.org](mailto:Thorsten.Hoeppner@mailbox.org).
The public repository is [Hoeppner67/WebUI-Module](https://github.com/Hoeppner67/WebUI-Module).

## Quick start

Open `WebUI.sbi` in the SpiderBasic IDE and run it to launch the compact
standalone example. To check or compile it from PowerShell, set `$Compiler` to
the `sbcompiler.exe` in your SpiderBasic installation:

```powershell
$Compiler = "<SpiderBasic installation>\Compilers\sbcompiler.exe"
& $Compiler WebUI.sbi /CHECK
& $Compiler WebUI.sbi /OUTPUT WebUIExample.html
```

In an application, include the module with:

```purebasic
XIncludeFile "WebUI.sbi"

If WebUI::OpenPage(1, "Welcome")
  WebUI::Text(#PB_Any, "Hello, WebUI!", WebUI::#Title)
  WebUI::ClosePage()
EndIf
WebUI::Start(1)
```

The standalone example is excluded when the module is included. See the
offline reference in `Documentation\index.html` for the public API, supported
attributes and flags, examples, and known limitations.

## Interactive component demo

Open `Demo\Demo.sb` in the SpiderBasic IDE, or compile it from the module
directory:

```powershell
& $Compiler Demo\Demo.sb /CHECK
& $Compiler Demo\Demo.sb /OUTPUT Demo\Demo.html
```

The demo uses the SVG files in `Demo\icons`. Keep that directory beside the
compiled HTML and preserve its relative path when running or deploying the
demo.

## Offline HTML reference

Open `Documentation\index.html` directly in a browser and choose German or
English. The complete reference uses local relative files and requires no
internet connection, web server, Python installation or development tools.
The [German](Documentation/de/index.html) and
[English](Documentation/en/index.html) references can also be opened directly.
