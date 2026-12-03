# Demo SVG provenance

The four remaining demo icons are local Tabler Icons outline SVGs from
v3.54.0, commit `b017fb60d39cdbbbac76cf318feb8b91cd9452df`. They replace the
previous AI-created icons, which are not included in the release package.

| Local file | Upstream icon | Demo use |
| --- | --- | --- |
| `attendance.svg` | `palette` | Themes, colors and design cards |
| `classes.svg` | `layout-dashboard` | Layout and navigation |
| `grades.svg` | `adjustments` | Controls and component cards |
| `home.svg` | `home` | Home and navigation |

The SVGs have a transparent 24 × 24 viewBox. Only the stroke color was changed
from `currentColor` to `#767676` to preserve the original-color mode; the
geometry and other attributes are unchanged. WebUI also uses SVG alpha as a
mask for automatic or configured colors.

Tabler Icons is MIT-licensed. The original license and copyright notice are in
`Demo/icons/LICENSE-Tabler.txt`; the upstream source and version are documented
in `THIRD_PARTY_NOTICES.md`.
