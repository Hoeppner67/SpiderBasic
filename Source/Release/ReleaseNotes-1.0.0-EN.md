# WebUI 1.0.0 — First Public Release

WebUI is an independently developed, free-to-use, source-available extension
module for SpiderBasic 4.00. It builds responsive user interfaces on native
SpiderBasic MobileUI functionality. It is not an official SpiderBasic
component or distribution.

## Highlights

- Pages, navigation bars, menus, containers, grids, fields, cards, accordions
  and tabs.
- Shared state, item management and responsive layout.
- Native controls and extended inputs, lists, tables, dialogs and notifications.
- Themes, appearance modes, CSS customization, SVG/font icon registration.
- Calendars, date selection, timetables, charts and chart statistics.
- A runnable example embedded in `WebUI.sbi`, an interactive component demo,
  and German and English offline HTML documentation.

## Requirements and getting started

- SpiderBasic 4.00 with native MobileUI.
- Include `WebUI.sbi` in an application with `XIncludeFile "WebUI.sbi"`.
- Open `Demo/Demo.sb` in the SpiderBasic IDE for the interactive catalog. Keep
  `Demo/icons/` beside its compiled HTML output.
- Open `Documentation/index.html` directly in a browser to choose German or
  English. No server or internet connection is required.

## License and contact

WebUI is available under the WebUI Free Use License (WFUL), Version 1.0.
Private and commercial application use, including proprietary applications,
is permitted. Third parties need the copyright holder's express permission
for standalone commercial distribution of the reusable WebUI module. The
English license is authoritative; the German text is a translation.

The four demo icons are Tabler Icons v3.54.0 and are separately MIT-licensed.
See `LICENSE`, `LICENSE.de.md`, and `THIRD_PARTY_NOTICES.md`.

For bug reports, suggestions and license questions, contact
[Thorsten.Hoeppner@mailbox.org](mailto:Thorsten.Hoeppner@mailbox.org). There is
no general entitlement to support, fixes or future updates, subject to
applicable law.

## Known limitations

`FilePicker()` delegates selection to the browser and does not expose local
file contents through the WebUI API. Responsive styling uses modern CSS
features; unsupported browser features may reduce styling or responsiveness.
Physical-device and non-Chromium compatibility depends on SpiderBasic's
MobileUI runtime.
