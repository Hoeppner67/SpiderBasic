# Changelog

## 1.0.1 - CardDemo & Visual Showcase

- Added `Demo/CardDemo.sb` as an independently executable, responsive German
  showcase alongside the technical component catalog in `Demo/Demo.sb`.
- Added fixed, fictional form, calendar and chart examples; live chart-type,
  theme-color and appearance-mode selection; and a persistent shared menu and
  bottom navigation.
- Finalized the WebImage API and asynchronous availability checks in the
  public 1.0.x line without changing native SpiderBasic image functions.
- Updated the bilingual offline documentation, release metadata and package
  contents for both demos.
- Corrected PaletteGadget custom-color sizing and icon proportions, including
  when the palette is placed inside OpenField().

## 0.3.32.1 - WebImage API Finalization

- Renamed the browser-image API to `UseWebImage()`, `IsWebImage()`,
  `RemoveWebImage()` and `WebImage()`, with the distinct `#WebImage` element
  type. Native SpiderBasic image functions remain unchanged.
- Added optional asynchronous loading and decoding checks to `IsWebImage()`,
  including cached results, `#Pending`, refresh and safe cancellation.
- Updated the interactive demo, runnable example, bilingual reference and
  migration guidance.

## 0.3.32 - Browser-Based Image Management

- Replaced the native `ImageMobile()` implementation with browser image
  resources, optional native `picture` format fallback and lazy loading.
- Added `ImageFile()`, `IsWebImage()` and `FreeImage()`, image attributes and
  shared-resource lifecycle handling.
- **Breaking change:** `Image()` now accepts registered WebUI image IDs rather
  than native SpiderBasic image handles; its optional flags are last.
- Updated the interactive demo and bilingual offline reference.

## 1.0.0 - First Public Release

- First public release of the independently developed WebUI extension module
  for SpiderBasic 4.00 with native MobileUI.
- Includes responsive pages and navigation; shared state and item management;
  controls, containers, grids, tables, dialogs, notifications, calendars,
  date selection, timetables, themes, SVG/font icons, charts and chart
  statistics.
- Includes a standalone runnable module example, an interactive component
  demo, and German and English offline HTML documentation.
- Uses the WebUI Free Use License (WFUL) 1.0. The demo's Tabler Icons v3.54.0
  are separately licensed under MIT.

## 0.3.31.2 - Replacement of Demo Icons & License Finalization

- Replaced the four used demo icons with separately MIT-licensed Tabler Icons
  and included their upstream license and provenance.
- Removed editorial legal-review requirements from the WFUL texts and release
  materials without changing substantive license terms.
- Updated the offline documentation and version metadata without changing the
  public API or runtime behavior.

## 0.3.31.1 - Final Release Preparation

- Replaced the twelve demo SVGs with newly authored AI-assisted geometric
  icons and documented their provenance and remaining rights review.
- Recorded the copyright holder and contact, designated the English license
  text as authoritative, and prepared consistent release information for both
  intended distribution channels.
- Updated the offline documentation and version metadata without changing the
  public API or module behavior.

## 0.3.31 - Licensing & Publication

- Added draft English and German WebUI Free Use License 1.0 texts, allowing
  private and commercial application use while restricting standalone module
  sales by third parties.
- Documented notices, unresolved demo asset provenance and release approval
  requirements; added bilingual offline license pages and package entries.
- Updated version metadata without changing the public API or runtime behavior.

## 0.3.30.1 - Maintenance and Release Structure

- The native back-button icon now follows the active WebUI button text theme.
- Preserved the calendar reference date when changing selection mode and
  sorted a copy of multiple selected dates for chronological output.
- Rejected list container flags in `AddItem()` and fixed ComboBox appends
  after item access, preserving the existing public API.
- Added a non-browser test runner using freshly compiled JavaScript and
  parser-based function extraction; ignored generated build outputs.
- Allowed the demo server runtime root to be configured through an
  environment variable and corrected the list command documentation.
- Clear stale navigation fault state after a confirmed transition and added a
  deterministic recovery regression with repeated root-back cycles.
- Set the module and offline documentation version to 0.3.30.1 without
  changing the public API or runtime behavior.
- Separated the interactive demo and its SVG assets into `Demo/`, moved
  development sources and tools into `Source/`, and kept only the generated
  offline website in `Documentation/`.
- Added a demo guide, refreshed the user and development structure guides, and
  added an explicit public package allowlist.
- Fixed offline search loading and result links from the German and English
  reference homepages.
