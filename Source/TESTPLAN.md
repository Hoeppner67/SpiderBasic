# WebUI test plan

## Replacement of demo icons and license finalization - 0.3.31.2

- The four used demo SVGs were replaced with Tabler Icons v3.54.0 at commit
  `b017fb60d39cdbbbac76cf318feb8b91cd9452df`. The original MIT license was
  verified against the pinned source; SVG bytes match upstream except for the
  documented stroke color change. Earlier unused icons remain removed.
- The copyright holder decided that external legal review is not required.
  Final license and publication approval remains with the copyright holder;
  no claim of legal validation is made.
- Three documentation tests passed. Module and demo passed SpiderBasic 4.00
  `/CHECK`, and the copied demo compiled. A temporary package contained 283
  allowlisted files, including all four SVGs and the Tabler license; its 267
  HTML pages resolved 13,204 local links.
- Chromium displayed the four SVGs with light and dark automatic mask colors,
  a custom red mask and original gray in a temporary rendering fixture. This
  checks the same CSS mask approach, not interaction in the complete demo.
- Other public materials' provenance still requires confirmation. No files
  were published.

## Final release preparation - 0.3.31.1

- After the checks below, eight unused replacement SVGs were removed; four
  registered demo icons remain. The earlier package counts describe the
  package as tested before that removal.
- The English WFUL text is now designated authoritative; German is a
  translation. Thorsten Hoeppner and the confirmed public contact are recorded.
  At that stage legal review and explicit release approval were noted as open;
  the later holder decision is recorded above.
- All 12 previous demo SVGs were replaced with newly written AI-assisted
  geometric SVGs. `Source/icon-provenance.md` records their purposes and
  creation. At that stage AI-service terms and redistribution rights were
  unverified; those SVGs were subsequently replaced by Tabler Icons.
- Both documentation languages were regenerated. Three existing documentation
  tests passed; the license pages opened offline in Chromium and the German to
  English language switch worked.
- All 12 SVGs passed XML and local-resource checks and were visually inspected
  in Chromium at 48 and 20 pixels. The demo compiled with SpiderBasic 4.00;
  module, demo and README example passed `/CHECK`.
- A temporary package matched 290 allowlist files and contained 267 HTML
  pages with 13,202 resolved local references. It contained 12 replacement
  SVGs and no `Source/` or compiler executables. The temporary package and
  generated validation files were removed after checks.
- Copyright placeholders and common credential patterns were not found in
  allowlisted files; pattern scans do not prove absence of private data.
  The GitHub repository address was subsequently provided; the website address
  remains to be determined. No publication occurred.

## Licensing and publication preparation - 0.3.31

- Draft English and German WFUL 1.0 terms and their summaries were compared;
  at that stage final legal review, holder approval and the controlling-language
  decision were open. The copyright holder is Thorsten Hoeppner, as confirmed
  by the user. The controlling language was subsequently decided in 0.3.31.1.
- The project user reports that the 12 demo SVGs were AI-created. The
  provider, applicable terms and redistribution and modification rights are
  unverified; those original files were replaced in 0.3.31.1. Provenance of
  other public materials also requires holder confirmation.
- Regenerated both language versions. Three focused documentation tests passed.
  A temporary package matched all 290 allowlist entries, contained 267 HTML
  pages and resolved 13,202 local references without external links or assets.
- The copied module and demo passed SpiderBasic 4.00 `/CHECK`; the copied
  demo compiled to HTML. Both SpiderBasic sources retained UTF-8 BOM and CRLF.
  The temporary package and build were removed. A credential-pattern scan
  found no matches; it cannot establish that all private data is absent.
- No publication was made; public contact details and explicit holder
  approval remain outstanding.

## Release structure and metadata - 0.3.30.1

- `Source\release-allowlist.txt` lists 285 existing files. A temporary release
  copy matched it exactly, with no `Source\` directory or compiler outputs.
- The package contains 265 HTML pages. An offline audit resolved all 12,630
  local links, assets and fragments; none were broken, and no external assets
  were requested.
- Chromium 150 opened `Documentation\index.html` directly over `file:`. The
  German and English search indexes loaded, language switching worked, and a
  German `Kalender` result opened its command page. Regression tests cover the
  local search-index script and homepage-relative result links.
- The documentation generator produced 113 procedures and 195 constants.
  Eight Python tests passed. The copied module and demo passed `/CHECK`, and
  both compiled successfully without development files.
- The referenced demo SVG assets were present. Their publication rights and
  provenance still require review; no license decision has been made.

## Standalone example - 0.3.29

- `WebUI.sbi` passed SpiderBasic 4.00 `/CHECK` and direct HTML compilation.
- A separate `XIncludeFile "WebUI.sbi"` application passed `/CHECK` and HTML
  compilation. Its generated JavaScript contained no standalone page text,
  event procedure or diagnostic strings.
- The `Demo.sb` HTML build and generated JavaScript syntax check passed.
- Chromium at 320px and 1024px showed no horizontal overflow. The card,
  shared menu and native back button navigated successfully; input, switch,
  apply and clear actions returned the expected values.
- Light/dark switching and the custom green theme worked without resetting
  page values. The accordion opened, and Chromium reported no JavaScript errors.
- The native back-button icon matched its themed text: white on the brown
  light-mode button and light gray in dark mode. Chromium reported no
  JavaScript errors.

## Current development checks

- Baseline on Windows, SpiderBasic 4.00, Python 3.13.14 and Node.js 24.18.0:
  all six SpiderBasic sources passed `/CHECK` with and without `/DEBUGGER`;
  the demo also passed with `WEBUI_TESTING`. Four Python server tests passed.
  The existing isolated element test failed because its calendar map double
  was missing. The native-control browser fixture reported that `AddItem()`
  accepted `#Container` and did not finish building the page.
- `python run_tests.py` compiles the demo into a temporary directory instead
  of relying on checked-in or existing generated JavaScript. Run `npm ci`
  first. The runner does not replace browser or device testing.
- The list-container and ComboBox append regressions were reproduced before
  their fixes. The native-control and element browser fixtures subsequently
  reported zero errors. The isolated test keeps its existing implementation
  doubles and does not prove browser behavior.
- The current non-browser runner passed six Python tests and 2,853 isolated
  JavaScript checks. The browser slot DOM fixture passed 18 of 18 checks.
- Navigation recovery now clears a stale fault only when the pending native
  destination is confirmed; invalid stack transitions still remain faulted.
  The navigation browser fixture injects a stale fault during a pending
  transition, then completed 60 push/root-back cycles with zero errors and
  ended at `page=0;stack=1;done=120;faulted=0`.
- All six SpiderBasic sources passed `/CHECK` with and without `/DEBUGGER`;
  six Python tests and 2,853 isolated JavaScript checks passed. The
  navigation fixture also passed the browser run with no JavaScript errors.
- The component-by-component lifecycle, injection, responsive and mobile
  audits and browser fixtures beyond these scoped checks remain open.

## Chart statistics, reference lines and summaries - 0.3.28.3

- SpiderBasic 4.00 `/CHECK`, the `Demo.sb` HTML build and generated
  `spiderbasic.js` `node --check` passed.
- Chromium at 320px and 1024px showed no horizontal page overflow. The
  1024px chart SVGs measured 924px wide; dark mode updated chart text colors.
- The values `2, 4, 4, 4, 5, 5, 7, 9` returned count 8, sum 40, average 5,
  median 4.5, range 7 and population variance/standard deviation 4/2.
  Sample variance/standard deviation returned 4.571/2.138. Changing the final
  value to 10 updated the average to 5.125, maximum to 10 and change to 8
  (400%). Visible-range time statistics counted 15 of 17 valid points.
- Reference-line toggling changed the rendered count from 8 to 4 and back;
  summary toggling changed the panel count from 4 to 3 and back. Series
  selection switched to `Morgens` and restored `All series`.
- Point selection produced one regular event. After decorative axis lines
  became non-interactive, the first point at the axis was mouse-selectable
  and emitted the expected regular chart event.

## Pie and donut charts - 0.3.28.2

- SpiderBasic 4.00 `/CHECK`, the `Demo.sb` HTML build and generated
  `spiderbasic.js` `node --check` passed.
- Chromium loaded the HTTP-served demo at 1024px and 320px. The page had no
  horizontal overflow; the donut host measured about 945px and 241px,
  respectively, with four segments, four legend items and a total of 1000 EUR.
- All seven source items remained present; only the four positive values were
  drawn, while zero, negative and incomplete values stayed unplotted.
- Selecting a legend item produced exactly one regular chart event. Hovering a
  segment showed its complete tooltip and the theme-based hover treatment.
  Switching to dark mode updated the chart text and surface colors; four
  segments remained visible.
- The earlier large-value check rendered two `1e308` items as two 50% segments
  and a `2.000e+308 EUR` total without invalid SVG geometry. The six-type cycle,
  pie/donut options, manual segment color and chart selection were also checked.
- Reloading the demo restored the default chart data and zero-event state.

## Column and bar charts - 0.3.28.1

- SpiderBasic 4.00 `/CHECK`, the `Demo.sb` HTML build and generated
  `spiderbasic.js` `node --check` passed.
- Chromium at 320px and 1200px showed no horizontal page overflow. The bar
  chart SVG adapted from a 226px viewBox to 1100px; grouped and stacked
  renderings retained 12 valid point shapes, including positive, negative and
  zero values.
- The runtime type, axis, stack, value-label and scale controls were exercised.
  Stacked tooltips included individual values and stack totals; the incomplete
  point remained stored but was not drawn. Selecting a column updated
  `GetState()`, the result text and exactly one normal mobile event.
- The category chart and existing line/time-series charts remained visible at
  both widths; Chromium reported no JavaScript page errors.

## Line and area charts - 0.3.28

- SpiderBasic 4.00 `/CHECK`, the `Demo.sb` HTML build and generated
  `spiderbasic.js` `node --check` passed.
- In Chromium with the `Europe/Berlin` timezone, a `Date(2026, 1, 6, 7, 5, 0)`
  point displayed as 07:05 in both its chart label and the demo's
  `FormatDate()` result; the former 08:05 browser-timezone shift is gone.
  Tick dates followed SpiderBasic date fields.
- At 320px and 1024px, chart hosts measured 240px and 944px with no horizontal
  page overflow. Line/area, category/time axis, automatic/manual scale and
  range, markers, grid, legend, theme, add/remove and point selection all
  worked; toggled settings were restored after each check.
- Manual time range reduced visible valid points from 17 to 15, with no
  no-data state. The incomplete item remained counted but unplotted. Point
  selection reported one normal chart event, and Chromium logged no page
  errors.

## Timetable - 0.3.27.9

- SpiderBasic 4.00 `/CHECK`, the `Demo.sb` build and `node --check
  spiderbasic.js` passed. Load `Demo.sb` in the SpiderBasic IDE and open
  **Wochenplan** for manual verification.
- Chromium at 320px and 1024px showed no horizontal overflow. The timetable
  host measured about 241px and 945px respectively; the compact/mobile view
  appeared at 320px and the five-column desktop view at 1024px.
- Mobile weekday navigation changed the reference weekday to Tuesday and back
  to Monday. Selecting an event updated its selected state; switching plans
  changed the active plan to 1. The five/seven-day control displayed seven
  columns and restored five, and the theme control changed the active colors.
- Returning to the demo home and reopening the timetable retained one
  registered gadget without a duplicate-ID error. The reported identifier
  `9203` was not present in this demo (its timetable ID is `255`), so that
  application-specific collision could not be reproduced here.
- Browser execution initially exposed missing event-attribute defaults and
  late click dispatch. The timetable now initializes its event fields and
  captures nested control clicks before SpiderBasic dispatches the gadget
  event. The final Chromium run showed no JavaScript page errors. The isolated
  temporary build did not contain the demo's SVG icon files, so their requests
  returned 404; layout and interaction checks were unaffected.

## Calendar agenda view - 0.3.27.8

- SpiderBasic 4.00 syntax check, demo build and generated JavaScript syntax
  check passed. Load `Demo.sb` in the SpiderBasic IDE and open
  **Kalenderansichten** for manual verification.
- Chromium at 320px and 1024px showed no horizontal overflow or clipped agenda
  event text. Optional ISO week numbers hid at 320px and reappeared at 1024px
  without changing the configured flag; an unflagged calendar showed none.
  Dark mode and a visible keyboard-focus outline were checked.
- The default month and a 14-day period navigated by one month and 14 local
  days respectively. A seven-day period crossing New Year displayed ISO weeks
  53/2026 and 1/2027. Values -1 and 367 were rejected without changing
  `AgendaDays`; date limits disabled day selection without hiding day groups.
- All-day events preceded timed events; multi-day and overnight events appeared
  on the appropriate days. A 22:00–00:00 event appeared only on its starting
  day. Adding an event after selecting an existing item preserved its returned
  index and the earlier selection.
- With `#ShowEmptyDays`, seven empty days appeared; without it, empty days were
  omitted and an empty month showed one message. Selecting a multi-day event
  marked all three visible copies, and date selection, month navigation and
  view switching preserved the independent reference and selection states.

## Calendar week view - 0.3.27.7

- SpiderBasic 4.00 `/CHECK`, the `Demo.sb` build and `node --check
  spiderbasic.js` passed. `WebUI.sbi` retains its UTF-8 BOM and CRLF endings.
- Chromium checks on the rebuilt `Demo.html` at 320px and 1024px showed no
  horizontal overflow. The narrow layout used seven compact weekday buttons
  and the reference-day timeline; the wide layout used seven aligned columns.
  The configured week number hid at 320px and returned at 1024px without
  changing its flag. The unflagged renderer omitted the week label, and the
  narrow month grid used seven columns without a reserved week-number track.
