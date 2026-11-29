# WebUI 1.0.0 Component Demo

The 1.0.0 demo is an interactive catalog of WebUI components and their supported
operations. WebUI is an independently developed extension module for
SpiderBasic, built on its native MobileUI functionality; it is not an official
SpiderBasic component. The catalog's SVG icons are in `icons/`.

Copyright © 2026 Thorsten Hoeppner. The demo's project-owned material is
covered by the [WebUI Free Use License 1.0](../LICENSE), subject to applicable
rights. The demo uses separately [MIT-licensed Tabler Icons](icons/LICENSE-Tabler.txt);
see [resource notices](../THIRD_PARTY_NOTICES.md).

## Requirements

- SpiderBasic 4.00 with its native MobileUI functionality

## Open and run

Open `Demo.sb` in the SpiderBasic IDE. It includes the module from the parent
project directory:

```purebasic
XIncludeFile "../WebUI.sbi"
```

From the project directory, set `$Compiler` to the `sbcompiler.exe` in your
SpiderBasic installation and check or build the demo:

```powershell
& $Compiler Demo\Demo.sb /CHECK
& $Compiler Demo\Demo.sb /OUTPUT Demo\Demo.html
```

Keep the `icons/` directory beside the generated `Demo.html`; the demo
references those resources using relative paths.