- Clarified WebUI's independent product identity and its relationship to
  SpiderBasic's native MobileUI functionality throughout the documentation.

## 0.3.30 - Bilingual HTML Documentation

- Added a German and English offline HTML developer guide and complete API
  reference generated from a shared structured source and the 0.3.29 module
  declaration.
- Added searchable procedure and constant indexes, parameter and return type
  details, functional-attribute and flag catalogs, practical examples,
  component previews, theme switching and print styling.
- Kept module behavior and the 0.3.29 API baseline unchanged.

## 0.3.29 - Standalone Example

- Added a compact, self-contained two-page standalone example to `WebUI.sbi`,
  protected so it runs only when the module is compiled directly.
- Added Quick Start instructions and documented the standalone example and
  interactive component catalog as separate ways to use WebUI.

## 0.3.28.3 - Chart Statistics, Reference Lines and Summaries

- Added shared statistics queries for chart data, including visible-range,
  sample and population calculations.
- Added theme-aware average, minimum, maximum and median reference lines, plus
  responsive statistics summaries and interactive demo controls.
- Prevented decorative chart axes from intercepting point selection.

## 0.3.28.2 - Pie and Donut Charts

- Added responsive SVG pie and donut charts with positive-value filtering,
  overflow-safe percentages, optional segment values and donut totals.
- Added stable automatic segment colors, per-item color overrides,
  segment-based legends, selection, accessible labels and tooltips.
- Extended the interactive chart demo and documented flags and attributes.

## 0.3.28.1 - Column and Bar Charts

- Added grouped and stacked responsive SVG column and bar charts, including
  independent positive/negative stacks, chronological time axes and optional
  value labels.
- Reused the chart's shared item and selection APIs, preserving duplicate
  points, missing values, tooltips, accessible point selection and themes.
- Added runtime controls and examples for chart type, axis, stacking, value
  labels and automatic/manual scales; documented the flags and attributes.

## 0.3.28 - Responsive Line and Area Charts

- Added reusable SVG line and area charts with category and date/time axes,
  multiple series, decimal values, automatic or manual scales and responsive
  rendering.
- Added shared item and selection management, accessible point tooltips,
  theme-aware colors, and chart lifecycle cleanup.
- Added category, irregular time-series and empty-chart examples with runtime
  controls for chart type, axes, scale, time range, markers, grid and legend.
- Corrected missing-value filtering and time-range scale calculation to honor
  unset values and interpolated points at manual time-axis boundaries.
- Fixed string-valued functional attributes so chart titles, axis labels and
  units reach the renderer.
- Aligned time-axis labels and calendar tick boundaries with SpiderBasic date
  fields so browser timezones do not shift chart values.

## 0.3.27.9 - Responsive Timetable Gadget

- Added a standalone weekly timetable with stable time-slot IDs, shared item
  management, overlapping entries and optional multi-plan support.
- Added responsive weekday selection, automatic break rows, proportional
  sizing, localized day labels, theme colors and a lifecycle-managed current
  time highlight.
- Added an interactive timetable demo and documented attributes, validation
  and time-slot removal behavior.

## 0.3.27.8 - Calendar Agenda View

- Added the responsive agenda view with configurable month or 1–366 day
  periods, optional empty days and responsive ISO week numbers.
- Reused calendar events and independent selection state, with local-day
  navigation and consistent multi-day and midnight-end presentation.
- Fixed calendar event appends after selecting an existing item so returned
  indices and selected items remain correct.
- Extended the interactive calendar demo and documentation.

## 0.3.27.7 - Calendar Week View

- Added a responsive ISO week view with shared event items, selection state,
  local navigation, seven aligned desktop day columns and a compact mobile
  layout backed by the existing day view.
- Added spanning all-day lanes, per-day timed-event overlap layout and a single
  shared local wall-clock axis across daylight-saving transitions.
- Extended the calendar demo and documented week navigation, responsive
  week-number visibility and the wall-clock treatment of missing or repeated
  local hours.

## 0.3.27.6 - Calendar Day View

- Added the responsive calendar day view with local-day navigation, a
  configurable time axis, all-day events, clipped timed events and
  side-by-side overlap columns.
- Kept day and month views on the same calendar gadget and event data, with
  theme-aware selection, keyboard focus and a lifecycle-managed current-time
  marker.
- Added a dedicated interactive day-view demo and documented its view and
  time-axis attributes.

## 0.3.27.5 - Unified Item and Selection Management