- From 10 December 2026, four next-week navigations reached 4–10 January 2027
  and ISO week 1/2027; four previous-week navigations restored the original
  reference date. Month/day/week switches preserved the date and seven event
  items. The all-day project phase spans before and after the visible week,
  uses a separate lane and shows dashed continuation borders. Timed events
  spanning days split into selectable sections; overlapping events occupy
  separate columns, and the 23:30 event is clipped at midnight and continued
  at 00:00 on the next day. One selected multi-day event marked all three
  visible sections.
- The 06:00–22:00, 30-minute axis produced 32 labels and 960px tracks, then
  restored to 00:00–24:00. In Europe/Berlin, the spring transition event
  01:30–03:30 occupied the aligned 90–210 minute positions; the fall event
  02:30–03:30 occupied one 60-minute wall-clock slot with one 02:00 label.
  The current-time marker appeared only in today's column. Theme selection,
  keyboard focus and the existing month view remained functional.

## Responsive calendar week numbers

- With `#ShowWeekNumbers`, Chromium showed week numbers in both calendar views
  when the calendar container was wider than 24rem. At or below 24rem, week
  labels and month-view week-number columns were hidden with no reserved grid
  tracks; resizing the container wider restored them. The configured
  `weekNumbers` state remained enabled. With the flag disabled, the month
  calendar retained seven columns and no week-number cells at either width.
- SpiderBasic 4.00 syntax check and `Demo.sb` build passed. Chromium checks
  used the calendar examples in `Demo.sb` at narrow and wide container sizes.

## Calendar day view - 0.3.27.6

- SpiderBasic 4.00 `/CHECK` and the `Demo.sb` build passed; generated
  `spiderbasic.js` passed `node --check`.
- Chromium confirmed timed events retain their local displayed times: the
  09:00 and 09:30 overlapping events appeared at 540px and 570px on the
  00:00-24:00 axis. They used separate half-width columns; the non-overlapping
  event used the full width, the short event remained 20px high, and the
  23:30 event was clipped at midnight.
- The day renderer showed a 1380px axis with no 02:00 label on 29 March 2026,
  and a 1500px axis with two 02:00 labels on 25 October 2026. These boundary
  dates were supplied to the renderer through the browser for the DST check.
- Chromium checks also covered day navigation, month/day switching, all-day
  event display, event selection, time-axis configuration, keyboard focus,
  light/dark theme styling and the current-time marker. At 320px and 1024px,
  the page had no horizontal overflow.

## Responsive calendar text layout - 0.3.27.6

- At a 320px viewport, the calendar host was 241px wide and its header 230px.
  The date button was constrained to 28px because it shared the month-day
  selector and inherited its fixed dimensions and `flex:none`; combined with
  `overflow-wrap:anywhere`, this caused character-by-character wrapping. A
  dedicated header grid and calendar-scoped date styles now keep navigation
  controls fixed and center the date. Chromium measured a 99px compact date
  button and 53px header at 320px; at 1024px the full date fit on one line.
  Both layouts remained centered with no horizontal page overflow.
- A 20px event had only 14px of inner height after vertical padding, so stacked
  title and time lines were clipped. Text fitting now measures available box
  dimensions, line heights and the intrinsic text width, then selects stacked,
  inline or title-only presentation without changing event geometry. Measuring
  the time span's `scrollWidth` had returned its constrained container width;
  measuring its text range instead correctly enables inline time and title for
  20px/30px events when they fit. In Chromium, long overlapping events remained
  stacked without clipped lines; short and cross-midnight events showed both
  title and time when space allowed. A temporary 68x20px event constraint
  confirmed time is completely hidden, the title uses ellipsis, and the full
  title/time remain available through the tooltip. The all-day event remained
  compact, and the text modes persisted after a theme switch.
- SpiderBasic 4.00 syntax check and `Demo.sb` build passed; generated
  `spiderbasic.js` passed `node --check`. Chromium checks used the rebuilt
  `Demo.html` at 320px and 1024px, including header alignment, short and long
  events, overlaps, the midnight event, theme change and horizontal overflow.

## Interaction and selection styling

- One shared CSS rule disables native tap highlighting only within themed
  WebUI pages, WebUI-owned dialogs and dropdowns, and the range-picker popup.
  Text selection is not disabled globally; calendar text selection remains
  component-scoped.
- Active-state corrections are limited to affected WebUI buttons and composite
  calendar/table hosts. Theme-based inset borders identify persistent table,
  calendar, menu and tab selections without changing layout dimensions.
- Native List items expose activation but no persistent `aria-selected` state;
  they receive only theme-based pressed feedback, with no synthetic selection.
- Keyboard focus continues to use the existing `:focus-visible` outlines;
  native checkbox, radio, switch and input state styling is preserved.

## Unified item and selection management - 0.3.27.5

| Check | Result | Status |
|---|---|---|
| Syntax and demo build | SpiderBasic 4.00 `sbcompiler.exe` `/CHECK` passed for `Demo.sb` and `tests\Elements.sb`; the demo HTML build and generated `spiderbasic.js` `node --check` passed. | PASS |
| Calendar event items | Chromium confirmed that an event without a start date remains counted but is not rendered. After adding another event, its JSON and click selection both used stable item index 6; `SelectedItem` displayed the new event. Removing it cleared the event selection while retaining the unconfigured event. | PASS |
| Independent calendar state | Selecting a day retained the selected event. `SetState()` changed the reference month without changing the selected day or event. `ClearItems()` removed all events while preserving the reference month and one selected day; the removed event selection became `#None`. | PASS |
| Date selection | Chromium verified an inclusive 7–14 December range reports 8 selected days, multi-selection add/remove, and `ResetSelection` clearing dates while preserving the reference month, selection mode, date limits and selected event. | PASS |
| Range DatePicker | The popup committed 7–14 December 2026 to its input and reported 8 days. | PASS |
| Element self-test browser launch | `tests\Elements.html` built successfully, but launch raised `Cannot read properties of null (reading 'querySelectorAll')` in `RunElementTests` during its lifecycle DOM snapshot; the full self-test did not complete. | BLOCKED |

## Calendar date selection - 0.3.27.4

- The calendar host uses a native Onsen button. Its `.button:active` rule
  applied the blue button highlight and reduced opacity to the whole calendar.
  The calendar stylesheet now overrides that state only on calendar hosts,
  keeps text selection disabled only within calendar content, and keeps the
  existing `:focus-visible` outline for keyboard users. Chromium confirmed
  the host background and opacity remain unchanged during `:active`; single,
  range and multiple selection, event selection, and range-picker commit still
  work in light and dark themes. Keyboard navigation still shows the themed
  focus outline on calendar days.
- SpiderBasic syntax checks and HTML builds for `Demo.sb` and
  `tests\Elements.sb`, and JavaScript syntax checks, passed for the current
  calendar selection implementation.
- Chromium checks covered single, range and multiple selection, reverse range
  selection across a month boundary, date limits, navigation, event selection,
  a theme switch and layouts at 320px and 1024px.
- The updated element self-test reported 0 errors, including the calendar
  selection, date-limit and daylight-saving transition checks.
- Chromium checked a reversed range across a month boundary, cancellation by
  Escape and outside click, limits, and freeing the picker with an open popup.
  The committed range produced one selection event; focus events are native
  input events. Popup bounds were checked at 320px and 1024px.
- After the navigation fix, Chromium rechecked page navigation, range selection
  and cancellation. Freeing another picker preserved the open popup; freeing
  its owner closed it. The element self-test again reported 0 errors.

Load `Demo.sb` in the SpiderBasic IDE and open **Datumsauswahl und Zeiträume**
to repeat the available interactive calendar checks. Load `tests\Elements.sb`
and click **Element-Selbsttest ausführen** to repeat the element self-test.

## CSS and page attributes - 0.3.27.1

| Check | Result | Status |
|---|---|---|
| Syntax and builds | SpiderBasic 4.00 `/CHECK` and HTML builds passed for `Demo.sb` and `tests\Elements.sb`; generated JavaScript passed `node --check`. | PASS |
| CSS API separation | `SetCSS()`, `GetCSS()` and `ResetCSS()` applied optional CSS customization; custom values survived theme changes and reset restored the WebUI styling. | PASS |
| Page attributes | Logo and menu icons switched between SVG and font resources, accepted ID 0, removed with `#None`, and retained prior values for invalid IDs. Page title and left/right/hidden positions updated through the attribute APIs. | PASS |
| Runtime behavior | Chromium verified the correctly encoded “Menü” label, menu DOM identity and single-trigger behavior while changing sides, closing an open menu on movement, theme-aware default icon colors, explicit font-icon colors, and no horizontal overflow at 320px and 1024px. | PASS (scoped) |
| Element self-test | `tests\Elements.sb` reported 0 errors; Maps, layout markers, DOM, CSS and Mobile counts were unchanged. The start-page menu position was also verified on the rendered toolbar. | PASS |
| Coverage limits | Other browser engines and physical touch devices were not tested. | PARTIAL |

Load `Demo.sb` in the SpiderBasic IDE and open **Navigation und TitleBar** to
repeat page attribute and icon checks. Open the CSS customization demo for
theme persistence and reset behavior. Load `tests\Elements.sb` and click
**Element-Selbsttest ausführen** to repeat the focused checks.

## Calendar and shared resource state - 0.3.27

| Check | Result | Status |
|---|---|---|
| Syntax and builds | SpiderBasic 4.00 `/CHECK` and HTML builds passed for `Demo.sb` and `tests\Elements.sb`; generated JavaScript passed `node --check`. | PASS |
| Shared Image/Icon state | The Chromium element self-test reported 0 errors and unchanged Maps, layout markers, DOM, CSS and Mobile counts. It covers image state changes and invalid IDs, standalone Icon ID 0, SVG/font switching, `#None`, invalid-ID preservation, icon colors, and preserved gadget attributes; additional Button/Card icons remain functional. | PASS |
| Icon demo behavior | `SetState()`/`GetState()` showed SVG ID 2, Font ID 5 and `#None` (-1). Each action added exactly one event: its demo-button click; the state change added none. | PASS |
| Image demo behavior | `SetState()`/`GetState()` switched between image resources 100001 and 100000; each action added exactly one demo-button event. Invalid image state preservation passed in the element self-test. | PASS |
| Calendar interactions | Selecting “Besprechung” selected 02.12.2026 and produced one event. Navigation changed December 2026 to January 2027 without changing the selected date, selected event or event count. The week-53/year-boundary event and midnight end boundary were also checked. | PASS |
| Calendar layout and theme | Chromium verified neutral and RGB(40,70,91) themes in Light/Dark: page/calendar/day grayscale levels were 245/232/238 and 18/34/56 for neutral, 247/236/241 and 20/34/56 for colored. Weekends and agenda were subtly intermediate, automatic borders used a soft 8% theme mix, and a parent-background change updated and restored the narrow calendar surface. No overflow at 320px or 1024px. | PASS |
| Coverage limits | Other browser engines and physical touch devices were not tested. | PARTIAL |

Load `Demo.sb` in the SpiderBasic IDE and open **Kalender** to repeat the
calendar checks. Open **Icons und Ressourcenstatus** for SVG/font state
changes, then **Dateien und Bilder** for image state changes. Load
`tests\Elements.sb` and click **Element-Selbsttest ausführen** to repeat the
focused resource-state checks.

## Action menus and assignment - 0.3.26.1

| Check | Result | Status |
|---|---|---|
| Syntax and build | SpiderBasic 4.00 `/CHECK` and HTML builds for `Demo.sb` and `tests\Elements.sb`; generated JavaScript checked with `node --check`. | PASS |
| Assignment and lifecycle | Element fixture covers menu ID zero, shared assignments, invalid IDs, unsupported gadgets, and freeing buttons and menus; Chromium also freed an open trigger and an open shared menu. | PASS |
| Events and navigation | Chromium checked independent and shared menus, source IDs, assignment changes and removal, exactly one event per selected action, no page change, the main menu and NavBar navigation. | PASS (scoped) |
| Presentation and theme | At 320px and 1024px the edge menu opened above its trigger within the viewport. A short viewport made the menu scrollable. Theme changes retained a custom menu radius and updated icon colors. | PASS (scoped) |
| Dismissal and dialog | Trigger toggle, outside click, Escape and action selection closed the menu. A modal dialog hosted the menu; Escape closed the menu before the dialog. | PASS |
| Existing checks | Element browser self-test reported 0 errors; the existing isolated element checks passed 2,852 checks. | PASS |
| Coverage limits | Other browser engines and physical touch devices were not tested. Action menus reuse the existing internal SpiderBasic mobile lookup. | PARTIAL |

Load `Demo.sb` in the SpiderBasic IDE and open **Aktionsmenüs** for manual
checks; scroll to the end of the page to exercise the edge-positioned trigger.
Load `tests\Elements.sb` and click **Element-Selbsttest ausführen** to repeat
the focused lifecycle checks.

## Icon buttons and tooltips - 0.3.26

| Check | Result | Status |
|---|---|---|
| Syntax and build | SpiderBasic `/CHECK` and HTML builds for `Demo.sb` and `tests\Elements.sb`; generated JavaScript checked with `node --check`. | PASS |
| Icon management | Element fixture checks icon ID 0, invalid IDs, replacement, removal, card and both menu types, and shared icon survival after freeing a button. | PASS |
| Chromium interactions | At 320px and 1024px icon-only buttons measured 44 x 44px without horizontal document overflow, including the native `#BackButton` variant. Add, replace, remove and `SetText()` updated the displayed ID and text; four clicks produced four events. At 1024px icon and text retained a 20px icon and 8px spacing. | PASS (scoped) |
| Tooltips and theme | Hover and keyboard focus displayed the tooltip, including within a modal dialog; a long tooltip wrapped within a 320px viewport. Change and removal updated its stored text. A dark-mode switch and icon changes retained an individual CSS radius. | PASS (scoped) |
| Tooltip lifecycle | Freeing a button while its tooltip was visible hid it and removed the button; another gadget retained the same registered icon. | PASS |
| Coverage limits | Other browser engines and touch devices were not tested. Touch long-press is not implemented. A cached fixture reload once ran before `document.body` existed; a fresh load passed. | PARTIAL |

