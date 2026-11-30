# Third-party and provenance review

Copyright © 2026 Thorsten Hoeppner. Contact:
[Thorsten.Hoeppner@mailbox.org](mailto:Thorsten.Hoeppner@mailbox.org).

The WebUI Free Use License does not replace the third-party terms identified
below. Copyright and license information for the exact release files is reviewed for
the 1.0.1 package candidate.

## Tabler Icons

The module, demo, documentation, examples and previews are intended as project
materials under WFUL to the extent Thorsten Hoeppner has the necessary rights.
The demo icons are separately licensed under the MIT License, not WFUL.
WFUL's standalone module resale restriction does not apply to the separately
MIT-licensed icons.

- Project: [Tabler Icons](https://tabler.io/icons)
- Repository: https://github.com/tabler/tabler-icons
- Version: v3.54.0, commit `b017fb60d39cdbbbac76cf318feb8b91cd9452df`
- Copyright: Copyright (c) 2020-2026 Paweł Kuna
- License: MIT; complete original text in [Demo/icons/LICENSE-Tabler.txt](Demo/icons/LICENSE-Tabler.txt)

| Tabler outline icon | Local file | Demo purpose |
| --- | --- | --- |
| `home` | `Demo/icons/home.svg` | Home and navigation |
| `layout-dashboard` | `Demo/icons/classes.svg` | Layout and navigation |
| `adjustments` | `Demo/icons/grades.svg` | Controls and component cards |
| `palette` | `Demo/icons/attendance.svg` | Themes, colors and design |
| `menu-2` | `Demo/icons/menu-2.svg` | Showcase title-bar menu |
| `forms` | `Demo/icons/forms.svg` | Showcase form and navigation |
| `calendar` | `Demo/icons/calendar.svg` | Showcase calendar and navigation |
| `chart-bar` | `Demo/icons/chart-bar.svg` | Showcase charts and navigation |

The four original catalog SVGs (`home.svg`, `classes.svg`, `grades.svg` and
`attendance.svg`) were changed only by replacing `stroke="currentColor"` with
`stroke="#767676"`. The four additional showcase SVGs are unmodified upstream
files. The showcase uses WebUI's theme-aware icon coloring. The SVGs are local
files and introduce no external icon runtime dependencies.

## Other release files

The demo landscape PNG, WebP and AVIF files are programmatically generated
from the same original geometric scene for this project; they do not contain
third-party artwork.

Apart from the Tabler Icons identified above, no third-party component or
third-party license notice was identified among the files in the release
allowlist. The module source, demo source, README, changelog, and the shared
documentation source and generated HTML, CSS, and JavaScript are project
materials covered by the copyright holder's WFUL. The release includes the
generated documentation, not its development generator or shared source.
The audit did not identify embedded third-party images, fonts, templates or
code requiring an additional notice.

## SpiderBasic dependency (not bundled)

The module and demo use SpiderBasic 4.00 native commands and MobileUI. This is
an external development/runtime dependency, not a file in the release package.
The SpiderBasic compiler, installation libraries and generated runtime files
are excluded. No rights in SpiderBasic or its components are claimed by WFUL.
Users must obtain SpiderBasic separately under its own terms.