- Replaced calendar event creation with `AddItem()` and event properties with
  `SetItemAttribute()`/`GetItemAttribute()`; incomplete entries remain stored
  and hidden until a valid start date is assigned.
- Replaced selected-event and date-selection procedures with the
  `SelectedItem`, selection and count attributes; separated calendar reference
  navigation from date and event selection.
- Extended `CountItems()` to the supported file, palette, menu, navigation and
  existing item-based components.
- Updated the calendar demo, public API documentation, architecture guidance
  and focused regression checks.

## 0.3.27.4 - Calendar date selection

- Added single, range and multiple selection to the existing month calendar,
  including selection limits and shared functional attributes.
- Added selected-date queries and an interactive calendar selection demo.
- Added an optional range-selection popup to `DatePicker()` using the shared
  calendar selection model, with cancellation and a single confirmation event.

## 0.3.27.1 - CSS and Functional Attributes

- Renamed the optional CSS customization commands to `SetCSS()`, `GetCSS()`
  and `ResetCSS()`; the functional attribute commands now use
  `SetAttribute()`, `GetAttribute()`, `SetAttributeText()` and
  `GetAttributeText()`.
- Added shared page attributes for title-bar logos, menu icons, their
  positions and the page title. Registered SVG and font icons can be assigned
  without recreating the menu trigger or changing page navigation.
- Removed `SetPageTitle()` and `SetTitleBarIcon()` in favor of the shared
  functional attribute API.
- Updated the interactive navigation demo, element tests, API documentation
  and architecture guidance.

## 0.3.27 - Calendar and Shared Resource State

- Added the responsive month calendar with localized labels, ISO week numbers,
  date selection, independent month navigation and theme-aware styling.
- Added in-memory event creation, display and shared item management,
  including timed, all-day and multi-day events, colors and registered icons.
- Integrated event and date selection with the existing state, MobileUI event,
  theme, CSS attribute and element lifecycle APIs.
- Added a dedicated interactive calendar demo and documented that navigation
  is always available, so no separate `#ShowNavigation` flag is needed.
- Added standalone `Icon()` gadgets with shared `SetState()`/`GetState()`
  support for registered SVG and font resources; `Image()` now uses the same
  state API for its image resource.
- Added font-glyph registration while keeping `SetIcon()`/`GetIcon()` for
  additional SVG icons on buttons, cards and menu items.
- Deferred day, week, agenda and date-range views.

## 0.3.26.1 - Action Menus

- Added assignable action menus through `#ActionMenu`, `SetMenu()` and
  `GetMenu()`, and `GetMenuSource()` for shared-menu event handling.
- Menu items can now emit their normal event without page navigation.
- Added responsive, themed action-menu popups and an interactive demo.

## 0.3.26 - Icon Buttons and Tooltips

- Added optional registered SVG icons to `Button()`, including icon-only buttons.
- Added `SetIcon()` and `GetIcon()` for buttons, cards and menu items.
- Removed `SetCardIcon()`; migrate calls to `SetIcon()`.
- Added shared tooltips, `SetToolTip()`, `GetToolTip()` and the `#ToolTip` theme type.
- Added an interactive icon-button and tooltip demo.

## 0.3.25 - Dialogs and Notifications

- Added modal, popup and inline dialogs with preserved child state, focus
  handling, page ownership, theme colors and CSS attributes.
- Added asynchronous message requesters with native SpiderBasic aliases,
  explicit response events and reusable dialog lifecycle commands.
- Added stacked, theme-aware notifications with automatic or manual dismissal
  and navigation-aware positioning.
- Added an interactive dialog and notification catalog page.

## Current development - lifecycle cleanup

- Removed orphaned native element wrapper sections and layout markers when
  freeing elements, including during failed element creation.
- Stored and released the internal SpinBox row container with its child
  controls.
- Added lifecycle regressions for nested layout containers and repeated
  create/free cycles without changing the public API.

## Current development - Phase 2 audit follow-up

- Fixed sticky-header initialization without `ResizeObserver`, including
  tables first shown after page navigation; the fallback listener is released
  when its table is freed.
- Sampled light/dark theme behavior for palettes, shadows, Accordion, TabBar,
  tables and shared menus.
- Coalesced theme bridge mutation updates to avoid repeatedly processing every
  page during demo startup. In scoped Chromium runs, `load` fell from about
   15.9s to 0.7s; updates are applied asynchronously.
- Left application timer-ID collision and mobile/alternate-browser coverage
  explicitly unverified.

## Current development - Table demo event handling