Load `Demo.sb` in the SpiderBasic IDE and open **Symbolschaltflächen und
Tooltips** for manual checks. Load `tests\Elements.sb` and click
**Element-Selbsttest ausführen** to repeat the focused tests.

## Audit remediation and lifecycle - current development

| Check | Result | Status |
|---|---|---|
| Syntax and builds | SpiderBasic 4.00 `/CHECK` and HTML builds passed for `tests\Elements.sb` and `Demo.sb`; `node --check` passed for generated JavaScript. | PASS |
| Existing automated tests | `python -m unittest discover -s tests` passed all 4 tests; `tests\element-unit.js` passed 2,852 isolated checks, including coalesced bridge updates. | PASS |
| Accordion child state | In Chromium, the child input retained its edited value across close/reopen; tab child values and states were also checked. | PASS |
| Lifecycle stress | 500 create/free cycles each for Container, Grid, Field and SpinBox (2,000 total). WebUI map sizes, MobileUI object count (51), layout markers (20), body DOM nodes (110) and CSS attribute rules returned to their starting counts. | PASS (measured) |
| Sticky table cleanup and fallback | With `ResizeObserver` disabled, the sticky header appeared on navigation at 320px and 1024px without document overflow. Freeing the table removed its fallback resize listener and `webuiTableData` entry. | PASS (measured) |
| Theme and CSS attributes | Dark, system and light modes worked; a 25px CSS radius and control state survived theme changes. Palette, shadows, Accordion, TabBar, tables and shared menus were sampled in light and dark modes. | PASS (scoped) |
| Escaping and encoding | The browser rendered the test value `<b>ä</b>` as literal text, and the checked German labels displayed correctly. `WebUI.sbi` and `tests\Elements.sb` retained UTF-8 BOM and CRLF. | PASS (scoped) |
| Fresh demo startup | A pre-fix Chromium run reached `load` in about 15.9s; instrumentation recorded 654 full theme bridge updates. After coalescing observer updates, two fresh starts reached `load` in 0.73s and 0.70s. Table navigation, row selection and insertion, theme switching and layout width changes were checked; no relevant browser errors were observed during the scoped checks. | PASS (measured) |
| Timer collision and platform coverage | Internal timer IDs and start/stop paths were inspected, but an application timer collision was not actively reproduced. Other browser engines and Android/iOS remain untested because they are unavailable here. | PARTIAL |

Load `tests\Elements.sb` in the SpiderBasic IDE, or build and serve
`tests\Elements.html`, then click **Element-Selbsttest ausführen** to repeat
the lifecycle stress check. Load `Demo.sb` or `Demo.html` for the scoped
theme and startup checks. The measured map-size tuple (Layouts, Elements,
NativeControls, Tables, ComboBoxes, SpinButtons, Accordions, TabBars, Tabs,
Cards, Palettes, PaletteChildren, Dialogs) was unchanged:
`15,10,1,1,0,0,1,1,2,0,0,0,0`.

## Dialogs and notifications - 0.3.25

| Check | Result | Status |
|---|---|---|
| Syntax and HTML build | SpiderBasic 4.00 `/CHECK`, `Demo.sb` HTML build and `node --check spiderbasic.js` passed. | PASS |
| Responsive presentations | Modal, popup and inline dialogs were exercised at 320px and 1024px without document overflow. The modal panel measured 288px and 576px respectively; its long content scrolled within the panel. | PASS (measured) |
| Modal interaction and lifecycle | The backdrop covered the title and lower navigation areas, background clicks did not dismiss it, Tab and Shift+Tab stayed inside, and Escape restored focus. Input and checkbox state survived hiding and reopening; freeing a visible dialog removed its nested children and overlay. | PASS (scoped) |
| Requesters | OK, OK/Cancel, Yes/No and Yes/No/Cancel were exercised in modal, popup and inline forms. Responses 6, 7 and 8, the reset to -1, one response event, native constants, conflicting flags and `#PB_Any` were checked. | PASS (scoped) |
| Notifications | Two simultaneous notices were positioned above the bottom navigation; one timed out and the persistent one closed manually. Position was checked after resizing. | PASS |
| Theme and attributes | The actual theme button changed a visible popup from light to dark without closing it. A requester CSS override survived a theme change and reset to the original radius. The table theme button was also checked in the earlier sticky-header test. | PASS |
| Navigation and browser errors | A popup disappeared on navigation and reopened after returning. No relevant Chromium page or console errors were observed in the scoped runs. | PASS (scoped) |

Load `Demo.sb` in the SpiderBasic IDE, or build and serve `Demo.html`, then
open **Dialoge und Benachrichtigungen**. Android, iOS and other browsers were
not tested. SpiderBasic reserves the native `MessageRequester` name, so the
WebUI entry is a macro backed by a public implementation helper.

## Sticky table header - current development

| Check | Result | Status |
|---|---|---|
| Syntax and HTML build | SpiderBasic 4.00 `/CHECK`, `Demo.sb` HTML build and `node --check spiderbasic.js` passed. | PASS |
| Vertical position at 1024px | TitleBar/content boundary was 44px; the top NavBar occupied y=44–92.6 and the sticky header began at y=92.6 (0px gap). The corrected page padding prevents rows from showing above the NavBar. | PASS (measured) |
| Vertical position at 320px | The top boundary was y=44px below the TitleBar; the bottom NavBar remained fixed at the viewport bottom. The sticky header began at y=44px and covered rows crossing it. | PASS (measured) |
| MobileScroll and page overflow | At 320px the 240px table scroller contained the 797px table. Header/body cells aligned after horizontal scrolling; document width stayed at 320px. | PASS (measured) |
| Header background and opt-in behavior | After correcting the demo event filter, actual Light/Dark button clicks changed the navigator mode and sticky header background from `rgb(232, 232, 232)` to `rgb(34, 34, 34)` and back. Tables without `#StickyHeader` had no sticky header wrapper. | PASS |
| Table demo actions | One click on the add-row action added one row; focus events did not trigger an additional action. | PASS |
| Browser errors | No relevant errors in the normal-build browser run. | PASS (scoped) |

Load `Demo.sb` in the SpiderBasic IDE, or build and serve `Demo.html`, then
open **Tabellen** and check **Fixierter, sortierbarer Tabellenkopf**. The
sticky behavior is limited to classic table views; card views do not pin a
header. The position checks used the existing demo with its TitleBar and
responsive top/bottom NavBar.

## Table header width optimization - current development

| Check | Result | Status |
|---|---|---|
| Syntax and HTML build | SpiderBasic 4.00 `/CHECK`, `Demo.sb` HTML build and `node --check spiderbasic.js` passed. | PASS |
| Long sortable headers | Auto-width headings in the new short-data example stayed on one line; the sort indicator remained visible. The intrinsic table width was 815px in a 798px host and overflow stayed inside the table scroller. | PASS (measured) |
| Narrow MobileScroll | At a 320px browser viewport, table headings stayed on one line and the table scroller was 240px wide for an 833px table. | PASS (measured) |
| Page overflow and card views | The debug overlay itself extended beyond the resized viewport; after excluding that overlay, the table overflow was confined to its scroll area. Card layouts retained their existing wrapping behavior. | PASS (scoped) |
| Table style injection | The table page had 11 identical table stylesheets; the revised implementation injects one stylesheet for all tables on that page. | PASS (browser DOM) |
| Table page navigation | Opening the table page from the home catalog completed in about 2.1 seconds in the same Chromium session. | PASS (measured) |
| Cold demo reload | The debugger-enabled demo reload took about 14 seconds to become ready; runtime assets loaded in under 0.3 seconds each, so this is not isolated to table navigation. | OBSERVED |
| Browser errors | No relevant errors occurred in the debugger-enabled Chromium run. | PASS (scoped) |

Load `Demo.sb` in the SpiderBasic IDE, or build and serve `Demo.html`, then
open **Tabellen** and check **Lange Spaltenüberschriften**. The browser check
used the compiler's `/DEBUGGER` option to initialize SpiderBasic debug wrappers.

## Mobile table views and data orientation - 0.3.24.1

| Check | Result | Status |
|---|---|---|
| Syntax and HTML build | SpiderBasic 4.00 `/CHECK`, `Demo.sb` HTML build and `node --check spiderbasic.js` passed. | PASS |
| Mobile and desktop | All six orientation/view combinations were exercised at 320px. Both scroll views overflowed only their internal scroll area; all six showed the desktop table at 1024px. Neither viewport had document overflow. | PASS (measured) |
| Selection and sorting | Row and column selections, programmatic column selection, ascending and descending numeric sorting and equal-value stability were checked. Selection and logical indices survived sorting and resizing; invalid column 0 selection and conflicting flags were rejected. | PASS (scoped) |
| Compact views and theme | Multiple cards stayed open across sorting, a theme switch and width changes. Expanding cards produced no selection events. | PASS |
| Startup and browser errors | A normal Chromium demo load took about 12 seconds in this session. No relevant console or page errors occurred during the scoped checks. | PASS (scoped) |

Load `Demo.sb` in the SpiderBasic IDE, or build and serve `Demo.html`, then
open **Tabellen**. The responsive cards require CSS container queries.
Android, iOS and other browsers were not tested.

## Responsive tables - 0.3.24

| Check | Result | Status |
|---|---|---|
| Syntax and HTML build | SpiderBasic 4.00 `/CHECK`, `Demo.sb` HTML build and `node --check spiderbasic.js` passed. | PASS |
| Rows and columns | Added, inserted, changed and removed rows and columns; clear retained three columns. Invalid position and column width were rejected; HTML-like content was rendered as text. | PASS (scoped) |
| Selection and sorting | One row click produced one table event. Numeric ascending and descending sorting preserved equal-value order, logical selection and row indices; programmatic operations produced no extra events. | PASS (scoped) |
| Responsive display | At 320px the rows used cards; at 1024px they used table rows and the fixed column measured 140px. Document width matched the viewport in both cases. | PASS (measured) |
| Theme and CSS | A light/dark switch preserved selection and sorting. A 24px radius override applied to the table and reset to 8px. | PASS |
| Browser errors | No relevant console or page errors were observed during scoped interactions. | PASS (scoped) |

Load `Demo.sb` in the SpiderBasic IDE, or build and serve `Demo.html`, then
open **Tabellen**. The tested Chromium demo startup took about 42 seconds;
Android, iOS and other browsers were not tested.

## Universal CSS attributes - 0.3.23.4

| Check | Result | Status |
|---|---|---|
| Syntax and HTML build | SpiderBasic 4.00 `/CHECK`, HTML build of `Demo.sb` and `node --check spiderbasic.js` passed. | PASS |
| CSS values and reset | Set and queried shorthand, longhand and custom properties; individual and all-property resets restored underlying styles. Invalid radius and protected properties returned false without changing the existing radius. | PASS |
| Responsive widths | At 320px two 50% controls measured 102.6px each with a 12px gap; at 1024px they measured 454.6px each. Both remained on one row with no document overflow. A runtime gap change to 24px retained the row. | PASS (measured) |
| Card isolation | Cards with and without icons retained their respective two-track and one-track layouts; changing card padding preserved the icon track. | PASS |
| Theme and navigation | CSS radius and background overrides survived a Light/Dark switch; reset revealed the current underlying color. Dropdown navigation to the Navigation page worked. | PASS |
| Browser errors | No relevant errors were observed during the scoped interactions. | PASS (scoped) |

Load `Demo.sb` in the SpiderBasic IDE, or build and serve `Demo.html`. Check
the **CSS-Attribute**, **Layout und Abstände** and **Karten** pages. Android
and iOS builds were not tested.

## Unified menu system - 0.3.23.3

| Check | Result | Status |
|---|---|---|
| Syntax and HTML build | SpiderBasic 4.00 `/CHECK` and HTML build of `Demo.sb`, `node --check spiderbasic.js` and `/CHECK` of `tests\MobileConstants.sb` passed. | PASS |
| Dropdown | Left and right menus opened below the 44px title bar. Button toggle, outside click and Escape closed the menu. | PASS |
| Navigation and selection | Dropdown and NavBar navigated to their targets; the active page was highlighted. `GoBack()` returned to the previous page. | PASS |
| Responsive display | At 320px and 1024px the menus fit without document overflow. The home card retained separate icon and text grid tracks. | PASS |
| Theme and browser errors | Light/Dark switching was exercised; no relevant browser errors were observed during the scoped interactions. | PASS (scoped) |

Load `Demo.sb` in the SpiderBasic IDE or build and serve `Demo.html` for the
browser checks. The **Navigation** demo page includes the right-hand menu.
Android and iOS builds were not tested.

## Card icon layout regression - 0.3.23.2

| Check | Result | Status |
|---|---|---|
| Syntax and HTML build | SpiderBasic 4.00 `/CHECK`, HTML build, and `node --check spiderbasic.js` all returned exit code 0. | PASS |
| Home and cards page at 320px and 1024px | Home card measured 241px at 320px and 328px at 1024px. Cards page default card measured 241px and 960px, respectively. Document width matched each viewport. | PASS (measured) |
| Icon, no-icon and long-description cards | Icon cards use a separate 40px grid track; no-icon cards use one text track. Long description wrapped within its track; no horizontal overflow. | PASS (measured) |
| Width and padding changes | 50% card measured 121px at 320px and 480px at 1024px; default full-width card measured 241px and 960px. `SetPadding()` preserved the grid, and the padding remained after card color changes and theme switches. | PASS (measured) |
| Theme and icon behavior | Light/Dark switching updated the shadow. Explicit and automatic SVG tinting worked, original SVG colors were restored, and `SetCardIcon()` removed/restored the icon and its grid track. | PASS (measured) |
| Browser errors | No console/page errors were captured during card resize, padding/color actions and Light/Dark switches. Icon-color and `SetCardIcon()` actions completed without surfaced browser errors. | PASS (scoped) |

