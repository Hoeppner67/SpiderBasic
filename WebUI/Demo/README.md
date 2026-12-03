# WebUI 1.0.1 Demos

`Demo.sb` is an interactive catalog of WebUI components and their supported
operations. `CardDemo.sb` is a responsive example application combining
navigation, a contact form, a calendar, charts and theme controls in a
consistent visual design. Its fictional data is deterministic and is not
transmitted or saved.

WebUI is an independently developed extension module for
SpiderBasic, built on its native MobileUI functionality; it is not an official
SpiderBasic component. The catalog's SVG icons are in `icons/`.

Copyright © 2026 Thorsten Hoeppner. The demo's project-owned material is
covered by the [WebUI Free Use License 1.0](../LICENSE), subject to applicable
rights. The demo uses separately [MIT-licensed Tabler Icons](icons/LICENSE-Tabler.txt);
see [resource notices](../THIRD_PARTY_NOTICES.md).

## Requirements

- SpiderBasic 4.00 with its native MobileUI functionality

## Open and run

Open either `Demo.sb` or `CardDemo.sb` in the SpiderBasic IDE. Each includes
the module independently from the parent project directory:

```purebasic
XIncludeFile "../WebUI.sbi"
```

From the project directory, set `$Compiler` to the `sbcompiler.exe` in your
SpiderBasic installation and check or build the demo:

```powershell
& $Compiler Demo\Demo.sb /CHECK
& $Compiler Demo\Demo.sb /OUTPUT Demo\Demo.html
& $Compiler Demo\CardDemo.sb /CHECK
& $Compiler Demo\CardDemo.sb /OUTPUT Demo\CardDemo.html
```

Keep the `icons/` directory beside the generated HTML file; both demos
reference those resources using relative paths. The showcase uses the WebUI
navigation bar with a small application-specific CSS adjustment to place it at
the bottom on desktop as well as mobile.

## Theme controls

The showcase can switch between light, dark and system appearance modes and
change the primary color. Existing cards update with the active theme, and
the reset button restores the original theme color and light appearance.

## Image resources

The catalog's `images/landscape.png`, `.webp` and `.avif` are local,
programmatically generated variants of the same original geometric scene.
Keep `images/` beside the compiled catalog HTML. The image page demonstrates
format fallback, lazy loading, responsive sizing and resource changes.