- Restored table demo action buttons excluded by the event filter, including
  the theme switch, and restricted those actions to click events.

## Current development - Sticky header position fix

- Corrected invalid nested `:has()` selectors that left top padding above
  NavBars, allowing scrolled table rows to show through before the sticky
  header.
- Calculated the sticky inset from the scrollport padding edge and the
  actually visible top NavBar boundary; pages without a top NavBar align to
  the scrollport boundary.
- Kept the header opaque and theme-colored without adding layout spacers or
  changing table data flow.

## Current development - Sticky table header

- Added the opt-in `#StickyHeader` table flag without changing existing
  table calls.
- Kept the single real header sticky within its table, synchronized it with
  horizontal scrolling, and matched header/body column widths.
- Supported classic and `#MobileScroll` tables, including row- and
  column-oriented data, while leaving mobile card views unchanged.
- Added a sortable 20-row demo with a following element to verify the sticky
  boundary.

## Current development - Table header sizing

- Injected table styles once per page rather than once per table.
- Removed arbitrary character-level wrapping from table headers so automatic
  column sizing accounts for their intrinsic text width as well as cell data.
- Kept auto-width headers on one line in `#MobileScroll`, expanding only the
  table's internal scroll area; explicit column widths remain unchanged.
- Added a sortable demo table with long headers and short cell values.

## 0.3.24.1 - Mobile Table Views and Data Orientation

- Added row- and column-oriented records and full, compact or scrollable
  mobile views without changing the table data API.
- Added stable column sorting by property row, column selection and
  independent expandable-card state across theme and viewport changes.
- Extended the table demo with all six orientation and view combinations.

## 0.3.24 - Responsive Tables

- Added responsive tables with shared row data, dynamic columns and cells,
  single-row selection and stable, view-only numeric or alphabetical sorting.
- Added table flags for sorting, stripes and grid lines; integrated shadows,
  themes, CSS attributes, events and element cleanup.
- Added an interactive table catalog page and documented logical indices,
  responsive cards and column widths.

## 0.3.23.4 - Universal CSS Attributes

- Added optional CSSOM-based `SetAttribute()`, `GetAttribute()` and
  `ResetAttribute()` overrides, isolated from theme and default styles.
- Removed `SetMargin()`, `SetPadding()`, `SetGap()`, `SetWidth()`,
  `GetWidth()`, `SetShadow()` and `GetShadow()`; `#Shadow` remains supported.
- Preserved gap-aware responsive widths and protected component layout internals.
- Added the CSS attributes demo and updated the spacing and shadow demos.

## 0.3.23.3 - Unified Menu System

- Added a shared menu-entry API for dropdown menus and responsive navigation
  bars, with automatic page navigation and current-page highlighting.
- Replaced `AddNavBarItem()` with `AddMenuItem()`, `SetNavBarIcon()` with
  `SetTitleBarIcon()`, and `#ToolBar` with `#TitleBar`.
- Expanded the Navigation demo with left/right menu examples and theme controls.

## 0.3.23.2 - Layout and Spacing

- Restored cards to a stable icon-and-text grid and separated theme color updates
  from external layout styles, preserving icon placement when padding, width or
  colors change.
- Added centralized per-gadget layout state and runtime `SetMargin()`,
  `SetPadding()`, `SetGap()`, `SetWidth()` and `GetWidth()` commands.
- Added responsive page/container flex wrapping with gap-aware percentage
  widths, while retaining the existing CSS Grid implementation.
- Standardized page and container spacing, default gadget widths, and
  zero-native-margin behavior. Layout state remains independent of themes and
  gadget values.
- Added a dedicated interactive layout and spacing page to the component demo.
- Updated the public command reference and layout documentation.

## 0.3.23.1 - Responsive TabBar

- Made SpinBox use a single horizontal flex container instead of relying on
  the native row's center slot. Added centered editable input, CSS step
  symbols, consistent touch targets and shared icon color support.
- Deferred normalization of typed SpinBox values until focus leaves the field,
  so negative values and intermediate edits can be entered directly.
- Restored palette custom-color and reset icon controls. The custom control
  uses the native browser color chooser; reset restores the initial palette
  state without changing the application theme.
- Expanded the palette demo with separate variants and an application-owned
  theme-selection example whose reset restores the default theme.
- Restored the six fixed palette swatches, including brown, and themed the
  palette action buttons without changing the swatch colors.
- Replaced native blue TrackBar, SpinBox and ProgressBar accents with shared
  theme colors, including color overrides, focus and disabled states.