## Layout and spacing - 0.3.23.2

| Check | Result | Status |
|---|---|---|
| Syntax and HTML build | Pending targeted validation of `Demo.sb`. | PENDING |
| Default spacing and widths | Verify 8px page gaps, 12px container gap/padding, 16px page padding, and compact/full-width control defaults. | PENDING manual |
| Runtime layout API | Exercise margin/padding shorthand, zero/reset, gap changes, valid/invalid widths and `GetWidth()`. | PENDING manual |
| Responsive sizing | Verify two 50% items with a gap, 25/75 items, auto wrapping and no document overflow at 320px and 1024px. | PENDING manual |
| Grid and theme | Confirm the existing grid behavior and that layout values survive a theme change. | PENDING manual |
| Browser errors | Check the layout demo page for relevant console/page errors. | PENDING manual |

For browser verification, build and serve `Demo.html`; the source to load in the
SpiderBasic IDE is `Demo.sb`. The layout demo page is **Layout und Abstände**.

## Horizontal SpinBox - 0.3.23.1

- SpiderBasic 4.00 `/CHECK` and HTML build of `Demo.sb` passed; both source
  files retained UTF-8 BOM and CRLF.
- In Chromium at 320 and 1024 CSS pixels, minus, input and plus were in one
  row, each 44 pixels high; the buttons were both 44 pixels wide and there
  was no document overflow.
- The buttons stepped from -100 to -95 and back. Directly typing -37 worked
  and leaving the input normalized it to -35. A subsequent brown-to-green
  theme change preserved -35. No relevant browser errors were observed.
- A temporary native-row probe with `#Right` verified the horizontal layout,
  `#IconColor` and its reset, shadow toggling, and disabled/enabled stepping.

## Palette controls - 0.3.23.1

- SpiderBasic 4.00 `/CHECK` and HTML build of `Demo.sb` passed. Both source
  files retained UTF-8 BOM and CRLF.
- Chromium showed the six swatches followed by the custom-color and reset
  controls. Opening the native color input and pressing Escape without a
  selection preserved its value. A Playwright color-input fill committed
  `#123456`; `GetState()` reported the corresponding RGB value. The native
  picker UI itself was not automated for choosing a color.
- Reset restored the initial palette color. The theme palette changed to brown
  and reset to the default theme; resetting an independent palette did not
  change the selected theme.
- Compact popup controls opened and accepted a custom value; reset restored
  the popup's initial color. Enter activated reset and Space opened the popup.
  At 320 CSS pixels the palette controls wrapped without horizontal overflow
  in the scoped check; light and dark styling was inspected.
- No relevant console or page errors occurred during the scoped interactions.

## Palette and numeric themes - 0.3.23.1

- SpiderBasic 4.00 `/CHECK` and HTML build of `Demo.sb` passed; `Demo.sb`
  and `WebUI.sbi` retain UTF-8 BOM and CRLF.
- In Chromium the six swatches had the documented RGB values in order; brown
  selection reported `#564229 RGB(86, 66, 41)`. Swatches remained unchanged
  after a green theme and light/dark mode changes. Palette action buttons
  followed the theme and the popup opened.
- The numeric demo switched between brown and green themes and light, dark
  and system modes; TrackBar and SpinBox values remained 50. Native range and
  progress accents and SpinBox step buttons followed the theme.
- A temporary compiled probe checked general, element-specific and individual
  active colors, `ResetColor()` and `#Auto`. Disabling blocked the SpinBox
  step button; enabling restored it. A circular progress indicator also
  followed a changed general active color. This was a targeted check, not a
  full component regression.
- Input, date and time fields and the existing selection-control theme
  variables were checked in Chromium. No relevant browser errors were observed
  during the scoped demo interactions. Native browser picker popups can vary.

## Toolbar and accordion symbols - 0.3.23.1

- `Demo.sb` passed `/CHECK` and HTML build. Generated module labels contain
  correctly encoded German text after adding the module's UTF-8 BOM.
- Chromium showed the CSS hamburger and accordion chevrons in light and dark
  modes; the chevrons changed direction when the accordion state changed.
- A temporary probe verified left and right toolbar buttons, native click
  events, theme colors, and centered titles with and without a logo.
  At 320 CSS pixels the demo title remained centered without overflow.
- Accordion input retained `Äpfel und Grüße` across close and reopen; the
  scoped interactions produced no page errors.

## Demo gadget IDs - 0.3.23.1

- `Demo.sb` passed `/CHECK` and HTML builds with and without the debugger.
- The debugger-enabled demo opened in Chromium without the high-ID error;
  navigation, ComboBox entry addition and shadow toggling worked without
  page errors or debugger output.

## Desktop navigation item alignment - 0.3.23.1

- SpiderBasic 4.00 syntax check and HTML build of `Demo.sb` passed.
- A temporary Chromium probe verified left-aligned menu items with and
  without icons for both left and right toolbar menu-button positions.
  Clicking the right edge of each item navigated to the other page.
- At 375 CSS pixels the mobile navigation remained fixed at the bottom,
  with centered, vertically arranged icons and text. No page errors occurred
  during these interactions.

## Interactive component demo - 0.3.23.1

| Check | Result | Status |
|---|---|---|
| Syntax and build | SpiderBasic 4.00 `/CHECK` and HTML build for `Demo.sb` returned exit code 0; UTF-8 BOM and CRLF verified. | PASS |
| Navigation | The home page and all 16 component pages opened in Chromium; each returned to Start. | PASS |
| Interactive examples | Scoped checks covered accordion and TabBar value retention and selection, palette state and event counts, themes, icon coloring, ComboBox entries, numeric values and shadow toggling. | PASS (scoped) |
| Shadows | The final build showed one file/palette heading; toggling twice inverted and restored all 42 reported `GetShadow()` values, including in dark mode. | PASS (scoped) |
| Viewport | The home page had no document overflow at 320 and 1024 CSS pixels. | PASS (scoped) |
| Browser errors | No page errors during final navigation; no page or console errors during the final shadow and ComboBox interactions. | PASS (scoped) |

This is a demo smoke test, not a full component regression. The native
runtime's menu and some control accessibility labels displayed mojibake in
the browser snapshot; the German demo text itself displayed correctly. The
previously reported `accordion child state` self-test failure remains outside
this demo-only check.

For manual checks, open `Demo.sb` in the SpiderBasic IDE and run it, or build
and serve `Demo.html` over HTTP. Exercise the desired component page and use
Start to return to the catalog.

## 0.3.23.1 - Responsive TabBar

| Check | Result | Status |
|---|---|---|
| Demo `/CHECK` | SpiderBasic 4.00 syntax check completed. | PASS |
| Demo HTML build | `Demo.sb /OUTPUT Demo.html` completed. | PASS |
| Tab switching | TabBar switching and child content visibility need Chromium verification. | PENDING manual |
| Child value retention | Input/editor state retention across tab switches need Chromium verification. | PENDING manual |
| State and independent TabBars | `GetState()`/`SetState()` and two independent TabBars need Chromium verification. | PENDING manual |
| Icons, shadows and theme | Tab icons, shadow creation/runtime changes and theme switching need Chromium verification. | PENDING manual |
| 320 px / 1024 px | No document overflow and horizontal tab-strip scrolling need Chromium verification. | PENDING manual |

Chromium verification could not be completed in this session because the local
HTTP server returned an empty response through the browser and `curl.exe`
before any demo requests were handled. The server was stopped afterward.

### TabBar startup correction

- Reproduced the reported `SetMobileAttribute()` runtime error in the Demo;
  after the fix, the Demo starts and the TabBar page opens.
- Chromium: tab switching, input retention, independent TabBars, programmatic
  selection, and an accordion inside a tab worked. At 320 and 1024 CSS pixels
  the document did not overflow; at 320 pixels the tab header scrolled.
- `tests\Elements.sb` checks TabBar creation, ID 0, state, invalid selection,
  and child state. Its browser self-test reported one existing failure:
  `accordion child state`, which is checked before the page is displayed.

## 0.3.23 - Accordion and Shadow Support

Run only the focused checks below; no full acceptance matrix is planned.

| Check | Result | Status |
|---|---|---|
| Demo `/CHECK` | SpiderBasic 4.00 syntax check completed. | PASS |
| Demo HTML build | `Demo.sb /OUTPUT Demo.html` completed. | PASS |
| Chromium Accordion open/close | A closed and an initially expanded title were opened and closed. | PASS (scoped) |
| Child value retention | Entered text remained after closing and reopening. | PASS (scoped) |
| GetState/SetState | Programmatic open and close updated state and title indicators. | PASS (scoped) |
| Accordion shadow creation/runtime | Initial shadow and runtime removal by `SetShadow()` were observed. | PASS (scoped) |
| Theme and viewport | Expanded state remained across theme/navigation; 320 px and 1024 px had no document overflow. | PASS (scoped) |
| Browser errors | No relevant console, page or HTTP errors occurred in scoped interactions. | PASS (scoped) |

## 0.3.23 native feasibility probe

In a temporary standalone native `TabBarMobile()` probe, `SetMobileState()`
produced a native change event, and the unstyled tab bar overlaid another
control on the page. Tab content retained its input value across a switch.
This probe is not a WebUI implementation or a 0.3.23 acceptance test.

## Palette event follow-up on 0.3.22.2

A temporary SpiderBasic fixture using the current module was compiled and
served over HTTP in Chromium. A programmatic `SetState()` changed the color
without a palette event; one red-swatch click produced one native child click
with `EventType()` 0 and the updated color. A second `SetState()` changed the
color without increasing the palette-event count. This was a focused check,
not the requested 0.3.23 demo or a full palette regression.

## 0.3.22.2 - Application Independence

| Check | Result | Status |
|---|---|---|
| Demo `/CHECK` and HTML build | SpiderBasic 4.00 checked `Demo.sb` and rebuilt `Demo.html`. | PASS |
| Test isolation | `tests\Navigation.sb` checked with `#WEBUI_TESTING`; a normal-build probe referencing `TestProbe()` was rejected by the compiler. | PASS |
| Public reference | All 64 declared commands and 111 constants, including test-only entries, occur exactly once above the module. | PASS |
| Browser navigation and icons | Loaded the rebuilt `Demo.html` over HTTP in Chromium; navigated Start → Theme und Design → Start. A registered SVG appeared in NavBar and card; the icon-free entry had no icon. Explicit tint was present on both shared uses. | PASS (scoped) |
| Theme and browser errors | Switched to dark mode and verified the dark theme CSS. No console errors, page errors or HTTP errors were captured during the scoped reload and interactions. | PASS (scoped) |
| Palette event and state | A palette swatch produced a native child click and the selected color; popup and mode controls also produced child clicks. Programmatic `SetState()` and event counts were not checked in this run. | PARTIAL |

For manual repetition, open `Demo.sb` in the SpiderBasic IDE or serve the
compiled `Demo.html` over HTTP and open that file in Chromium. Browser checks
are limited to the interactions listed above, not a complete regression.

## 0.3.22.2 - Internal State Organization

| Check | Result | Status |
|---|---|---|
| Demo `/CHECK` | SpiderBasic 4.00 syntax check passed after grouping navigation globals. | PASS |
| HTML build | `Demo.sb /OUTPUT Demo.html` completed with exit code 0. | PASS |
| Navigation behavior | Navigation, Elements and NativeControls `/CHECK` invocations passed after the internal structure migration. | PASS |
| NavBar icon IDs | Source and compiler checks passed; Chromium delivery returned `ERR_EMPTY_RESPONSE` in the current environment. Visual ID/reuse/no-icon/tint verification is BLOCKED by HTTP delivery. | BLOCKED |

## 0.3.22.1 - Palette Event Handling

| Check | Result | Status |
|---|---|---|
| Demo `/CHECK` and HTML build | Run the 0.3.22.1 demo syntax and HTML checks. | PENDING |
| Native palette event | A later focused 0.3.22.2 Chromium fixture observed one native child click and the selected color for one red-swatch action. | PASS (scoped) |
| Programmatic palette state | In the same fixture, two `SetState()` calls changed the color without increasing the palette-event count. | PASS (scoped) |

## 0.3.22 - API Simplification

| Check | Result | Status |
|---|---|---|
| Demo `/CHECK` | SpiderBasic 4.00 syntax check passed after the public API migration. | PASS |
| HTML build | `Demo.sb /OUTPUT Demo.html` completed with exit code 0. | PASS |
| HTTP/Chromium | Loaded `Demo.html` through the local HTTP server in Chromium; navigation and controls rendered, with no captured browser errors. | PASS (scoped) |

## 0.3.20.2 — Card icon layout

The existing working tree already included the 0.3.21 extended-input work
documented below; this targeted correction preserves it.

| Check | Result | Status |
|---|---|---|
| `Demo.sb /CHECK` and HTML build | SpiderBasic 4.00 returned exit code 0 for both; the rebuilt home page displays 0.3.20.2. | PASS |
| Card layout, wide and narrow | Visually inspected the HTTP-served `Demo.html` in Chromium at 1200 and 320 CSS px. Icons are left of title and description, vertically centered, and wrapped text remains in the text area. | PASS |
| Explicit geometry | All 14 visible home cards were measured at both widths. Icon right edges stayed left of both the title and description content area; icon-free cards used 16 px left padding. The first card's icon ended at approximately x=72 px and its title started at x=86.6 px. | PASS |
| Dynamic icons and theme | Demo controls removed, re-added and swapped the dynamic icon, then switched to the blue theme. Padding changed between 16 and 70 px as appropriate; no overlap occurred. | PASS |
| SVG colors and modes | Demo controls tinted and restored the icon; the multicolor logo SVG was also tinted and restored using `#Auto` and `#OriginalColor`. Both calls returned success, restored the original image, and retained geometry. Dark and light modes were exercised through the compiled API. | PASS |
| Card shadow | The themed demo card retained its computed shadow during tint and restore. | PASS |
| Direct SpiderBasic IDE launch | Not performed; the compiled HTML was tested over a local HTTP server. | NOT TESTED |