- Separated private theme roles from overlapping public color constants to
  prevent incorrect automatic color resolution.
- Added brown and green theme and display-mode controls to the numeric demo.
- Replaced the toolbar menu glyph and accordion state markers with themed CSS
  symbols. Added the UTF-8 BOM to the module so SpiderBasic reads its
  non-ASCII text correctly.
- Moved demo gadget ID ranges below SpiderBasic's debugger limit of 10000.
- Corrected desktop navigation item alignment: left-aligned text and icons
  now use the same padding, while the mobile bottom navigation stays centered.
- Rebuilt `Demo.sb` as a German interactive component catalog with grouped
  navigation cards, component pages, runtime actions, queried results and
  event counters. Added guidelines for maintaining the catalog.
- Fixed TabBar startup: native section containers are styled through a mobile
  anchor and the DOM bridge rather than `SetMobileAttribute()` on containers.
- Added `OpenTabBar()`, `OpenTab()`, `CloseTab()`, and `CloseTabBar()` using
  responsive native containers and native tab buttons.
- Added `#TabBar` and shared `GetState()`/`SetState()` index management.
- Preserved child gadget values and active tabs across theme changes.
- Added TabBar colors, icons, shadows, runtime shadow changes and demo coverage.

## 0.3.23 - Accordion and Shadow Support

- Added `OpenAccordion()` and `CloseAccordion()` with a native title button,
  native container nesting, responsive CSS and state-preserving content.
- Added `#Accordion`, `#Expanded`, and shared `GetState()`/`SetState()` state
  management. Accordion title clicks toggle state; programmatic changes do
  not dispatch synthetic user events.
- Integrated accordion colors, themes, shadows and `SetShadow()`/
  `GetShadow()` with the existing shared implementation.
- Verified the existing shadow creation flags for cards, containers, elements,
  native controls and palettes; Accordion and the listed suitable controls
  use the shared flag and runtime API.
- Added the "Accordion" demo page and documented practical browser limits.
- TabBar development remains deferred to 0.3.23.1.

## 0.3.22.2 - Internal State Organization

- Renamed element-type constants without the `Type_` prefix. `#PageElement`
  and `#ContainerElement` avoid conflicts with unchanged native aliases.
- Replaced the element-type sentinel `#AllElements` (0) with `#All` (-1);
  the old numeric sentinel is rejected.
- Reviewed application independence; application icon files and IDs remain in
  the demo, while generic themes, palette colors and German UI labels remain.
- Removed obsolete private compatibility helpers and legacy menu constants.
- Restricted navigation test probes and failure injection to test builds.
- Synchronized the command and constant reference with the public interface.
- Unified NavBar items around registered numeric icon IDs.
- Removed the application-specific `NavigationIconPath()` implementation.
- Added shared NavBar icon rendering for original, explicit and automatic icon colors.

- Added `NavigationData` and grouped all navigation runtime state in `Navigation`.
- Replaced individual navigation globals with `Navigation\Field` accesses.
- Preserved navigation initialization, state transitions, reset logic and diagnostics.
- Left unrelated maps and the existing theme, application and diagnostic globals
  unchanged because they were not duplicated navigation state.

## 0.3.22.1 - Palette Event Handling

- Removed the non-functional palette callback parameter and callback storage.
- Kept palette colors under shared `GetState()` and `SetState()` management.
- Added public `GetPaletteGadget()` to map a native palette child ID back to its owner.
- Documented native `#PB_Event_Mobile` handling through `EventMobile()` and `EventType()`.
- Updated the demo and palette example for native event handling.

## 0.3.22 - API Simplification

- Replaced gadget-specific color constants with shared color roles and element types.
- Added element-specific theme colors to `SetThemeColor()` and `GetThemeColor()`.
- Added shared `GetState()`, `SetState()`, `GetText()`, `SetText()`, and item management.
- Replaced gadget-name macros with `DatePicker()`, `TimePicker()`, `SpinBox()` and `FilePicker()`.
- Simplified palette creation and removed the public palette action getter/setter API.
- Removed redundant public combo, editor, date, time and card-color procedures.
- Updated the demo, tests, command reference and migration documentation.

## 0.3.20.2 — Card icon layout

- Restored the reserved space between card icons and text by removing the
  conflicting inline padding. Icon-less cards retain their normal padding.
- `SetIconColor()` also accepts `#Auto` to restore the SVG's original colors.
- Recorded focused compiler and Chromium checks in `TESTPLAN.md`.

## 0.3.21 — extended inputs

- Added `ComboBox()` with zero-based selection, ordinary-text items, insertion,
  removal, clearing and item count; programmatic selection is available through
  `GetComboBoxIndex()` and `SetComboBoxIndex()`.
- Added plain-text `Editor()` with row count, `#ReadOnly`, `#AutoHeight`,
  Unicode and line-break support.
- Added browser-native date and time inputs with SpiderBasic date values,
  calendar-safe conversion, seconds-since-midnight values and explicit empty
  sentinels.
- Added bounded `SpinGadget()` and browser-native `FileGadget()` with accept
  filters and `#MultiSelect`. Existing mobile IDs and change events are kept.
- Fixed native element initialization: ComboBox, Editor and Spin attributes
  are set only after their MobileUI containers close. Simplified the proxy
  selector to avoid an invalid CSS attribute-value selector.
- Updated the controls demo, README and test plan for the new APIs. The four
  SpiderBasic gadget-name collisions are exposed through module macros backed
  by compiler-visible implementation bridges.

## 0.3.20.1 — Module reference and structure

- Added a complete commented syntax reference for the 56 public procedures and
  descriptions for all 132 public constants at the start of `WebUI.sbi`.
- Grouped module structures, internal constants, globals, declarations,
  internal procedures and public procedures. The 126 procedure bodies were
  reordered without changing their contents.
- Compiler and short Chromium navigation results are recorded in
  `TESTPLAN.md`; this is a structural/documentation update only.

## 0.3.20 — Theme and Design (development)

- Added `SetIconColor()` with `#OriginalColor`; registered SVGs retain their
  original multicolor rendering by default, while optional CSS masks tint
  toolbar, card and matching registered NavBar uses.
- Added Light, Dark and System theme modes. Dark appearance is derived for
  `#Auto` roles, and System follows `prefers-color-scheme`.
- Added native `PaletteGadget()` controls for six built-in swatches, optional
  custom hex input, Auto/Reset/Mode actions, and popup presentation.
- Added `#Shadow`, `SetShadow()`, `GetShadow()` and `#ShadowColor` integration
  for containers, cards, WebUI elements and selected native controls.
- Corrected custom palette parsing to interpret six-digit input as standard
  `#RRGGBB`; invalid input leaves the current selection unchanged. Runtime
  popup/shadow commands now match numeric MobileUI IDs without constructing
  invalid CSS selectors.
- Added demo controls for tinting/restoring both a card icon and toolbar logo,
  and for toggling the palette shadow.
- `/CHECK` and HTML builds passed for `Demo.sb`, `tests\Elements.sb`,
  `tests\MobileConstants.sb` and `tests\NativeControls.sb`. Scoped Chromium
  browser and viewport results are recorded in `TESTPLAN.md`. Version 0.3.20
  remains a development stand, not a formal product release.

## 0.3.19 — development stand complete, not a product release

- Added `OpenField()` and `CloseField()` using the existing native-container
  stack. Fields support explicit IDs and `#PB_Any`, ordinary escaped labels,
  multiple controls, and nesting in containers, grids and open list items.
- Added a container-responsive 35/65 label/content layout that stacks on
  narrow fields, wraps long labels, and leaves compact controls at intrinsic
  width. Labels inherit the active theme; fields add no background or border.
- Uses the documented `ContainerMobile()` style parameter to mark native
  sections for field CSS; it does not call `SetMobileAttribute()` on native
  section containers.
- Replaced the custom high-number allocator for internal anchors and field
  content containers with native `#PB_Any` allocation, avoiding MobileUI's
  diagnostic for object numbers above 10000.
- Added the synthetic Formulare demo page with required-name validation,
  example controls, saved-value output and a theme toggle.
- Removed the embedded theme self-test and 50-cycle element-lifecycle test
  from `Demo.sb`; the existing focused test files remain unchanged.
- `Demo.sb` passed `/CHECK` and HTML build. The HTTP-served Chromium check
  passed at 320 and 1024 CSS px, including required-field feedback, saved
  input values and state retention across a visible theme change. No console,
  failed-request, HTTP or external-origin errors were captured. Nested fields
  in grids/list items were not separately exercised; see `TESTPLAN.md`.

## 0.3.18 — in progress, not accepted

- Added WebUI wrappers for native List/ListItem, TrackBar, ProgressBar, Image
  and raw Html operations.