For manual repetition, open `Demo.sb` in the SpiderBasic IDE or compile it to
`Demo.html`, serve the latter over HTTP, and open `Demo.html` in Chromium. On
Start, compare cards with and without icons and use the dynamic-icon and theme
buttons. On Theme und Design, use the SVG tint and restore buttons. Repeat at
320 and 1200 CSS px, checking the actual icon and text positions.

## Historical 0.3.21 — Extended inputs

## 0.3.21 focused checks

| Check | Result | Status |
|---|---|---|
| SpiderBasic `/CHECK` for `Demo.sb` | SpiderBasic 4.00 completed with exit code 0 after the new input controls and demo calls were added. | PASS |
| Demo HTML build | `Demo.sb /OUTPUT Demo.html` completed with exit code 0; generated `spiderbasic.js` contains the `WebUI 0.3.21` app title and new ComboBox runtime code. | PASS |
| HTTP delivery | The local server returned HTTP 200 for `Demo.html`. The HTML references the generated `spiderbasic.js` and local SpiderBasic runtime assets. | PASS (delivery only) |
| Browser launch and control creation | Opened the rebuilt `Demo.html` over HTTP in a fresh Chromium tab; after one post-build reload initially showed an empty page, a subsequent reload rendered the home page and “Responsive Bedienelemente” page with ComboBox, Editor, Date/Time, SpinGadget and FileGadget. No `SetMobileAttribute(): The specified #Mobile is not initialised` failure occurred. | PASS (scoped) |
| ComboBox, Editor and Spin interaction | Selected `5b` (zero-based index `1`), entered `Probe äöü` in the Editor, and increased SpinGadget from `-20` to `-15`. The Editor change event was reported by the demo. | PASS (scoped) |
| Browser errors and HTTP delivery | A fresh reload returned HTTP 200; no console/page errors, failed requests or HTTP responses >=400 were captured during reload. Control creation and interaction produced no console/page errors. | PASS (scoped) |
| Responsive widths, date/time round-trips, file chooser, themes and remaining controls | Not exercised in this targeted runtime-fix check. | NOT TESTED |

This is a scoped fix verification, not full acceptance of 0.3.21. Historical
results below apply only to the versions stated there.

## 0.3.20.1 — Module reference and structure

## 0.3.20.1 scoped checks

| Check | Result | Status |
|---|---|---|
| `Demo.sb /CHECK` | SpiderBasic 4.00 completed with exit code 0 after the source reordering. | PASS |
| Demo HTML build | `Demo.html` built successfully with exit code 0. | PASS |
| Chromium launch and navigation | `Demo.html` opened over HTTP. Navigation went from Start to Theme und Design and back to Start; current page returned to ID 0. | PASS |

This revision is limited to documentation, procedure ordering and the visible
version label. The existing 0.3.20 feature checks below remain historical and
are not repeated here.

## Historical 0.3.20 feature checks

| Check | Result | Status |
|---|---|---|
| SpiderBasic `/CHECK` | `Demo.sb`, `tests\Elements.sb`, `tests\MobileConstants.sb` and `tests\NativeControls.sb` all completed with exit code 0 against the final module. | PASS |
| HTML build | HTML builds completed for the same four sources with exit code 0. | PASS |
| Palette popup and swatches | In Chromium over HTTP, popup opened and closed; Red swatch updated the displayed selection. | PASS |
| Custom color validation | `#12ABEF` was applied and displayed in the same channel order; invalid `#XYZ123` left the previous selection unchanged. Auto and Reset produced `Auto` and the initial `#416991`. | PASS |
| Light, Dark and System modes | Mode cycling reported dark/system/light. Emulated `prefers-color-scheme` changes updated the system-mode attribute and theme CSS for dark and light; each update was visible after a 3-second wait. | PASS (Chromium emulation) |
| SVG tint and restore | Tint applied to both the right toolbar logo and card icon through CSS masks; restore returned the logo to its source background image and removed card tinting. | PASS |
| Shadow creation and runtime changes | Card shadow attribute and palette/container markers were initially enabled. Card and palette shadows toggled off/on; state and computed box shadow followed the requested state. | PASS |
| Responsive layout | At 320, 375, 600, 768, 1024 and 1440 CSS px, document/body widths matched the viewport. At 320 px the popup was within x=16..304 with no page overflow. | PASS (geometry) |
| Browser console and network | During a fresh HTTP reload and the targeted popup, invalid-input, tint/restore and shadow interactions: 0 console errors, 0 page errors, 0 failed requests and 0 HTTP responses >=400. | PASS (scoped run) |
| Theme/state retention across navigation | Not independently checked in this 0.3.20 run. | NOT TESTED |
| Other browsers, real operating-system theme changes, devices and full accessibility review | Not executed. | DEFERRED |

Validation used the current `Demo.html` served over HTTP at
`http://127.0.0.1:8765/Demo.html` in Chromium. The browser preference change
was emulated; a real OS preference change was not tested. This is a scoped
development stand, not a formal product release. Historical results below
remain evidence only for their stated versions.

## Reproducible compile

Open `Demo.sb` in the SpiderBasic 4.0 IDE, or run:

```powershell
Set-Location 'C:\path\to\WebUI'
& 'C:\Program Files (x86)\SpiderBasic\Compilers\sbcompiler.exe' Demo.sb /CHECK
& 'C:\Program Files (x86)\SpiderBasic\Compilers\sbcompiler.exe' Demo.sb /OUTPUT Demo.html
```

The compiler used during initial validation was
`C:\Program Files (x86)\SpiderBasic\Compilers\sbcompiler.exe`, reporting
SpiderBasic 4.00 (Windows - x86).

## Responsive form fields — scoped validation

The scoped validation for this version is limited to the Demo `/CHECK`, its
HTML build, and a short HTTP-served Chromium run. Unchanged 0.3.18 controls
are not being re-tested as a separate suite. The obsolete theme self-test and
50-cycle lifecycle test were removed from `Demo.sb`; the existing focused
test files under `tests/` remain unchanged.

| Check | Actual result | Status |
|---|---|---|
| `/CHECK` and HTML build for `Demo.sb` | Both compiler invocations returned exit code 0; `Demo.html` was generated. | PASS |
| Internal MobileUI IDs | Replaced the custom high-number allocator with native `#PB_Any`. Rebuilt and loaded `tests\NativeControls.html` over HTTP; the fixture reported `Native-Control-Selbsttest: 0 Fehler.` after clicking its state-test button. The Formulare page also rendered all six fields. No console/page errors or failed requests were captured. | PASS (scoped) |
| Narrow responsive form | Loaded `Demo.html` over HTTP in Chromium at 320 CSS px. All six labels were above their content; document width was 320 px with no horizontal overflow. The long German label wrapped to 37 px height; `Interesse & Teilnahme` rendered as text. | PASS (scoped) |
| Wide responsive form | At 1024 CSS px, document width remained 1024 px. A 992 px field used 343 px and 637 px columns (about 35/65); the content began to the right of the label, and the single-line label was vertically centered against its input. | PASS (scoped) |
| Compact controls | At 1024 px, the switch wrapper measured 51 px and the checkbox/label wrapper 392 px within a 637 px content column; neither expanded to the full column width. | PASS (scoped) |
| Explicit and automatic field IDs | The form page created an explicit field ID 600 and five `#PB_Any` fields; all six rendered. ID 0 was not separately exercised. | PASS (scoped); ID 0 NOT TESTED |
| Input value changed and read back by Save | Filled synthetic values `Mara Beispiel` and `mara@example.test`; Save displayed both values and the selected option/control states. | PASS (scoped) |
| Required-name validation | Saving with an empty Name displayed `Bitte füllen Sie das Pflichtfeld Name aus.`. | PASS (scoped) |
| Theme switch preserves form state | Toolbar background changed from `rgb(51, 51, 51)` to `rgb(40, 70, 91)`; text values, option, checkbox, switch and trackbar values remained unchanged. | PASS (scoped) |
| Console, failed requests and external origins | The final browser run captured no console/page errors, failed requests, HTTP errors or requests to external origins. | PASS (scoped) |
| Multiple controls in one field | Both Option controls rendered in the same Interest field. | PASS (scoped) |
| OpenField inside a grid/list item and empty label | The shared container stack supports these call patterns, but they were not separately exercised in this minimal browser run. | NOT TESTED |

During implementation, a first browser load showed that `SetMobileAttribute()`
cannot target native section containers. The field implementation was changed
to use the documented `ContainerMobile()` inline style parameter; the final
run above used the rebuilt `Demo.html` and reported no browser errors.

Manual browser test target: build [Demo.sb](./Demo.sb), serve it over HTTP, and
load `http://127.0.0.1:8765/Demo.html`. The final test used this file from the
current build; the local server was stopped afterward.

## WebUI 0.3.18 — native controls

The public API adds `List()`, `AddListItem()`, `OpenListItem()`,
`CloseListItem()`, `TrackBar()`, `ProgressBar()`, `Image()` and `Html()`.
Validation below distinguishes compiler checks from actual browser behavior;
`/CHECK` alone does not establish native integration.

| Check | Actual result | Status |
|---|---|---|
| `/CHECK` Demo, Elements, MobileConstants, NativeControls | All four passed after the API implementation. | PASS |
| HTML builds for those sources | All four HTML outputs built successfully. | PASS |
| Native list creation, ID 0, auto ID, invalid flags and freeing | `tests/NativeControls.html` reported `Native-Control-Selbsttest: 0 Fehler.` in the HTTP browser. The fixture created/freed ID 0 and an automatic list. | PASS (scoped) |
| Expandable list item | In Demo, the item content was hidden before click and visible after clicking the expandable item; the tappable item reported selection index 0. | PASS (scoped) |
| TrackBar state/event | Keyboard ArrowRight changed the value from 50 to 55 with the native Change event (type 9). The fixture set/read state 35. | PASS (scoped) |
| ProgressBar state | Clicking the demo increment changed the circular progress value to 10; the fixture set/read value 42. | PASS (scoped) |
| Image and raw HTML | Demo canvas rendered and click generated the native left-click event (type 0); the fixture exposed one image and inserted its HTML marker. Demo strong markup rendered as a `strong` element. | PASS (scoped) |
| Responsive width | Demo and fixture at 320 CSS px reported `scrollWidth=320`. Other viewport widths were not tested for 0.3.18. | PASS at 320; other widths NOT TESTED |
| Console, failed requests and external requests | During the fixture reload/self-test and Demo control interactions, no console/page/request/HTTP errors or external-origin responses were captured. | PASS (scoped) |
| Additional browsers and physical devices | Only the integrated HTTP browser was used for these control checks. | DEFERRED |

### 0.3.17.2 reduced recovery check — internal snapshot only

The short Chromium check started the HTTP-served navigation fixture, dropped
exactly one change event, waited for timeout recovery, then performed two
regular push/back pairs. It observed one intended recovery, returned to page
1 with stack size 2, kept navigator ID `100041` and a single navigator before
and after, and ended with `busy=0`, `faulted=0`, `timer=0`. No console, page,
request, or HTTP errors were observed. The server was stopped after the check.
This closes the reduced internal test only; 0.3.17.2 remains not accepted.

The following larger checks remain **DEFERRED** to later stabilization:
recovery stress testing; full registry and re-entrancy acceptance; native
failure paths not reproduced; additional browsers; physical Android/iOS;
OS-specific back navigation; swipe gestures; full accessibility and contrast
reviews; and general desktop-menu optimization.

## Browser launch

The generated HTML loads SpiderBasic's locally installed runtime under the
root URL `/spiderbasic/libraries/javascript/`. After building, start the
standard-library test server and open the URL it prints:

```powershell
Set-Location 'C:\path\to\WebUI'
python serve_demo.py
```

By default, the helper maps that runtime URL to
`C:\Program Files (x86)\SpiderBasic\Libraries`. Use
`python serve_demo.py --runtime-root 'C:\other\SpiderBasic' --port 8765` if the
installation is elsewhere, or set `SPIDERBASIC_RUNTIME_ROOT`; the command-line
argument takes precedence. Stop it with Ctrl+C. Opening `Demo.html` as
`file://` does not provide the runtime paths required by the generated page.

Load `http://127.0.0.1:8765/Demo.html`. The native-control self-test is
`http://127.0.0.1:8765/tests/NativeControls.html`; compile it from the `tests`
working directory so its generated `spiderbasic.js` stays beside the HTML.
These 0.3.18 checks used the integrated browser only; other browsers and
devices remain deferred.

## Automated and manual checks

### WebUI 0.3.17.2 — 2026-11-28, prior stabilization evidence

The current source was checked with SpiderBasic 4.00 `/CHECK` and HTML builds
for `Demo.sb`, `tests/Elements.sb`, `tests/MobileConstants.sb`,
`tests/Slots.sb` and `tests/Navigation.sb`. The isolated JS suite passed
2,851 checks and Python unittest discovery passed four server tests. The
navigation fixture was served at `http://127.0.0.1:8765/` in VS Code integrated
Chromium (Chrome 150 / Electron 43.8.10).

| Check | Actual result | Status | Evidence |
|---|---|---|---|
| Compiler and HTML builds | All five current sources passed `/CHECK` and HTML build during this follow-up. | PASS | C |
| Isolated element tests | 2,851 checks passed. | PASS (doubles only) | U |
| HTTP server tests | Four path tests passed with `python -m unittest discover -s tests -p test_serve_demo.py -v`. | PASS | P |
| Regular push/back after recovery | Ten recovery cycles each included five regular push/back pairs: 50 pairs / 100 transitions, all completed with the expected page and stack. | PASS (scoped) | N |
| Native toolbar back | A regular-fixture native toolbar back returned from page 1 to page 0. The repeated-recovery run used the fixture's `GoBack()` control, not the native toolbar. | PASS (scoped) | N, historical |
| Timeout/drop recovery | Ten deliberately dropped change events were reconciled through the native page query. Recovery count and dropped-event count both reached 10; `stale=0`, `busy=0`, `timer=0`, and the active navigator ID stayed `100041`. | PASS (scoped) | N |
| Navigation immediately after recovery | After each recovery, five push/back pairs completed without another recovery, hidden/duplicate navigator, or stale event. | PASS (scoped) | N |
| Repeated timeout recovery | Ten cycles passed in one browser session. The native navigator stayed singular and kept ID `100041`; the application stack grew by one for each successful dropped-event push, ending at 11 as expected. | PASS (scoped) | N |
| Root back after five balanced pairs | Before the fix, the sixth pop stalled both rapid and paced runs. After the fix, the same sequence returned to page 0 with `stack=1`, `busy=0`, `faulted=0`, `timer=0`; another push/back also passed. The one-entry native reset uses documented Onsen `resetToPage()` with its transition callback. | PASS (post-fix) | N |
| Busy rejection | The fixture counted 200 rejected calls from 100 ShowPage plus 100 GoBack attempts while busy; visible page and stack remained stable. | PASS | N |
| Browser errors during recovery and root-back runs | No console errors, page exceptions, failed requests, or HTTP errors were captured during the ten-cycle run or the post-fix root-back retest. | PASS (scoped) | N |
| Responsive demo | No horizontal overflow at 320, 375, 600, 768, 1024 and 1440 px. | PASS (measured) | N |
| Slot fixture | At 320, 768 and 1280 px document width matched viewport; no overflow or console/network errors in the fixture run. | PASS (scoped) | N, S |
| Theme self-test | `Theme-Selbsttest: 0 Fehler.` in Chromium. | PASS | N |
| Menu and back accessible names | Three DOM elements were found with `aria-label="Menü"`; keyboard Enter navigation kept focus on the active “Klassen” control. | PASS (DOM/focus scoped) | N |
| Native creation rollback | Controlled source/test-fixture stages passed `/CHECK` and prior isolated regressions; native failures were not induced. | NOT TESTED | C, U |
| Android/iOS touch and system back | No physical devices or touch/system-back runs were performed. | NOT TESTED | none |
| Additional browsers | Only the VS Code integrated Chromium browser was used. | NOT TESTED | none |

Evidence: **C** = compiler; **U** = isolated compiled-code/double tests;
**P** = Python unittest; **N** = new Chromium browser run;
**S** = existing slot/element browser fixture.

### WebUI 0.3.17.1 — 2026-11-27

The following matrix describes this phase; older results below are historical.
Browser checks used the explicitly shared VS Code integrated browser:
Electron 43.8.10, Chromium 150.0.7871.250 on Windows. The current build was
served locally over HTTP. Geometry was checked at 320, 351, 352, 353, 375,
600, 703, 704, 705, 768, 1024 and 1440 CSS pixels; visual inspection was
limited to 320 and 1440 pixels. Mobile hardware and touch were not tested.

Evidence: **C** = SpiderBasic compiler; **U** = `node tests\element-unit.js`
(2,843 assertions, compiled code with test doubles, not native integration);
**S** = `tests\Slots.html` and `tests\slot-dom.js` in Chromium (18 DOM checks
before and after 100 theme switches); **E** = `tests\Elements.html` native
self-test in Chromium; **D** = demo interactions in Chromium. A scoped PASS
does not imply complete acceptance of its broader feature.

### Pre-correction follow-up — 2026-11-27 (historical)

This earlier follow-up was run against then-current output over HTTP, using
the VS Code integrated Chromium browser. Its post-recovery failure is
superseded by the 2026-11-28 ten-cycle run above; the separate root-back
failure was reproduced again in that later run. No Edge, second browser,
physical device, touch gesture, or Android system-back run was performed.

| Check | Actual result | Status | Evidence |
|---|---|---|---|
| Current compiler checks | `Demo.sb`, `tests\Elements.sb`, `tests\MobileConstants.sb` and `tests\Slots.sb` passed `/CHECK` with SpiderBasic 4.00. | PASS | C |
| Current HTML builds | `Demo.html`, `tests\Elements.html`, `tests\MobileConstants.html` and `tests\Slots.html` built successfully after the final WebUI changes. | PASS | C |
| ID-0/native-failure regressions | 2,843 isolated checks passed, including simulated automatic-ID failure with an existing ID 0, and failed `Card()`/`AddNavBarItem()` creation with explicit ID 0. Native API failure itself was not induced. | PASS (doubles only) | U |
| Element browser self-test | `tests\Elements.html` reported `Element-Selbsttest: 0 Fehler.` Invalid `ShowMenu` was followed by successful reuse of page ID 0. A first-created page ID 99 preceded the started page ID 0; the displayed page had the expected theme CSS variables. | PASS | E |
| Native slot placement | 18/18 DOM checks passed before and after 100 theme switches, including left/center/right row, list, nested slots and native/WebUI order. The fixture reported `Zyklen: 0 Fehler`. | PASS | S |
| Native back and transition-busy policy | Native `#BackButton` returned from page 1 to page 0. A `ShowPage(1)` followed immediately by `ShowPage(0)` left page 1 visible; the busy second request was rejected. | PASS (scoped) | S |
| Logo/menu/title layout | At 320, 375, 600, 768, 1024 and 1440 CSS px, document width matched viewport and toolbar title center stayed within 1 px of viewport center. At 320 px a long title remained within its center slot; left menu preceded left logo, and right menu followed right logo. | PASS (measured) | D |
| SVG and invalid logo calls | Left/right move, alternate local SVG, removal, hidden-page assignment and invalid calls were exercised. Invalid calls left the existing logo unchanged. Both SVG resources resolved locally; no external request was observed. | PASS (scoped) | D |
| Cards, theme and controls | ID-0 card event and dynamic-card event fired; theme self-test reported 0 errors. Controls page had no document/content horizontal overflow at 320, 768 and 1280 px; input text survived a theme change and reported its event. | PASS (scoped) | D |
| Menu styling (F7) | At 1024 px computed desktop `text-align` is right, but the captured screenshot showed centered navigation labels due to the button flex layout. No CSS behavior change was justified. The fixed 16 px page-padding coupling is documented. | PASS (observed) | D |
| Menu-push growth (F6d) | Across 12 menu pushes, navigator DOM page count stayed 4 and body element count stayed 566. The private WebUI navigation list was not inspected; source adds one list entry on every successful push, so stack growth remains open. `GoBack()` is the documented way to pop. | NOT TESTED (stack bound) | D, source |
| Console/network | Captured demo, element and slot runs had no console errors, page exceptions, failed requests, HTTP errors or external-origin requests in those scoped interactions. | PASS (scoped) | D, E, S |
| Python server paths | Four unit tests passed for lowercase runtime paths, local app paths, traversal rejection and `commonpath()` `ValueError`. The updated server returned HTTP 200 for `Demo.html` and lowercase `/spiderbasic/libraries/javascript/dojo/dojo.js`. | PASS | `tests\test_serve_demo.py`, HTTP |
| Missing navigator event / timeout | At that time, a single dropped change event recovered, but the next ordinary push triggered another recovery instead of completing. The later 2026-11-28 run supersedes this result for post-recovery navigation. | HISTORICAL; superseded | N, source |
| Native creation rollback | Invalid `OpenPage()` arguments are rejected before object creation. Toolbar/title native-failure rollback was only source-reviewed and compiled; actual native failures were not induced. | NOT TESTED | C, source |
| `#PB_Any`/`#NoIcon` sentinel ambiguity | Same numeric value is documented as context-specific; `SetNavBarIcon(Page, #PB_Any)` therefore means removal. | PASS (documented) | README |

### Requested defect review status

| ID | Current status | Evidence / remaining work |
|---|---|---|
| F1 native slot placement | FIXED, browser-checked | Hidden native Button anchors place wrappers into all three native row/list slots; 18/18 DOM checks passed before/after 100 theme switches. |
| F2 ThemeBridge first-created page | FIXED, browser-checked | Bridge is in every page template and remains globally idempotent; page ID 99 created before started page ID 0, whose theme variables were present. |
| F3 `CreateElement(#PB_Any)` failed creation | FIXED, isolated regression | Checks native result `0` before any existing ID 0 can be mistaken for success; isolated tests only, native failure not induced. |
| F4 Card/NavBar explicit ID 0 | FIXED, isolated regression | Result is checked with `IsMobile(GadgetID)`; failed ID-0 cases are covered by test doubles, not an induced native failure. |
| F5 `OpenPage()` validation and rollback | PARTLY VERIFIED | Invalid `ShowMenu` is rejected before native creation and page ID 0 can then be opened. Partial toolbar/title native-failure rollback is source-reviewed and compiled only; native failure was not induced. |
| F3b internal-state consistency | PARTLY VERIFIED | Invalid-menu/reuse browser case passes; native creation-failure paths were not induced, so `PageIsOpen`, `OpenContainers` and `Pages` rollback is NOT TESTED at runtime. |
| F6a missing change-event timeout | FIXED, scoped browser-checked | Ten dropped events were recovered in one Chromium session; each was followed by five successful push/back pairs. Recovery retained the same single navigator ID, with no stale event or stuck watchdog. |
| F6b busy-request consistency | FIXED, browser-checked | `ShowPage()` and `GoBack()` both reject while busy and emit `Debug`; immediate second `ShowPage()` was observed not to navigate. |
| F6c native back synchronization | PARTLY VERIFIED / OPEN | The root-back failure after five balanced same-template push/back pairs is fixed with Onsen's documented `resetToPage()` and passes the same Chromium reproduction plus a subsequent push/back. Native toolbar back has prior scoped coverage; Android system back and swipe navigation are NOT TESTED. |
| F6d menu stack growth | OPEN | 12 menu pushes left DOM element/page counts unchanged. `NavigationStack()` was also observed in the navigation fixture: ten successful recovery pushes increased it from 1 to 11, while the 50 balanced push/back pairs did not grow it further. Unbounded menu-push behavior and a safe bounded-history alternative remain untested. |
| F7 menu alignment/padding | NO CODE CHANGE | Screenshot at 1024 px showed labels centered despite computed `text-align:right`; CSS retained. The 16px page-padding coupling is documented. |
| F8 numeric sentinel collision | DOCUMENTED LIMITATION | `#PB_Any`, `#Auto`, `#NoIcon` and `#AllColors` share `-1`; `SetNavBarIcon()` interprets `-1` as removal. |
| F9 menu-button accessible name | IMPLEMENTED; DOM assertion OPEN | Native menu buttons receive `aria-label="Menü"` in source. A dedicated browser accessibility-tree assertion was not run. |
| F10 demo server paths | FIXED, tested | Four Python tests pass; lowercase runtime path and Demo response returned HTTP 200. |
| F11 map mutation/registry/re-entrancy | VERMUTET / NOT TESTED | `FreeTheme()` deletes current `ThemeColors()` entries during `ForEach`; `UpdateElementPage()` calls `ElementStyle()`, which performs `FindMapElement()` on the current `Elements()` map entry. No skipped entries or user-visible failure was reproduced. Registry release and event re-entrancy were not exhaustively tested; no speculative refactor was made. |

0.3.17.1 remains **not accepted**. The open items above and the untested
browser/device matrix are release blockers; the passing scoped checks do not
constitute full acceptance.