- Added ID/flag/range validation, native-control registration and
  `FreeElement()` support. ID 0 remains valid; open list items are tracked and
  closed in nesting order.
- Added an interactive controls-page example and a focused
  `tests/NativeControls.sb` fixture.
- SpiderBasic `/CHECK` passed for Demo, Elements, MobileConstants and
  NativeControls; all four HTML builds also passed. The fixture reported zero
  self-test errors in the HTTP-served browser. Demo interactions verified
  expandable items, native list/trackbar/image events, progress state and raw
  HTML; details are in `TESTPLAN.md`.
- The 320px browser run had no horizontal overflow or captured console,
  request, HTTP or external-origin errors. Other widths/browsers and broader
  platform checks remain open; this version is not accepted.

## 0.3.17.2 — internal development snapshot, not accepted

- Kept the dark-gray default theme and the 0.3.17.2 navigation implementation.
- Added a navigator watchdog, native page-state query and controlled recovery
  for missing navigator change events. `ShowPage()` and `GoBack()` both reject
  calls while a transition or recovery is active; rejected calls are not queued.
- Added test-only navigation probes for native-failure stages, dropped change
  events, native-ID tracking and configurable watchdog timeout. These probes
  do not alter normal application behavior.
- Corrected the recovery counter so an ordinary change event does not count as
  a recovery.
- Changed missing-event recovery to wait for the watchdog query and reconcile
  the confirmed native page without replacing the active navigator.
- Fixed the final pop to the initial page by using the documented Onsen
  `ons-navigator.resetToPage()` API when one previous page remains. Its
  transition callback reports the confirmed page through the existing module
  bridge and watchdog.
- On 2026-11-28, all five relevant SpiderBasic sources passed `/CHECK` and
  HTML builds; 2,851 isolated JS checks and four HTTP-server tests passed.
  Chromium completed ten dropped-event recovery cycles with five push/back
  pairs after each (110 transitions total), with one stable navigator ID and
  no browser or network errors in that run.
- After the root-back fix, Chromium completed five balanced same-template
  push/back pairs, returned to the root with `stack=1`, then completed another
  push/back. No browser or network errors occurred in that run. Native system
  back, touch gestures, other browsers and devices remain untested; 0.3.17.2
  is not accepted.
- Added HTTP, compiler, isolated-JS and Chromium evidence to `TESTPLAN.md`.
  Remaining platform checks are open.
- The requested short Chromium follow-up intentionally dropped exactly one
  change event, waited for recovery, then completed two regular push/back
  pairs. It observed one recovery, page 1 with stack size 2, `busy=0`,
  `faulted=0`, `timer=0`, navigator ID `100041`, and one navigator before and
  after. No console, page, request, or HTTP errors were observed. This scoped
  check closes the internal development task only; it is not product acceptance.

## 0.3.17.1 — in progress, not accepted

- Injected the idempotent theme bridge into each page template, validated
  `OpenPage()` menu arguments before native creation, and freed partial native
  page objects on toolbar/title-slot creation failures.
- Fixed failed native creation checks for `#PB_Any` and explicit gadget ID 0
  in WebUI elements, cards and NavBar items; added isolated regression cases.
- Added the accessible label `Menü` to the generated toolbar menu buttons.
- Made `ShowPage()` and `GoBack()` consistently reject requests during a
  navigator transition. This changes the previous `ShowPage()` pending-request
  behavior; retry after the transition instead.
- Made `serve_demo.py` resolve SpiderBasic runtime URLs independent of path
  case and safely reject paths on incompatible drives; added four Python
  path tests.
- Current follow-up browser/compiler evidence and still-open acceptance items
  are recorded in `TESTPLAN.md`; 0.3.17.1 remains not accepted.
- Corrected native row/list-item slots by placing a hidden native Button
  anchor in the requested slot and moving the element wrapper next to it.
  Internal anchors and wrappers are freed with their registered element.
- Added native row, nested-grid and list-slot fixtures, a runtime lifecycle
  demo, event counting and a second independent option group.
- Reproduced the slot fix, 100 theme switches, 50 creation/free cycles,
  ten native back-navigation cycles and 50 documented `GoBack()` cycles in
  integrated Chromium. The element self-test now
  checks the initial native Input text after the page is displayed.
- Added a real transparent HTML button target inside each native Onsen button
  host. Enter and Space now produce trusted native SpiderBasic clicks; no
  synthetic events are emitted. Additional browser, touch and full regression
  acceptance remains open.

## 0.3.17 — in progress, not accepted