| Area / criterion | Method | Expected | Actual | Status | Evidence |
|---|---|---|---|---|---|
| Compiler: relevant sources | `/CHECK` Demo and three test sources | no error | all four passed, SpiderBasic 4.00 | PASS | C |
| Compiler: HTML builds | build Demo and two test pages | builds succeed | all three built | PASS | C |
| Constants: native aliases | compile-time assertions | native values equal | assertions compile | PASS | C, `tests\MobileConstants.sb` |
| Position: left | native row and list DOM | native left slot | left anchors and wrappers in left slots | PASS | S |
| Position: center | native row and list DOM | native center slot | center anchors and wrappers in center slots | PASS | S |
| Position: right | native row and list DOM | native right slot | right anchors and wrappers in right slots | PASS | S |
| Position: combination and nesting | compare DOM and order with native reference | native slots and order preserved | mixed native/WebUI order and nested grid passed | PASS | S |
| Position: theme changes | compare DOM before/after 100 switches | slots unchanged | 18/18 checks passed both times | PASS | S |
| Button: events and variants | click and keyboard-activate four demo buttons | one native event per activation | counters 1–4, type 0; Enter and Space were each trusted clicks | PASS | D |
| Text: variants and wrapping | inspect demo at 320 and 1440 | text visible and wrapped | title, heading, body, caption and literal HTML text visible | PASS | D |
| Input: text, focus, events | enter text in four input types | values and native events | typing, focus/blur and change events observed; password not logged | PASS | D, E |
| Switch: state and events | click native switch | state changes, one native event | toggled and event reported | PASS | D, S |
| CheckBox: state and events | click checkbox | state changes, native event | unchecked and event reported | PASS | D, S |
| Option: groups and events | select two groups on one page and same-name group on second page | native group semantics | independent names remained independent; same name across pages is exclusive | PASS | D, S |
| Theme: automatic colors | computed colors and contrast test | valid automatic colors | 2,100 ratios passed across 100 palettes in doubles | PASS | U |
| Theme: individual colors | set input border, switch theme | override retained | rgb(180,60,60) retained | PASS | D |
| Theme: reset | reset input border | automatic color restored | computed border changed from override | PASS | D |
| Theme: native states | set input, selection, switches and options; change theme | values and selection retained | checked values and input selection retained | PASS | D, S, E |
| IDs: explicit 0 | create, reject duplicate, free and reuse | 0 remains valid, duplicate unchanged | native self-test passed | PASS | E, U |
| IDs: automatic | create with `#PB_Any` | native ID returned | self-test passed | PASS | E |
| IDs: failed creation | invalid flags, duplicate, simulated native failure | no registry or internal-object leak | checks passed with doubles | PASS | U |
| Lifecycle: FreeElement | free visible and previously displayed hidden elements | controls, anchors and wrappers removed | checked DOM no longer contains freed elements | PASS | S |
| Lifecycle: ID reuse | reuse ID with another type and repeat | ID and internals reusable | 50 cycles and self-test passed | PASS | S, E, U |
| Responsive: required viewports | DOM geometry at 12 widths, two screenshots | no clipping, overlaps or overflow across full UI | tested slot row in bounds and no page-content horizontal overflow; full visual/device matrix incomplete | NOT TESTED | D |
| Accessibility: keyboard and focus | focus and press Enter/Space on native and WebUI buttons | one activation, visible focus | real targets produced trusted Enter/Space clicks; host tabindex is -1 and visible focus outline appeared; disabled target was disabled | PASS | S, D |
| Regression: cards | add/swap/remove icon and click | native card event and icon preserved | CSS image changed/removed; one event shown | PASS | D |
| Regression: SVG icons | inspect card/logo URLs and rendering | original local SVGs displayed | sampled paths and 320px screenshot; full SVG variants untested | NOT TESTED | D |
| Regression: toolbar and logos | move logo ID 0 to right | only right slot displays SVG | right slot visible with local SVG | PASS | D |
| Regression: NavBar | demo responsive geometry | navigation works at all sizes | visible at 320 and 1440; exhaustive menu interactions open | NOT TESTED | D |
| Regression: page navigation | 50 push/pop cycles | correct return, no growth | 50 cycles completed; stable DOM counts | PASS | S |
| Stability: theme changes | 50 cycles between two themes | state and slot retention | 100 switches, 18/18 slot checks and tested states retained | PASS | S |
| Stability: page changes | 50 push/pop cycles | no ongoing DOM/style growth | 17 anchors, 17 wrappers, 8 keyboard targets, 6 styles and 2 page nodes before and after a 50-cycle run | PASS | S |
| Stability: element creation | 50 create/free cycles | no orphaned registered objects or DOM | native fixture reports zero errors, no temporary wrapper; internal objects checked with doubles | PASS | S, U |
| Browser console | capture during demo load, navigation and selected interactions | no relevant errors | no console errors or page exceptions in this scoped run | PASS | D |
| Network | capture demo load and selected interactions | local resources only, no failed requests | no external, failed or HTTP >=400 requests in this scoped run | PASS | D |
| Documentation: reproducible instructions | review commands and page URLs below | server, builds and tests reproducible | instructions and sources present | PASS | this file |
| Project: required test files | inspect project | sources, test server and local assets present | test sources, scripts, generated pages and SVGs present | PASS | project files |
| Additional browsers, touch, zoom and device accessibility | practical device/browser tests | required interactions work | not executed | NOT TESTED | none |
| 0.3.18 and 0.3.19 | begin only after acceptance | no premature implementation | deferred | DEFERRED | release criteria |

The native slot bug was reproduced before the fix: WebUI sections were direct
children of the row while the three native slot divs were empty. The fix uses
the native position flag on a hidden `ButtonMobile()` anchor, then the
standard DOM bridge moves the wrapper next to that anchor. Each element owns
one native anchor and one section; `FreeElement()` releases both internal
IDs. This uses the anchor's actual parent, not a guessed slot index. DOM
movement and styling are asynchronous. The extra hidden native Button has a
native click handler but no WebUI event handler; theme changes add none.

The native `ButtonMobile()` target alone still has no reliable keyboard click
handler in the installed runtime. WebUI now adds a real transparent HTML
button target inside the native host and routes it to the existing native
SpiderBasic click event; Enter and Space produced trusted native events in
Chromium. No synthetic event is sent. Direct `FreeMobile()` of a WebUI
element bypasses its registry; if an external caller reuses the ID, WebUI
cannot reliably identify ownership. Use `FreeElement()` instead.

#### Reproduce the current tests

From the WebUI directory, run the compiler commands in the 0.3.17 section
below, and additionally:

```powershell
& 'C:\Program Files (x86)\SpiderBasic\Compilers\sbcompiler.exe' tests\Slots.sb /CHECK
Set-Location 'C:\path\to\WebUI\tests'
& 'C:\Program Files (x86)\SpiderBasic\Compilers\sbcompiler.exe' Elements.sb /OUTPUT Elements.html /JAVASCRIPT elements-test.js
& 'C:\Program Files (x86)\SpiderBasic\Compilers\sbcompiler.exe' Slots.sb /OUTPUT Slots.html /JAVASCRIPT slots-test.js
```

Start `python serve_demo.py` in the WebUI directory and load:

- `http://127.0.0.1:8765/Demo.html`, then **Neue Bedienelemente öffnen**.
- `http://127.0.0.1:8765/tests/Elements.html`, then
  **Element-Selbsttest ausführen**; expected: zero errors.
- `http://127.0.0.1:8765/tests/Slots.html`; expected: **Zyklen: 0 Fehler**.
  From that page's browser developer console, load and run the local DOM test:

```javascript
const script = document.createElement('script');
script.src = '/tests/slot-dom.js';
script.onload = () => console.log(window.webuiSlotDOMTest());
document.head.appendChild(script);
```

Expect 18 passed checks and no failures, both before and after activating
**100 Theme-Wechsel**. This is a DOM structure check, not a replacement for
keyboard, visual, touch and full regression testing.

### Historical baseline — WebUI 0.3.17 before follow-up remediation

The following rows preserve the earlier 0.3.17 baseline and browser-access
blockers. They are historical and are superseded where the current 0.3.17.1
follow-up above records newer evidence.

| Requirement | Status | Evidence / remaining work |
|---|---|---|
| Native constant aliases | PASS | SpiderBasic 4.00 `/CHECK` compiled `tests\MobileConstants.sb`; compile-time assertions cover all documented MobileUI aliases, including `#ListBorder`, and native call examples compile. |
| Demo and test compiler, HTML build | PASS | `Demo.sb`, `tests\MobileConstants.sb` and `tests\Elements.sb` passed `/CHECK`; HTML builds succeeded for Demo and the element self-test. |
| Logo positions | PASS | Isolated execution of the compiled validation code accepted left 2, right 4, page/icon 0 and removal, and rejected five invalid cases without mutation. The renderer was stubbed; this is not a browser test. |
| Browser logo and menu regression | BLOCKED | Edge launch and, subsequently, access to the already-running Vivaldi browser were declined by Computer Use. Neither browser was used for this phase. The earlier 0.3.16 browser runs below predate the alias change. |
| Generic controls and registry | PASS | Isolated compiled-code tests with native test doubles exercise all six constructors, explicit ID 0, freeing and reuse, and invalid IDs/flags. This is not a native MobileUI or browser test. |
| Individual and theme colors | PASS | The isolated test checks valid/invalid individual colors and resets, 100 theme switches, and 2,100 independently calculated automatic contrast ratios across 100 deterministic palettes. It does not validate rendered CSS. |
| Scoped DOM bridge | PASS | An isolated fake-DOM test exercises page isolation, style propagation and scoped removal. This is not a browser test. |
| Native three-slot placement | FAIL | Source inspection of the compiled native runtime shows that a section wrapper is appended to the row/list-item container itself, not to its left/center/right slot; the wrapped element no longer selects the outer slot. Browser reproduction and a correct implementation are still needed before acceptance. |
| Native input, state and events | NOT TESTED | `tests\Elements.sb` and the demo compile; neither has yet been run in a browser for this phase. Native focus, keyboard, disable behavior, event counts and cross-page option groups remain open. |
| 0.3.17 demo, responsiveness and regression | BLOCKED | The integrated VS Code browser navigation was interrupted by active user input. Edge and Vivaldi access was declined. No new browser result was recorded; all widths, touch/zoom, console/network and existing regressions must still be checked. |
| Versions 0.3.18 and 0.3.19 | DEFERRED | Start only after 0.3.17 is implemented and sufficiently verified. |

Compiler and isolated-test commands from the WebUI directory:

```powershell
& 'C:\Program Files (x86)\SpiderBasic\Compilers\sbcompiler.exe' tests\MobileConstants.sb /CHECK
& 'C:\Program Files (x86)\SpiderBasic\Compilers\sbcompiler.exe' tests\Elements.sb /CHECK
& 'C:\Program Files (x86)\SpiderBasic\Compilers\sbcompiler.exe' Demo.sb /CHECK
& 'C:\Program Files (x86)\SpiderBasic\Compilers\sbcompiler.exe' Demo.sb /OUTPUT Demo.html
node tests\element-unit.js
```

For the browser self-test, compile `tests\Elements.sb` from its own directory:

```powershell
Set-Location 'C:\path\to\WebUI\tests'
& 'C:\Program Files (x86)\SpiderBasic\Compilers\sbcompiler.exe' Elements.sb /OUTPUT Elements.html /JAVASCRIPT elements-test.js
```

Start `serve_demo.py` in the WebUI directory and load
`http://127.0.0.1:8765/tests/Elements.html`, then activate
**Element-Selbsttest ausführen**. The expected status is zero errors. This
procedure is prepared, not yet executed in a browser.

The alias change is numerically incompatible with literal logo position
values from 0.3.16. Use `WebUI::#Left` and `WebUI::#Right`; menu constants
are unchanged. The phase is incomplete and is not technically accepted.

Remaining 0.3.17 work:

1. Implement correct native three-slot placement without relying on private
   SpiderBasic objects.
2. Execute the demo and self-test in a browser and validate events, states,
   ID reuse, colors, focus and responsive behavior.
3. Run the remaining existing regression and browser/device matrix, and
   document actual results before considering 0.3.18.

In the installed runtime, `TextMobile()` has no usable native attribute target
and native `FreeMobile()` does not remove its text node. The new scoped DOM
bridge handles propagation and wrapper removal without accessing private
SpiderBasic objects; its actual browser lifecycle remains unverified.

### WebUI 0.3.16 acceptance matrix — 2026-11-27

The generated `Demo.html` was served locally on port 18766 and tested in the
VS Code integrated Electron 43.8.10 / Chromium 150.0.7871.250 browser on
Windows. The browser exercised the compiled SpiderBasic application.

| Area | Result | Evidence / remaining work |
|---|---|---|
| Compiler | PASS | SpiderBasic 4.00 `/CHECK` and HTML build passed. |
| Default and theme lifecycle | PASS | Demo's `Theme-Selbsttest` reports 0 errors: default palette, automatic ID, duplicates, invalid arguments, manual/automatic values, active/default deletion protection and inactive deletion. The demo also switches themes before creating pages. |
| Inheritance and reset | PASS | Theme-specific card background affected a non-overridden card but not NavBar; individual background survived switching to dark; `#Auto` and `ResetColor()` restored inherited colors. |
| Contrast | PASS (sampled) | Independently calculated 17 text, icon, border and focus combinations plus toolbar focus for each of 11 demo palettes, including black, white, blue, green, red, yellow, pastel and manual dark/custom palettes; all 198 sampled ratios met 4.5:1 or 3:1. This is not a full WCAG audit. |
| Manual toolbar background | PASS | A manually light toolbar background produced automatically black title text. |
| Existing/hidden pages | PASS | All five page toolbar theme values changed; a hidden page showed the selected theme when navigated to. Three push/pop cycles retained theme, logos and card icon. |
| Repeated switching | PASS | 50 UI theme switches: 290 DOM elements, 15 style elements and 2529 CSS rules before and after; 50 button clicks observed, no browser errors. Listener internals were not independently enumerated. |
| Responsive sizes | PASS (measured) | At 320, 375, 600, 768, 1024 and 1440 px, no horizontal overflow in document or page content; grid columns 1, 1, 1, 2, 3, 3; navigation fixed at the first three sizes and sticky at the rest. |
| Card events and keyboard | PASS | Explicit gadget ID 0, auto ID 100012, and one event each for Enter and Space were displayed by the compiled demo. |
| SVG and logo regression | PASS (sampled) | Logo move/remove/restore and invalid input, card icon remove/restore, and navigation persistence tested. External SVGs remain original-color resources. |
| Console/network | PASS (sampled) | No console/page errors or failed HTTP responses during the recorded interaction run; no external-origin requests observed. |
| Additional browsers and touch | BLOCKED / NOT TESTED | Edge launch was approved in chat, but the Computer Use launch permission was not granted; nothing was started and no Edge test was performed. Firefox/other browsers and physical touch devices remain open. |
| Full existing test table | NOT TESTED | Grid boundaries, all hover/focus interactions, transition races and all 0.3.15 logo combinations have not been repeated exhaustively for 0.3.16. |
| All custom color combinations | NOT TESTED | Arbitrary explicit colors, all icon/background combinations and a complete accessibility audit remain open. SVGs cannot be automatically recolored for contrast. |

Detailed acceptance coverage:

| Requirement | Status | Evidence / open cases |
|---|---|---|
| All six default palette values and own neutral palette | PASS | Startup information and `Theme-Selbsttest` verify exact RGB values and automatic stored accent. |
| Explicit, automatic, duplicate, reserved and invalid theme IDs | PASS | Demo registers explicit themes; self-test checks auto allocation and rejects duplicate, zero and negative IDs. |
| One/two/mixed and complete palette parameters | PASS | Demo registers single and complete palettes; self-test checks a mixed palette and explicit accent. |
| Invalid color and primary `#Auto` | PASS (sampled) | Self-test rejects out-of-range accent and primary `#Auto`; all possible invalid parameter positions were not individually exercised. |
| Stored/resolved color and distinct error sentinel | PASS | Self-test checks raw `#Auto`, computed neutral values and unknown-theme `#ThemeError`. |
| Manual palette preservation after primary mutation | PASS | Self-test verifies manually supplied accent remains unchanged after primary mutation. |
| Active and default theme protection, inactive deletion | PASS | Self-test checks all three. |
| Inactive-theme edit leaves current rendering unchanged | NOT TESTED | Self-test edits an inactive theme, but the live rendered values were not compared at that point. |
| Automatic element roles, explicit element overrides | PASS (sampled) | Tested card background and light toolbar override; other individual element roles were not all exercised separately. |
| Card override priority, reset one/all, theme persistence | PASS | Demo controls exercised override, theme change, individual `#Auto` and all-color reset. |
| Invalid individual card color and invalid `ResetColor` | PASS (isolated); browser NOT TESTED | Compiled functions rejected invalid inputs without changing the card state or requesting a UI update; the UI update was stubbed and browser behavior remains untested. |
| Manually supplied low-contrast element colors remain unchanged | NOT TESTED | Not independently verified for every element role. |
| Hover/focus state contrast | PASS (computed sample) | The 198 ratios include regular and hover text/focus values; actual visual focus in every theme remains open. |
| Manual light toolbar and individual card background contrast | PASS (sampled) | Light toolbar produced black text; the green individual card background produced black title and body text. |
| Arbitrary custom backgrounds and SVG contrast | NOT TESTED | Explicit values and original-color SVGs are application-owned; contrast cannot be guaranteed for every background. |
| Themes before page creation, after creation and on hidden pages | PASS | Demo switches before creation; browser checked all five page values and navigated to a previously hidden page. |
| Change during open navigation or native transition | NOT TESTED | Transition race and any application-provided menu behavior remain open. |
| Focus, input state and scroll preservation during switching | NOT TESTED | Controls are not recreated; the full interactive state was not independently checked. |
| Repeated changes without DOM/CSS accumulation | PASS (sampled) | 50 changes with stable counts; listener registrations were not independently enumerated. |
| Six responsive widths, mobile/desktop navigation, cards and grid | PASS (measured) | Measurements above include page-content and document overflow. Dark theme at 320 px was also visually inspected. |
| Grid boundary cases | PASS (measured) | At 618/619/620 px the columns were 1/2/2; at 895/896/897 px they were 2/2/2 with a vertical scrollbar, changing to 3 at 911 px. |
| SVG registration, ID 0, auto ID, `#NoIcon`, move/remove and invalid logo | PASS (sampled) | Existing demo IDs and logo controls were exercised; every invalid SVG path case was not repeated. |
| Right-hand menu and all old logo permutations | NOT TESTED | 0.3.15 results below do not replace a complete 0.3.16 rerun. |
| Card mouse events, keyboard, Unicode and literal special characters | PASS (sampled) | ID 0, auto ID, Enter and Space produced expected demo event text; Unicode and literal HTML text were present. Every card hit area was not independently clicked. |
| Browser console and resource origins | PASS (sampled) | No observed errors or external requests in the interaction run; missing-file behavior was not retested. |
| Independent browsers and physical devices | BLOCKED / NOT TESTED | The Computer Use Edge launch was declined despite the chat approval; Firefox/other supported browsers and touch remain open. |
| Full accessibility/WCAG audit | NOT TESTED | Color calculations alone do not establish accessibility compliance. |

During development, two existing demo buttons overflowed at 320 px and the
desktop NavBar extended beyond a scrollbar-reduced page-content area. Both
were corrected and the widths above were rechecked. The single-color demo
SVGs now use `#767676`; its measured contrast is 3.03:1 against `#2D2D2D`
and 3.71:1 against `#E8E8E8`. Other backgrounds must be checked separately.
Theme propagation to native page containers uses the documented HTML/attribute
interfaces and a scoped standard-DOM mutation observer; its initial update
occurs asynchronously. This limitation and the color derivation are detailed
in `README.md`.

Additional isolated checks executed locally in Node.js against functions
extracted from the generated `spiderbasic.js`:

- Five neutral palette mixes matched their expected channel values. For 20,000
  deterministic color pairs (LCG seed 123456789), compiled contrast ratios
  matched an independent sRGB calculation within `1e-10`; 40,000 automatic
  contrast decisions met the 3:1 or 4.5:1 target and preserved inputs already
  meeting the target.
- With a card state map and the UI update function stubbed, all five
  `SetCardColor()` argument positions rejected both -2 and 16777216 atomically.
  Invalid `SetColor()` values, type and card ID, invalid `ResetColor()` type
  and card ID, valid black, `#Auto`, mixed values, and single/all resets were
  checked for card ID 0.

These are isolated compiled-code checks, not browser, rendering, native
runtime integration, or accessibility tests.

**Status:** implementation and the recorded checks are complete, but the
remaining acceptance checks above are open; do not treat 0.3.16 as fully
accepted.

### WebUI 0.3.15 title-logo checks

- Check left, right, and default positions with and without a menu symbol,
  including the logo and menu on the same side.
- Check ID 0, automatic IDs, reuse across pages, replace, move, remove, and
  restore; invalid page, icon, and position inputs must preserve state.
- Change a hidden page, navigate repeatedly, and change its title with a logo.
- Inspect square and rectangular multicolor SVGs at 320, 375, 600, 768, 1024,
  and 1440 px; verify centered titles, no overlaps, no clipping, and unchanged
  toolbar height. Also test a missing image, console, and network requests.
- Repeat the existing card, color, grid, navigation, and event checks.

### WebUI 0.3.15 recorded results — 2026-11-27

- `Demo.sb /CHECK` and `Demo.sb /OUTPUT Demo.html` passed with the installed
  SpiderBasic 4.00 compiler (exit code 0). Both SpiderBasic source files retain
  their UTF-8 BOM.
- The freshly built `Demo.html` was served at
  `http://127.0.0.1:18765/Demo.html` with `serve_demo.py`, and tested in the
  VS Code integrated browser: Electron 43.8.10 / Chromium 150.0.7871.250 on
  Windows. This is a browser execution, not a simulator or compilation-only
  check.
- Measured 54 toolbar cases: widths 320, 375, 600, 768, 1024 and 1440 px,
  each with menu left, menu right or no menu, and logo left, right or absent.
  The actual application API changed logos during the browser run. Toolbar
  height was 44 px, the center remained centered, no measured title, logo or
  menu bounds overlapped, and no document horizontal overflow was observed.
  Long titles were clipped with an ellipsis. Screenshots were inspected at
  375 px (long title, rectangular logo, menu left) and 320 px (long title,
  rectangular logo, menu right); colors and proportions were visible.
- Demo buttons exercised ID 0 on page 0, automatic alternative ID, replacement,
  both positions, removal and restoration. Invalid page, icon, negative icon
  and flags returned 0; the existing visible logo was unchanged.
- Updated a hidden page through the demo, then navigated to it and repeated
  three push/pop cycles. Its logo and the start-page logo persisted. Also
  changed a popped page's title and logo while hidden, then navigated back:
  both updates appeared. The installed runtime moved the original native
  page/toolbar objects through these transitions in this test.
- Card grid columns at those widths were 1, 1, 1, 2, 3 and 3, with no grid
  horizontal overflow. Tested a runtime card color change and icon removal and
  restoration, literal HTML-special-character text, and a navigation-menu
  click. Mouse activation of gadget ID 0 and the automatic card produced the
  correct native event IDs once each; Enter and Space produced one event each
  for the dynamic card.
- During the 54-case run, browser console/page-error and HTTP response
  listeners reported no errors or failed responses; observed requests were
  local, including both logos and the Unicode-named SVG.

**Open:** Repeat with Microsoft Edge and another supported browser, and on
physical touch devices; inspect all viewport/position combinations visually,
including transparency and aspect ratio beyond the inspected screenshots.
Test a missing SVG's network error, the remaining detailed card/hover/focus
and grid-boundary cases in the table, and navigation during an unfinished
native transition. The user-reported IDE test below predates 0.3.15. Until
these outstanding checks are completed, 0.3.15 is not technically released.

| Area | Procedure | Expected result |
|---|---|---|
| Syntax | Run compiler with `/CHECK` on `Demo.sb` | Exit code 0 |
| Build | Compile `Demo.sb` to `Demo.html` | Exit code 0; HTML and JS output exist |
| Viewports | Check widths 320, 375, 600, 768, 1024, 1440 px | Cards wrap; no horizontal page overflow |
| Grid boundaries | For defaults 280/3/12 and 16 px page padding, inspect viewport widths 618/619/620 and 895/896/897 | Columns change as content space allows; scrollbar width affects viewport thresholds; maximum is 3 |
| Card appearance | Inspect all six icon cards and cards without icons | 12 px rounding, expected palette, no reserved icon gap |
| Content wrapping | Inspect long description, Unicode and punctuation cards | Text wraps; no clipping or horizontal overflow |
| Text safety | Inspect `<b>`, `&`, double quotes and apostrophe in test card | Display as text; no injected element |
| Independent colors | Inspect the classes and students cards | Both retain their independent configured colors |
| Five color fields | Inspect the classes card after five `SetColor()` calls | Title, text, base, hover, and border colors are applied |
| Runtime color updates | Activate the students card after returning to the start page | Background and text CSS variables update without disturbing navigation |
| Black value | Inspect auto-ID card | `RGB(0,0,0)` remains a valid background value |
| Icon registration | Register explicit IDs 0 and 1, then use `#PB_Any` | Explicit calls return 1; automatic ID is nonnegative and may be 0 |
| Icon errors | Register a duplicate ID, negative ID, absolute path, and missing path | Duplicate/invalid inputs return `WebUI::#NoIcon`; missing files are reported by browser request |
| Path encoding | Register a temporary test SVG whose filename contains a space and an umlaut | Request URL retains the local path and encodes spaces/umlaut safely |
| Icon reuse | Use one ID on multiple cards | Each card displays the same asset |
| Card icon default | Omit Icon parameter and pass `WebUI::#NoIcon` | No image and no reserved icon padding |
| Dynamic icon | Add, swap, remove, and re-add via `SetIcon()` | Image changes while card ID, text, colors, layout, and click event remain |
| Invalid icon mutation | Call `SetIcon()` with an invalid negative or unregistered ID | Returns 0 and leaves the current icon unchanged |
| Dynamic icon colors | Set card colors, change icon, then change a color again | All configured colors remain and continue updating |
| Navigation persistence | Change an icon, navigate away, and return | The card retains the last valid icon and color state |
| SVG rendering | Inspect icon files with differing viewBox sizes and transparency | Aspect ratio is retained; transparent background remains transparent |
| Gadget IDs | Activate explicit ID 0 and the `#PB_Any` card | Each event reports its matching ID exactly once |
| Full-card activation | Click card icon, title, description, and empty area | One native event per activation |
| Keyboard | Tab to a card; use Enter and Space | Visible focus and one event per activation |
| Navigation | Activate classes, right-menu test, and return | Native navigator pushes and pops the expected templates |
| Repeated navigation | Repeat push/pop several times | No duplicate handlers or stale card events |
| Console/network | Check browser console and requests | No runtime errors; no external resource requests |

### WebUI 0.3.14 recorded results

- `Demo.sb /CHECK` and `Demo.sb /OUTPUT Demo.html` passed with SpiderBasic
  4.00 (exit code 0).
- The user reported a successful test in the SpiderBasic IDE. The individual
  interactions and browsers covered by that test were not specified.
- The HTTP browser check at `http://127.0.0.1:8766/Demo.html` returned
  `ERR_EMPTY_RESPONSE`. The 0.3.14 browser checks in the table above remain
  unverified here.

### Historical WebUI 0.3.12 results

The following results refer to the earlier version and do not establish that
the corresponding checks pass for 0.3.14.

- Compiler help and `/VERSION` checked against the installed compiler.
- After the keyboard-adapter edit, `Demo.sb /CHECK` and
  `Demo.sb /OUTPUT Demo.html` both passed with SpiderBasic 4.00 (exit code 0).
- The latest HTTP-served build rendered the six cards and local SVG data images.
  Special characters remained text, including `<b>`; no extra HTML element
  was created. Initial colors and runtime color updates were observed.
- Mouse hover changed to the configured hover color. Native navigator
  push/pop worked, and page titles and menu positions were visible.
- At viewport widths 320, 375, 600, 603, 604, 605, 610, 618, 619, 620, 768,
  895, 896, 897, 1024, and 1440 px, the grid had respectively 1, 1, 1, 1, 1,
  1, 1, 1, 2, 2, 2, 2, 3, 3, 3, and 3 columns. No horizontal overflow was
  observed. The 2-column transition is between 618 and 619 px; the 3-column
  transition is between 895 and 896 px.
- On the latest build, Tab showed a visible focus outline. Enter and Space each
  produced one card click and navigated to the details page. Repeated Space
  keydown produced one click. Three sequential native push/pop cycles each
  produced one click and completed without browser JavaScript errors.
- Browser request inspection showed no external origins, and clean keyboard
  and navigation runs produced no browser JavaScript errors. The `file://`
  attempt was invalid: local runtime paths returned HTTP 403 and
  `dojoConfig`/`require` were unavailable.
- The ID 0 and auto-ID cards were activated without browser JavaScript errors,
  but the test browser did not expose the SpiderBasic `Debug` event output, so
  their exact event-ID mapping is not independently verified here.
- Microsoft Edge, another browser, physical touch input, and event-ID mapping
  for ID 0 and `#PB_Any` remain open manual checks. Re-navigation while a native
  transition is still in progress has not been tested; allow each transition
  to finish before starting the next step.

Do not treat syntax checking alone as proof of a functioning application.
Record each browser, viewport, and interaction result here after the
HTTP-served application has been tested.