- Added direct aliases for documented SpiderBasic MobileUI constants;
  `#PB_Mobile_InSet` is exposed only as `WebUI::#ListBorder`.
- Changed `WebUI::#Left` from 1 to 2 and `#Right` from 2 to 4 to match
  SpiderBasic. Numeric logo-position arguments require migration; existing
  symbolic calls and `#Menu_Left`/`#Menu_Right` retain their meaning.
- Added compiler assertions for the aliases and native-flag call examples.
- Added native Button, Text, Input, Switch, CheckBox and Option wrappers,
  variants, element registration, individual colors, theme roles and
  `FreeElement()`. Added a demo page and focused test sources.
- Extended the scoped DOM theme bridge to handle native Text and label
  limitations without using SpiderBasic runtime internals.
- Compiler and isolated tests passed; the new controls, slot behavior and
  full regression have not completed browser acceptance. The phase is not
  complete.

## 0.3.16 — central theme management

- Added immutable neutral default and multiple runtime themes with optional
  palette colors, automatic derivation and contrast-aware element colors.
- Added theme lifecycle, stored/resolved color access, per-element theme
  overrides and `#Auto`/`ResetColor()` for individual card overrides.
- Updated pages, toolbars, navigation, cards and containers without
  recreating native controls; retained original SVG colors.
- Changed the previous blue default appearance to grayscale and neutralized
  monochrome demo SVG assets. Added interactive theme controls and self-test.
- Corrected demo-button and desktop navigation horizontal overflow.

### Validation

- SpiderBasic 4.00 syntax check and HTML build passed. Local
  Electron/Chromium browser, color-contrast and regression results and
  outstanding tests are recorded in `TESTPLAN.md`.

## 0.3.15 — SVG title logos

- Completed `SetNavBarIcon()` using the existing SVG registry, including page
  and icon ID 0, automatic IDs, validation, per-page state and logo removal.
- Added left and right native toolbar slots, proportional multicolor SVG
  backgrounds, centered/truncated titles and menu-outer layout.
- Added a rectangular multicolor alternative logo and interactive demo
  controls for visible and hidden pages, navigation and invalid inputs.
- Fixed Onsen's side-column maximum width and title overflow without a logo.

### Validation

- SpiderBasic 4.00 `/CHECK` and HTML build passed.
- The HTTP-served demo was exercised in the VS Code Electron/Chromium browser,
  including 54 toolbar layout combinations; details and outstanding checks
  are recorded in `TESTPLAN.md`. Cross-browser and device checks remain open;
  this version is not yet technically released.

## 0.3.14 — registered SVG icons

- Added independent SVG path registration with explicit or automatically
  allocated nonnegative icon IDs.
- Added `WebUI::#NoIcon`, integer icon references in `Card()`, and
  `SetCardIcon()` for safe add/swap/remove operations without recreating a
  native button.
- Replaced embedded card SVG markup with local external image resources,
  proportional scaling, and URL encoding for Unicode and spaces.
- Updated NavBar icon arguments to accept local relative SVG paths.
- Added local sample SVGs and a demo for ID zero, reuse, auto IDs, dynamic
  mutations, color preservation, and navigation.
- Documented path-only registration, asset delivery, return values, sentinel
  meanings, and the decision to preserve SVG source colors rather than use
  color-flattening CSS masks.

### Validation

- SpiderBasic syntax check and HTML build results are recorded in
  `TESTPLAN.md`.
- Browser checks that cannot be run are explicitly marked open there.

## 0.3.12 — clean implementation

- Started a clean implementation without depending on earlier WebUI source
  files.
- Added native MobileUI template pages and navigator push/pop operations.
- Added independently tracked normal-container and CSS-grid nesting.
- Rebuilt cards using escaped `HtmlMobile()` content and one native
  `ButtonMobile()` event source per card.
- Added locally embedded SVGs for classes, students, attendance, grades,
  dates, and backup.
- Added per-card CSS-variable color management for title, text, background,
  hover, and border colors.
- Added a demo for the six navigation cards, explicit gadget ID 0,
  automatically allocated IDs, Unicode, escaped punctuation, and color
  updates.
- Added API, architecture, reference, limitation, and reproducible test
  documentation.

### Validation

- SpiderBasic 4.00 syntax check: passed.
- SpiderBasic 4.00 HTML build: passed.
- Browser execution and responsive interaction checks remain open because
  the generated page's local runtime paths require an HTTP/IDE preview
  workflow; direct `file://` loading failed to load those runtime assets.
