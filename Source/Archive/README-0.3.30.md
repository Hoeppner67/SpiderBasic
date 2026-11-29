# WebUI 0.3.30

The existing working tree also contains the extended-input work previously
documented as 0.3.21: native HTML-backed selection, text editor, date, time,
integer stepper and file-input controls.
Current validation and remaining limitations are recorded in `TESTPLAN.md`.

WebUI is an independently developed extension module for SpiderBasic 4.0. It
builds responsive cards and page navigation on SpiderBasic's native MobileUI
functionality; it is not an official SpiderBasic component.

## Quick Start

Open `WebUI.sbi` in the SpiderBasic IDE and run it to launch the compact
standalone example. To compile it from PowerShell:

```powershell
Set-Location 'C:\path\to\WebUI'
& 'C:\Program Files (x86)\SpiderBasic\Compilers\sbcompiler.exe' WebUI.sbi /CHECK
& 'C:\Program Files (x86)\SpiderBasic\Compilers\sbcompiler.exe' WebUI.sbi /OUTPUT WebUIExample.html
```

In an application, include the module with `XIncludeFile "WebUI.sbi"` instead.
The standalone example is excluded when included; `Demo.sb` remains the
separate, comprehensive interactive component catalog.

## Offline bilingual HTML reference

Open `Documentation\index.html` directly in a browser and choose German or
English. The reference, search, examples, component preview, theme control and
print layout use only local relative files; no web server or internet
connection is required.

To regenerate the HTML pages and shared API manifest after changing the
module, run `python Documentation\source\build_docs.py` from this directory.
The generator uses only the Python standard library. See
`Documentation\source\README.md` for the shared source files.

## Requirements and compile

- SpiderBasic 4.0 with its native MobileUI functionality

In the SpiderBasic IDE, open `Demo.sb`. From PowerShell, compile and syntax
check it with:

```powershell
Set-Location 'C:\path\to\WebUI'
& 'C:\Program Files (x86)\SpiderBasic\Compilers\sbcompiler.exe' Demo.sb /CHECK
& 'C:\Program Files (x86)\SpiderBasic\Compilers\sbcompiler.exe' Demo.sb /OUTPUT Demo.html
Push-Location tests
& 'C:\Program Files (x86)\SpiderBasic\Compilers\sbcompiler.exe' NativeControls.sb /CHECK
& 'C:\Program Files (x86)\SpiderBasic\Compilers\sbcompiler.exe' NativeControls.sb /OUTPUT NativeControls.html
Pop-Location
```

`XIncludeFile "WebUI.sbi"` makes the module available to an application.
Keep `WebUI.sbi` and UTF-8 application sources with a UTF-8 BOM so the
SpiderBasic compiler reads non-ASCII text correctly.
`Demo.sb` shows the supported call order and public API. The `icons` directory
is part of the application assets and must be copied beside the exported HTML
file while retaining the same relative paths.
`tests\NativeControls.sb` is the focused native-control fixture.

## Automated tests

Install the JavaScript test dependency once with `npm ci`, then run
`python run_tests.py` from this directory. The runner executes the Python
tests, checks all SpiderBasic fixtures with and without the debugger, checks
a `WEBUI_TESTING` build, and compiles the demo in a temporary directory for
JavaScript syntax and isolated element checks. It returns a nonzero exit
code on failure. Set `SPIDERBASIC_COMPILER` or pass `--compiler` to select
another compiler. Browser and mobile-device checks are not automated by this
runner; see `TESTPLAN.md` for those checks. The isolated element test uses
test doubles and compiled implementation details, not a browser.

## Interactive component demo

`Demo.sb` is a German-language component catalog. Its home page groups
navigation cards under layout and navigation, controls, and design. Each card
opens a page with working examples, a short source example and a shared
result/event display; use **Start** to return to the catalog.

The pages cover containers, grids, fields, layout and spacing, navigation,
cards, accordions, TabBars, responsive tables, calendars, timetables, line,
area, column, bar, pie and donut charts, dialogs and notifications, buttons,
text and input controls,
selection controls, lists, ComboBox, date/time, numeric controls, files,
images, HTML, themes, palettes, SVG icons, shadows and CSS attributes. The
palette page separately counts palette user events
and displays queried colors as HEX and RGB; programmatic changes can be
compared with that counter. The accordion and TabBar pages let you check
that entered values survive visibility changes.

The file picker uses the browser's own file chooser. Shadow examples show
the initial `#Shadow` variants and optional CSS overrides; light and dark
appearance can be selected on that page.

The module contains generic UI defaults and currently uses German built-in
labels for palette actions and accessible control names. Application pages,
labels, icon IDs and SVG paths belong to the application, as in `Demo.sb`.
For navigation diagnostics only, define `#WEBUI_TESTING` before including the
module, as in `tests\Navigation.sb`. Normal builds omit the probe and failure
injection. `WebUIBuild` is an internal compile-time configuration namespace.
The navigation fixture includes a **Run 10 root-back cycles** regression
button that injects a stale pending fault and verifies repeated recovery.

## Public API

### Native MobileUI constant aliases

The following constants are assigned directly to the corresponding
SpiderBasic constant. Their meaning and valid combinations depend on the
native function; sharing a numeric value does not make different contexts
interchangeable.

| WebUI constant | Native constant |
|---|---|
| `#Android`, `#iOS` | `#PB_Mobile_Android`, `#PB_Mobile_iOS` |
| `#Left`, `#Center`, `#Right` | `#PB_Mobile_Left`, `#PB_Mobile_Center`, `#PB_Mobile_Right` |
| `#BackButton`, `#Icon` | `#PB_Mobile_BackButton`, `#PB_Mobile_Icon` |
| `#Search`, `#Password`, `#Numeric` | `#PB_Mobile_Search`, `#PB_Mobile_Password`, `#PB_Mobile_Numeric` |
| `#ListBorder` | `#PB_Mobile_InSet` |
| `#Header`, `#Tappable`, `#Chevron` | `#PB_Mobile_Header`, `#PB_Mobile_Tappable`, `#PB_Mobile_Chevron` |
| `#NoDivider`, `#LongDivider`, `#Expandable` | `#PB_Mobile_NoDivider`, `#PB_Mobile_LongDivider`, `#PB_Mobile_Expandable` |
| `#Container`, `#Page`, `#Template`, `#Section`, `#Row` | `#PB_Mobile_Container`, `#PB_Mobile_Page`, `#PB_Mobile_Template`, `#PB_Mobile_Section`, `#PB_Mobile_Row` |
| `#Dialog`, `#PopOver` | `#PB_Mobile_Dialog`, `#PB_Mobile_PopOver` |
| `#Push`, `#Pop`, `#Swipeable` | `#PB_Mobile_Push`, `#PB_Mobile_Pop`, `#PB_Mobile_Swipeable` |
| `#Circular`, `#Indeterminate` | `#PB_Mobile_Circular`, `#PB_Mobile_Indeterminate` |
| `#TabIcon`, `#TabActiveIcon`, `#TabLabel`, `#TabBadge` | `#PB_Mobile_TabIcon`, `#PB_Mobile_TabActiveIcon`, `#PB_Mobile_TabLabel`, `#PB_Mobile_TabBadge` |

Use the `WebUI::` prefix outside the module. There is deliberately no
`WebUI::#InSet`; use `WebUI::#ListBorder`. General SpiderBasic constants
such as `#PB_Any` are not aliased. The tab attribute constants are strings,
not numerical flags, as in SpiderBasic; the other aliases retain their native
types and context-specific meanings.

**Migration:** `WebUI::#Left` is now `2` and `WebUI::#Right` is `4`, matching
SpiderBasic 4.00. Previously they were `1` and `2`; in particular, a literal
`2` that formerly selected a right-hand logo now selects the left-hand slot.
Replace numeric logo positions with the symbolic constants.
Use `#Left` and `#Right` for both menu and logo positions.

### Dialogs, requesters and notifications

```purebasic
Result.i = WebUI::OpenDialog(Gadget.i, Title$, Flags.i = 0)
WebUI::CloseDialog()
WebUI::ShowDialog(Gadget.i)
WebUI::HideDialog(Gadget.i)
Result.i = WebUI::Message(Gadget.i, Title$, Text$, Flags.i = 0)
WebUI::Notification(Text$, Flags.i = 0, Duration.i = 3000)
```

Define an individual dialog while its page is open, close the definition and
show it after starting the application. It is initially hidden. Its children
and their state survive hiding and showing; `FreeElement()` also removes its
children. Dialogs belong to their page and do not add navigation entries.

```purebasic
WebUI::OpenDialog(#EditDialog, "Edit", WebUI::#Closable)
  WebUI::Input(#Name, "", "Name")
  WebUI::Button(#Save, "Save")
WebUI::CloseDialog()
; After WebUI::Start():
WebUI::ShowDialog(#EditDialog)
```

`#Modal` (the default), `#Popup` and `#Inline` are mutually exclusive;
conflicting or unsupported flags are rejected. `#Closable` adds a close
button and allows Escape to dismiss the topmost popup or modal dialog.
`#Shadow` is supported, and modal and popup dialogs have a shadow by default.
Modal dialogs block navigation and other interaction, trap keyboard focus and
restore the previous focus when possible. Close the current modal dialog
before showing another dialog or requester. Popup dialogs leave the page
interactive; inline dialogs occupy their definition position.

`Message()` is asynchronous: it creates and immediately shows a
requester on the current page after `Start()`. It can later be reopened with
`ShowDialog()` or hidden without an event with `HideDialog()`. A user response
posts exactly one mobile click event with the requester gadget ID; read its
value with `GetState()`. The state is `#None` before a response and is reset
to `#None` on each showing. Closing or pressing Escape yields `#Cancel`, not
a confirmation. The built-in button labels are German.

Use one of `#OK` (default), `#OKCancel`, `#YesNo` and `#YesNoCancel`, and
optionally one of `#Info`, `#Success`, `#Warning`, `#ErrorMessage` and
`#Question`. Conflicting button, message-type or presentation flags are
rejected. The following SpiderBasic 4.00 constants are accepted directly:

| WebUI alias | Native constant | Value |
|---|---|---:|
| `#OK` | `#PB_MessageRequester_Ok` | 0 |
| `#YesNo` | `#PB_MessageRequester_YesNo` | 4 |
| `#Yes` | `#PB_MessageRequester_Yes` | 6 |
| `#No` | `#PB_MessageRequester_No` | 7 |

`#OKCancel` and `#YesNoCancel` are WebUI flags; `#Cancel` has value 8.
An OK response uses `#Yes` (6). `#None` is -1 and does not collide with an
answer. The existing `#Error` (-2) retains its error meaning; use
`#ErrorMessage` for the message type.

Notifications have no gadget ID. They stack above the lower navigation bar,
close automatically after `Duration` milliseconds, and can always be closed
manually. A duration of zero keeps a notification until it is closed. Their
message-type flags are the same as for requesters.

Dialogs and requesters support the existing color and CSS attribute commands;
notifications use element-type theme colors. Use `#DialogElement`,
`#MessageRequester` and `#Notification` with `SetThemeColor()`. The existing
`#Dialog` remains the native `#PB_Mobile_Dialog` alias, whose value overlaps
another WebUI element type, so it cannot identify dialog theme colors.
Theme changes preserve dialog state and individual CSS attributes.

### Extended input controls

```purebasic
WebUI::ComboBox(#Class)
WebUI::AddItem(#Class, "5a")
WebUI::AddItem(#Class, "5b", 0)
WebUI::SetState(#Class, 1)
Index = WebUI::GetState(#Class) ; -1 means no selection

WebUI::Editor(#Notes, "", 5)
WebUI::Editor(#Summary, "Read-only example", 3, WebUI::#ReadOnly | WebUI::#AutoHeight)
Text$ = WebUI::GetText(#Notes)
WebUI::SetText(#Notes, "Updated text")

WebUI::DatePicker(#Date, Date(2015, 8, 12, 0, 0, 0))
DateValue = WebUI::GetState(#Date)
WebUI::TimePicker(#Start, 8 * 3600 + 30 * 60)
Seconds = WebUI::GetState(#Start)
WebUI::SpinBox(#Count, -20, 40, 5)
WebUI::FilePicker(#Image, "image/*")
WebUI::FilePicker(#Documents, ".pdf", WebUI::#MultiSelect)
```

`ComboBox()` stores items as ordinary text and returns a zero-based selected
index; `-1` means no selection. `AddItem()` appends by default, or
inserts at a zero-based position; `RemoveItem()`,
`ClearItems()` and `CountItems()` manage the list.
`Editor()` is a plain multi-line text area; `Rows` controls its initial height,
`#ReadOnly` prevents editing, and `#AutoHeight` follows the content. Text
values retain line breaks and Unicode.

`DatePicker()` uses the browser's date input and SpiderBasic date values.
`#None` (`-1`) represents an empty field; it is reserved and must not be
used as a date value. In particular, Unix epoch date value `0` remains valid.
Date conversion uses calendar components, not UTC timestamps.
`TimePicker()` accepts seconds since midnight in the range 0–86399; zero is
midnight and `#None` (`-1`) clears the field. `SpinBox()` starts at
its minimum and clamps numeric input to its configured range and step when
the field loses focus, allowing intermediate edits such as a minus sign.
`FilePicker()` accepts a browser `accept` filter and `#MultiSelect`; browsers
control the file chooser and do not expose local file contents through this
API. Native change events retain the WebUI gadget ID.

### Responsive tables

```purebasic
WebUI::Table(#Data, WebUI::#Sortable | WebUI::#Striped | WebUI::#Shadow)
WebUI::AddColumn(#Data, "Name", 140)
WebUI::AddColumn(#Data, "Count") ; Automatic width
WebUI::AddItem(#Data, "Alpha")
WebUI::SetItemText(#Data, 0, "10", 1)
WebUI::SetState(#Data, 0)
Selected = WebUI::GetState(#Data)
Rows = WebUI::CountItems(#Data)
Columns = WebUI::CountColumns(#Data)
Text$ = WebUI::GetItemText(#Data, 0, 1)
```

`Table()` accepts `#Sortable`, `#Striped`, `#GridLines`, `#StickyHeader` and `#Shadow`,
individually or combined. Select at most one orientation, `#MobileRows` or
`#MobileColumns`, and at most one view, `#MobileCards`, `#MobileCompact` or
`#MobileScroll`. These groups can be combined with each other and the existing
table flags. Omitting either group defaults to `#MobileRows` or `#MobileCards`,
respectively. Conflicting flags within a group reject creation and emit a
`Debug` message. Flag values are interpreted in the context of `Table()`;
some share numeric values with unrelated gadget flags and are not
interchangeable with those flags.

`AddColumn()` returns the zero-based column index or `#Error`. Its width is
`#Auto` or a positive width in CSS pixels. `RemoveColumn()` removes that
column and its cells. Add at least one column before adding rows.
`AddItem()` appends by default, or inserts at a zero-based position; its text
becomes the first cell. Table rows do not accept item flags. `SetItemText()`
and `GetItemText()` use zero-based logical row and column indices; the column
defaults to zero. Content is rendered as text, not HTML. `RemoveItem()` removes
a row, while `ClearItems()` removes rows but preserves columns. Invalid
indices are rejected; an invalid `GetItemText()` returns an empty string.

With `#MobileRows`, each row is a record. Its first cell supplies the mobile
card title and the remaining column headings and cells supply property names
and values. `GetState()` and `SetState()` use the logical row index.

With `#MobileColumns`, the first column contains property names and each
subsequent column is a record whose heading is its mobile card title.
`GetState()` and `SetState()` use the actual logical column index: the first
selectable column is 1, and column 0 is not selectable. Desktop selection
highlights the corresponding column. Removing column 0 makes the previous
column 1 the property column and clears its selection, if selected.

Clicking a record sends the normal MobileUI event for the table gadget.
`#None` denotes no selection; programmatic selection does not generate a
user event. Removing the selected record clears the selection. Inserting or
removing preceding records adjusts the index while retaining the same record.
Clearing rows retains a column-oriented selection because the columns remain.

Sortable headings toggle ascending and descending order. Row-oriented tables
sort rows by a selected column; column-oriented tables sort data columns by
a selected property row, keeping the first column fixed. If every value in
the selected sort field is a nonempty numeric value, sorting is numeric;
otherwise it is alphabetical. Equal values retain their logical order.
Sorting changes only the displayed order: row and column API indices and
selection continue to identify the same underlying data. Model and getter
updates are immediate; rendering may be deferred until the next animation
frame.

At container widths up to 34rem, `#MobileCards` shows full cards and
`#MobileCompact` shows titles with independently expandable details. Multiple
cards can remain open; expansion does not select a record or emit an event,
and survives theme and width changes. `#MobileScroll` retains the table in an
internal horizontal scroll area. Sort controls remain available in all views.
Wider containers display a semantic table; fixed-width columns can scroll
within the table instead of overflowing the page. These responsive views
require browser support for CSS container queries.
`#StickyHeader` keeps the real table header visible while the page scrolls in
classic table and `#MobileScroll` views, including row- and column-oriented
tables. The header remains bounded by its table, follows the horizontal table
scroll, and sits below a visible top navigation bar. It has no effect while
`#MobileCards` or `#MobileCompact` is displayed. The flag is opt-in; without it,
table rendering is unchanged. Sticky positioning requires browser support for
CSS `position: sticky`; browsers without `ResizeObserver` use a window-resize
fallback for hidden or newly visible tables.
Colors follow the existing theme, element-type and individual color
priorities. `SetCSS()` and `ResetCSS()` customize the outer table.
`FreeElement()` releases a table and its data.

### Shared item management

```purebasic
Item = WebUI::AddItem(Gadget.i, Text$, Position.i = -1, Flags.i = 0)
WebUI::RemoveItem(Gadget.i, Item.i)
WebUI::ClearItems(Gadget.i)
Count = WebUI::CountItems(Gadget.i)
WebUI::SetItemText(Gadget.i, Item.i, Text$, Column.i = 0)
Text$ = WebUI::GetItemText(Gadget.i, Item.i, Column.i = 0)
```

`CountItems()` reports stored logical entries for List, ComboBox, Table,
Calendar, Timetable, TabBar, Menu and NavBar; it reports selected files for FilePicker
and available swatches for PaletteGadget. Counts do not depend on visibility,
sorting or available width. Empty supported components return zero. `AddItem()`
and the matching remove, clear and text operations are implemented only where
the operation is meaningful; for example, menu entries still use
`AddMenuItem()` because they require a destination page.

### Calendar

```purebasic
GadgetID = WebUI::Calendar(Gadget.i, Flags.i = 0)
Item = WebUI::AddItem(Gadget.i, Text$, Position.i = -1, Flags.i = 0)
Result = WebUI::SetItemAttribute(Gadget.i, Item.i, Attribute$, Value.i)
Value = WebUI::GetItemAttribute(Gadget.i, Item.i, Attribute$)

WebUI::Calendar(#Calendar, WebUI::#WeekView | WebUI::#ShowWeekNumbers | WebUI::#ShowToday | WebUI::#Shadow)
Item = WebUI::AddItem(#Calendar, "Besprechung")
WebUI::SetItemAttribute(#Calendar, Item, "StartDate", Date(2026, 12, 2, 15, 30, 0))
WebUI::SetItemAttribute(#Calendar, Item, "EndDate", Date(2026, 12, 2, 16, 0, 0))
WebUI::SetItemAttribute(#Calendar, Item, "Color", RGB(40, 70, 91))
WebUI::SetItemAttribute(#Calendar, Item, "AllDay", #False)
WebUI::SetState(#Calendar, Date(2026, 12, 8, 0, 0, 0))
ReferenceDate = WebUI::GetState(#Calendar)
SelectedItem = WebUI::GetAttribute(#Calendar, "SelectedItem")
```

`#Calendar` is also the calendar element type used with theme colors.
`#MonthView` is the default view; pass `#DayView`, `#WeekView` or `#AgendaView` to create
another view. The views are mutually exclusive. `SetAttribute(Gadget, "View", ...)`
accepts one of `#MonthView`, `#DayView`, `#WeekView` or `#AgendaView` and changes the view
without recreating the gadget or changing its
reference date, selections, events, theme, colors or CSS. `GetAttribute()`
returns the current view constant. Month navigation is always available, so
there is intentionally no redundant `#ShowNavigation` flag. `#ShowWeekNumbers`
shows ISO 8601 week numbers; weeks begin on Monday. They are hidden when the
calendar container is too narrow and automatically return when space permits;
this responsive behavior does not change the configured flag. In the month
view, the hidden week-number column also takes no layout space. `#ShowToday`
highlights the current local day. `#Shadow` uses shared WebUI shadow styling.

The calendar starts with the current local day selected in single-selection
mode. For a month-view `#Calendar`, `GetState()` returns the first local day
of the displayed month; for day, week and agenda views it returns the exact local
reference day. `SetState()` accepts a valid date and navigates to the matching
month, day or week without changing date or event selection. `#None` is
invalid for a calendar reference date. Invalid values leave the previous
view unchanged. Date validation
requires year, month and day to round-trip through `Date()`, `Year()`,
`Month()` and `Day()`; `0` is accepted when SpiderBasic identifies it as a
valid date. Calendar arithmetic uses local date fields, not UTC parsing or
fixed 86,400-second increments.

Calendar selection defaults to `#SingleSelection`; `#RangeSelection` and
`#MultiSelect` enable range and multiple-day selection. These flags are
mutually exclusive. Range and multiple calendars start without a selection.
Use `SetAttribute()` and `GetAttribute()` with `SelectionMode`, `SelectionStart`,
`SelectionEnd`, `MinDate` and `MaxDate`. `CountSelections` is read-only.
`AddSelection` and `RemoveSelection` add or remove a local day in
`#MultiSelect` mode. Set `ResetSelection` to `#True` to clear all selected
days and ranges without changing the displayed month, selection mode, limits,
events, selected event, theme or CSS overrides. `SelectedDates` is read with
`GetAttributeText()` as chronologically sorted, newline-separated numeric
SpiderBasic date values. `CountSelections` counts inclusive range endpoints
using local calendar days, including across daylight-saving changes.
Changing modes preserves only the latest selected day when one exists and
does not navigate the calendar's reference date;
changing date limits trims selections to the remaining allowed days.
`SetState()` navigates the reference month or day and never replaces or clears
the selection.

### Calendar day view

The day view uses the same event items and selection state as the month and
week views.
It has local-day navigation, a full date heading, an optional ISO week number,
and a Today control. Navigation changes only the reference date. Clicking the
date heading selects that day using the configured selection mode.

The numeric functional attributes `StartHour`, `EndHour` and `TimeInterval`
configure the day timeline. Their defaults are 0, 24 and 60. `StartHour`
accepts 0–23 and must be less than `EndHour`; `EndHour` accepts 1–24 and must
be greater than `StartHour`; `TimeInterval` accepts 15, 30 or 60 minutes.
Invalid values are rejected without changing the existing configuration.
These settings can be read with `GetAttribute()` and changed with
`SetAttribute()` while any view is active.

All-day events appear above the timeline and multi-day all-day events remain
visible on each included local calendar day. Timed events are positioned and
clipped using their local start and end times. Events outside the configured
axis are omitted; stored event dates are not modified. Overlapping events use
separate columns, while non-overlapping events use the available width.
Incomplete end times receive a compact display. A theme-colored current-time
line is shown only on the current local day while within the visible axis;
its minute timer is active only while a day or week view is visible and is
released when the calendar is freed or the view changes to month or agenda view.

### Calendar week view

The week view starts on Monday and displays seven local calendar days through
Sunday. Its navigation moves by whole calendar weeks, including across month
and year boundaries. `#ShowWeekNumbers` displays the ISO week and week-year
when the container has enough room; it hides and returns responsively without
changing the flag.

Wide containers show seven aligned day columns over a shared time axis.
All-day events span their visible days in separate lanes, and timed events use
the shared overlap-column and responsive-caption logic from the day view.
Events spanning multiple days remain one item and each visible section shares
its selection state. Narrow containers switch to a compact seven-day strip
with the reference day's existing day-view timeline below it. Selecting a
weekday changes the reference date, not the configured date selection.

The shared week axis uses local wall-clock positions from 00:00 through
24:00 so each day's hour marks remain aligned. The nonexistent spring-forward
hour is an empty slot; the repeated fall-back hour uses one wall-clock slot.
Event dates and timestamps are not modified by this presentation.

### Calendar agenda view

`#AgendaView` displays the shared calendar events grouped by local day.
`AgendaDays` is a readable and writable numeric attribute: the default `0`
shows the entire reference month; `1` through `366` show that many consecutive
days starting at the reference date. Navigation moves by one month or by the
configured number of local days. Invalid values leave the setting unchanged.
`StartHour`, `EndHour` and `TimeInterval` do not filter agenda events.

```purebasic
WebUI::Calendar(#Agenda, WebUI::#AgendaView | WebUI::#ShowWeekNumbers | WebUI::#ShowEmptyDays)
WebUI::SetAttribute(#Agenda, "AgendaDays", 14)
Days = WebUI::GetAttribute(#Agenda, "AgendaDays")
```

Without `#ShowEmptyDays`, only days with events appear, or one empty-period
message when none exist. With the flag, every day is shown. Week numbers use
the ISO week-year, are omitted without `#ShowWeekNumbers` and hide responsively
when space is limited. All-day events precede timed events; timed events are
ordered by their actual start, with item order breaking ties. Multi-day events
appear on every affected day using the same item index and selection; all-day
end dates are inclusive and timed end instants are exclusive. Event tooltips
include the full dates and times. Day selection respects date limits without
filtering events or changing the reference date or selected event.

`DatePicker(Gadget, DateValue, #RangeSelection)` uses the same selection
storage and range attributes in a compact calendar popup. Its initial date
starts an incomplete range; set `SelectionEnd` to complete it programmatically.
Date pickers support `SelectionMode`, `MinDate`, `MaxDate` and read-only
`CountSelections`; `SelectionStart` and `SelectionEnd` apply in range mode.
Switching between `#SingleSelection` and `#RangeSelection` retains the latest
selected day; `#MultiSelect` is not supported. `GetState()` and `SetState()`
continue to read and set the date picker's field value. In single mode the
picker uses the normal native date input.

The popup commits after the second day and posts one mobile click event when
the selection changes. Escape or an outside click cancels an incomplete
selection without changing the previously confirmed range. Focus events remain
normal native input events. The popup follows the active theme and opens above
the field when there is insufficient space below.

`AddItem()` creates a zero-based logical event entry. It accepts `#AllDay` in
its flags; `StartDate`, `EndDate`, `Color`, `Icon` and `AllDay` are configured
with `SetItemAttribute()` and read with `GetItemAttribute()`. Attribute names
are case-insensitive. `#None` removes an optional end date or icon. End and
start dates may be configured in either order, but an invalid completed time
range is rejected without changing the prior value. An entry without a valid
start date remains stored and counted but is not displayed until configured.
Events remain stored when navigating. `#AllDay` makes the
end calendar date inclusive; for timed events an end exactly at midnight is
not shown on the following day. Events are ordered in the view with all-day
events first, then by start time and stable logical index; this visual order
does not change item indices.

Use the shared item commands to manage events: `CountItems()` counts all
entries, including unconfigured ones; `GetItemText()` and `SetItemText()` use
the event title and column zero; `RemoveItem()` deletes a zero-based event;
and `ClearItems()` removes events and the selected event without changing the
reference month or date selection. `SelectedItem`, read through
`GetAttribute()`, returns the selected event index, `#None`, or `#Error` for
an unsupported target. Deleting an event adjusts later selected indices.

Date and event selection are independent: selecting a day does not clear a
selected event, selecting an event does not change the date selection, and
`SetState()` changes only the displayed month or day. Each user selection is
delivered as the calendar's normal native MobileUI click event; programmatic
attribute and state changes do not fabricate user events. The Today control
navigates to the current month or day without changing the selected date.

Events support `#Auto` or explicit RGB colors and registered SVG icons,
including icon ID zero. `#OriginalColor`, `#Auto` and individual icon tints
follow the shared icon registry and `SetIconColor()`. Titles are rendered as
text. Month calendars show event labels, colors and icons; narrow containers
show compact markers and a selected-day event list. Day calendars show
responsive event columns with full titles available through accessible names
and tooltips. The component uses CSS
container queries, localized `Intl.DateTimeFormat` labels (document `lang`,
then browser locale), and local calendar arithmetic across month, year and
daylight-saving boundaries. `SetCSS()`, `GetCSS()` and
`ResetCSS()` customize the outer calendar without replacing its
behavior. Themes, event data, selection and the displayed month are
independent. `FreeElement()` releases the calendar and its event data; event
storage is in-memory only.

The default calendar surface hierarchy is derived from the active theme and
the effective page or parent background: the calendar frame is distinct from
the page, day cells are lighter, weekends are subtly shaded, and the narrow
selected-day event list has its own surface. `SetColor()` overrides remain
available for individual calendar colors.

### Pie, donut, column, bar, line and area charts

```purebasic
WebUI::Chart(#Chart, WebUI::#Column | WebUI::#Stacked | WebUI::#ShowValues | WebUI::#ShowGrid | WebUI::#ShowLegend)
WebUI::SetAttributeText(#Chart, "Title", "Weight")
WebUI::SetAttributeText(#Chart, "Unit", "kg")
Series = WebUI::AddSeries(#Chart, "Morning")
Item = WebUI::AddItem(#Chart, "03.01.2026 07:15")
WebUI::SetItemAttribute(#Chart, Item, "Series", Series)
WebUI::SetItemAttribute(#Chart, Item, "Date", Date(2026, 1, 3, 7, 15, 0))
WebUI::SetItemAttributeDouble(#Chart, Item, "Value", 80.4)
SelectedItem = WebUI::GetState(#Chart)
```

For segment charts, create a series and use the shared item API:

```purebasic
WebUI::Chart(#Segments, WebUI::#Donut | WebUI::#ShowLegend | WebUI::#ShowPercent | WebUI::#ShowTotal)
WebUI::SetAttributeText(#Segments, "Title", "Budget")
Series = WebUI::AddSeries(#Segments, "Annual")
Item = WebUI::AddItem(#Segments, "Research")
WebUI::SetItemAttribute(#Segments, Item, "Series", Series)
WebUI::SetItemAttributeDouble(#Segments, Item, "Value", 180)
WebUI::SetItemAttribute(#Segments, Item, "Color", RGB(142, 36, 36))
WebUI::SetAttribute(#Segments, "DonutHole", 65)
```

`Chart()` creates a responsive SVG chart. `#Line` and `#CategoryAxis` are the
defaults; `#Area`, `#Column`, `#Bar`, `#Pie`, `#Donut`, `#TimeAxis`, `#Stacked`,
`#ShowValues`, `#ShowPercent`, `#ShowTotal`, `#ShowPoints`, `#ShowGrid` and `#ShowLegend`
are optional flags. `#Column` and
`#Bar` render vertical columns or horizontal bars; `#Stacked` stacks positive
and negative values separately, while the default is grouped. The chart type,
axis type, stacking, value labels, points, grid and legend can also be changed
with `SetAttribute()` using `ChartType`, `AxisType`, `Stacked`, `ShowValues`,
`ShowPercent`, `ShowTotal`, `ShowPoints`, `ShowGrid` and `ShowLegend`.
`ChartType` also accepts `#Pie` and `#Donut` at creation or at runtime without
recreating the gadget or changing its data. Segment charts render every
complete, finite, positive-valued item belonging to a series; missing, zero and
negative values are retained but are not drawn. Negative values are excluded
from the percentage denominator and reported in a compact note. A single
positive item renders as a full circle or ring. Percentages use only the
positive values and are normalized without overflowing for large values.
`ShowValues` adds absolute values to segment labels; `ShowPercent` adds
percentages, and `ShowTotal` displays the sum in a donut hole. The donut's
`DonutHole` attribute is the hole diameter as a percentage of the chart
diameter (10–90, default 60); `PercentDecimals` accepts 0–6 (default 1).
Both are readable and writable through `SetAttribute()`. These scale and axis
settings do not affect pie or donut geometry.
`AddSeries()` returns a zero-based series index; its color defaults to
`#Auto`. Set the shared item attribute `Series` to that index. The item title
is used as its category on a category axis. A time axis additionally requires
a valid `Date` item attribute. Set its decimal `Value` with
`SetItemAttributeDouble()`; items without a series or value (or without a
valid date on the time axis) remain stored and counted but are omitted from
the drawing. Category-axis groups retain first-seen category order; time-axis
groups use chronological dates. Duplicate points remain separate. Grouped
charts reserve series slots even when values are missing, and stacked tooltips
report both the individual value and cumulative total. `ShowValues` adds
localized numeric labels where they fit.
Automatic segment colors are assigned from each stable item ID; the shared
item `Color` attribute overrides an individual segment and also accepts
`#Auto`. The segment legend, slices and rings share item selection and
accessible tooltips; selecting one sets `GetState()` and posts the standard
mobile click event once. Narrow labels that do not fit are omitted while their
full titles and values remain available through tooltips.

The chart text attributes are `Title`, `XLabel`, `YLabel` and `Unit`.
`Decimals` accepts `#Auto` or 0–15. `Minimum` and `Maximum` are optional
decimal attributes set through `SetAttributeDouble()`; both must be set and
Minimum must be less than Maximum before `AutoScale` can be disabled.
`TimeStart` and `TimeEnd` accept SpiderBasic date values and define the
visible time-axis range. `AutoTimeRange` defaults to enabled; disabling it
requires valid, increasing time bounds. The automatic range and scale use
the plotted data, including interpolated values where a time series crosses
a manually selected range. Time-axis labels use the date fields encoded by
SpiderBasic date values, independent of the browser's timezone; the active
locale controls their formatting.

`GetStatistic()` calculates statistics from the chart's stored data, without
using renderer-generated boundary points. It ignores incomplete values and
items without a valid series; time-axis statistics also require a date.
`#VisibleOnly` limits results to the active time range and, for pie or donut
charts, to the positive values that are actually drawn. It does not filter by
the numeric value-axis limits. `#Count` and `#Sum` return zero for an empty
data set; statistics that need values return NaN when unavailable. Overflowing
results, invalid requests and unsupported statistics also return NaN.

The statistic constants are `#Count`, `#Sum`, `#Minimum`, `#Maximum`,
`#Average`, `#Median`, `#Range`, `#Change`, `#PercentChange`, `#Variance` and
`#StandardDeviation`. Variance and standard deviation are population measures
by default; pass `#Sample` to use the sample denominator. Change uses the
stable display order: chronological date and item order on time axes, first
category appearance and item order on category axes, and item order for pie
and donut charts. `#Change` and `#PercentChange` are unavailable for `#All`
when multiple series contain values. Percentage change also requires a
positive first value.

```purebasic
Average = WebUI::GetStatistic(#Chart, WebUI::#Average, Series)
SampleVariance = WebUI::GetStatistic(#Chart, WebUI::#Variance, Series, WebUI::#Sample)
VisibleCount = WebUI::GetStatistic(#Chart, WebUI::#Count, WebUI::#All, WebUI::#VisibleOnly)
WebUI::SetAttribute(#Chart, "StatisticsSeries", Series)
```

`StatisticsSeries` accepts `#All` (the default) or a zero-based series index.
The selected series remains stable when another series is removed; removing
the selected series resets the attribute to `#All`. `ShowStatistics` displays
a responsive summary of the selected series or all series, including count,
average, minimum, maximum, median, range and available changes. It uses the
visible chart values. The `#ShowStatistics` creation flag enables the summary.

For line, area, column and bar charts, `ShowAverage`, `ShowMinimum`,
`ShowMaximum` and `ShowMedian` draw optional reference lines within the
visible value-axis range. Their matching `#ShowAverage`, `#ShowMinimum`,
`#ShowMaximum` and `#ShowMedian` creation flags enable the lines initially.
The lines use the active theme and distinct dash patterns, and expose their
full statistic and value through SVG tooltips. These options do not change
the underlying series, value-axis scale, point selection or chart events.

Selecting a plotted point sets the chart state and posts the normal mobile
click event. `GetState()` returns the selected logical item index or `#None`.
Tooltips and accessible names include the series, category or local date,
value and unit. `RemoveSeries()` also removes its points; `ClearSeries()`
removes all series and points, while `ClearItems()` preserves the series.
Shared item operations continue to manage point titles and attributes.
`FreeElement()` releases the chart and its renderer resources.

### Timetable

```purebasic
GadgetID = WebUI::Timetable(Gadget.i, Flags.i = 0)
Slot = WebUI::AddTimeSlot(Gadget.i, Title$, StartTime.i, EndTime.i, Flags.i = 0)
WebUI::RemoveTimeSlot(Gadget.i, Slot.i)
WebUI::ClearTimeSlots(Gadget.i)
Count = WebUI::CountTimeSlots(Gadget.i)

WebUI::Timetable(#Plan, WebUI::#ShowTimes | WebUI::#ShowBreaks | WebUI::#Shadow)
First = WebUI::AddTimeSlot(#Plan, "Block A", 28800, 31500)
Second = WebUI::AddTimeSlot(#Plan, "Block B", 31500, 34200)
Item = WebUI::AddItem(#Plan, "Work session")
WebUI::SetItemAttribute(#Plan, Item, "Weekday", 1)
WebUI::SetItemAttribute(#Plan, Item, "StartSlot", First)
WebUI::SetItemAttribute(#Plan, Item, "SlotCount", 2)
WebUI::SetAttribute(#Plan, "PlanCount", 2)
WebUI::SetAttributeText(#Plan, "PlanName:1", "Alternate")
```

`Timetable()` returns `1` for an explicit gadget ID, its assigned ID for
`#PB_Any`, or `0` on failure. `AddTimeSlot()` returns a stable, zero-based
logical slot ID; it returns `#Error` for invalid ranges, overlap or nonzero
slot flags. Times are seconds since local midnight: start is `0..86399`,
end is `1..86400`, and start must be before end. Overlapping slots are
rejected. Slots are shown in chronological order regardless of their creation
order. IDs remain stable after removal and are not reused. Removing a slot
removes only entries that reference that slot; `ClearTimeSlots()` removes all
slots and all dependent entries. `ClearItems()` instead preserves slots.

The default visible day range is Monday through Friday (ISO weekdays `1..5`).
`FirstWeekday` and `LastWeekday` accept a valid inclusive range from Monday
through Sunday; invalid or reversed values do not change the configuration.
Entries for hidden days are retained. The component has one plan by default.
`PlanCount` must remain positive and cannot be reduced below a plan containing
an entry. `ActivePlan` is a zero-based plan index. Plans share slots and
weekday configuration; entries assigned to inactive plans remain stored.
`PlanName:<index>` is the text attribute for optional plan labels, for example
`PlanName:0`. An unnamed plan is shown as `Plan 1`, `Plan 2`, etc. No
calendar-based A/B plan rotation is performed.

Create entries with the shared `AddItem()` and set their placement using
`Weekday`, `StartSlot`, and `SlotCount`. New entries are initially unplaced,
remain counted, and are displayed only when both the weekday and slot range
are valid. Weekday is `1..7` or `#None`; StartSlot is a logical slot ID or
`#None`; SlotCount defaults to `1` and must be positive. A slot range extends
through following slots in chronological order. Changing a start slot or its
count is rejected unless the complete range exists. `Color` accepts `#Auto`
or a valid RGB color; `Icon` accepts `#None` or a registered SVG/font icon;
`Plan` defaults to `0` and must be below PlanCount. All item attributes are
readable and writable through `GetItemAttribute()`/`SetItemAttribute()`.
Unrecognized or invalid values leave existing data unchanged.

The timetable uses the shared item commands: `CountItems()` counts all
entries, including unplaced and inactive-plan entries; text access uses column
zero; `ClearItems()` keeps time slots; and removing the selected item clears
the selection while later indices shift as usual. `SelectedItem` is the
logical entry index or `#None`. `GetState()`/`SetState()` read or set the
reference weekday independently of item selection. Selecting a weekday or
entry by the user raises the gadget's normal MobileUI click event; programmatic
updates do not create user events.

`#ShowTimes`, `#ShowBreaks`, `#Proportional` and `#ShowCurrent` initialize the
matching readable/writable attributes. Defaults are off. Pauses are inferred
from gaps between chronological time slots, are never items, and appear only
with `#ShowBreaks`. With `#ShowTimes`, slot and pause boundaries are shown.
Without breaks, gaps are visually compressed. Proportional rows scale with
slot duration but retain a minimum height for short slots. A current-time
highlight appears only when enabled and when the local weekday/time falls
inside a visible slot; one minute timer is active per timetable only while
slots exist and is released when disabled or the gadget is freed.

Wide containers display the configured weekday columns and a shared
chronological time axis. Overlapping entries are arranged in separate lanes;
non-overlapping entries use the full cell width. Consecutive slots are grouped
visually and split at visible pause rows. Narrow containers switch
automatically, based on the gadget's actual container width, to a weekday
strip and the selected reference day's timetable. Changing responsive mode,
the active plan, or the visible weekday range preserves all entries and the
logical selection. Weekday labels are localized; titles remain available in
tooltips when compact text is truncated. The component supports theme colors,
`SetColor()`, CSS customization, registered icons and the shared `#Shadow`
flag.

### Native controls

```purebasic
GadgetID = WebUI::Button(Gadget.i, Text$, Flags.i = 0, Icon.i = WebUI::#None)
GadgetID = WebUI::Text(Gadget.i, Text$, Flags.i = 0)
GadgetID = WebUI::Input(Gadget.i, Text$, PlaceHolder$ = "", Flags.i = 0)
GadgetID = WebUI::Switch(Gadget.i, Flags.i = 0)
GadgetID = WebUI::CheckBox(Gadget.i, Text$, Flags.i = 0)
GadgetID = WebUI::Option(Gadget.i, Text$, Group$, Flags.i = 0)
GadgetID = WebUI::List(Gadget.i, Flags.i = 0)
Result = WebUI::AddItem(Gadget.i, Text$, Position.i = -1, Flags.i = 0)
Result = WebUI::OpenListItem(ListGadget.i, Text$, Flags.i = 0)
WebUI::CloseListItem()
GadgetID = WebUI::TrackBar(Gadget.i, Minimum.i, Maximum.i, StepValue.i, Flags.i = 0)
GadgetID = WebUI::ProgressBar(Gadget.i, Flags.i = 0)
GadgetID = WebUI::Image(Gadget.i, ImageID.i, Flags.i = 0)
GadgetID = WebUI::Icon(Gadget.i, IconID.i)
WebUI::Html(Content$)
Result = WebUI::FreeElement(Gadget.i)
```

Create these inside an open WebUI page, container or grid. Explicit gadget
IDs, including zero, and `#PB_Any` are accepted. Creation returns the gadget
ID; therefore an explicit successful ID 0 and an error both return 0. First
verify that `IsMobile(0)` is false, attempt creation, then verify that
`IsMobile(0)` is true. If ID 0 was already occupied, `IsMobile(0)` alone
cannot establish success. Duplicate native or registered IDs and
invalid flags are rejected with `Debug`. `FreeElement()` returns 1 for a
registered control or card and 0 for an unknown ID.

Button variants are `#Primary` (default), `#Secondary`,
`#Outline`, and `#TextOnly`. Text variants are `#Title`,
`#Heading`, `#Body` (default), and `#Caption`. Select at most
one variant. Button also accepts native `#BackButton`; `#Icon` is rejected
because Button text is always normal text, not an icon name. Input accepts
one of `#Search`, `#Password`, and `#Numeric`. The native position aliases
`#Left`, `#Center`, and `#Right` are accepted where the native element
supports them; CheckBox and Option reject `#Center`. Only one position may
be supplied. Variants are removed before native calls; native flags retain
their original values. Native row and list-item left/center/right slot
placement is selected by a native position anchor and was checked in the
integrated Chromium browser; other browsers and devices remain unverified.

The optional `Icon` is a registered SVG ID, including `0`, or `#None`.
With empty text and an icon, the button defaults to a 44-by-44 CSS-pixel
target. With text, the icon appears on the left. `SetText()` and `SetIcon()`
update the presentation without replacing the gadget. Use a tooltip or another
accessible label for icon-only buttons.

Text, Button, Input, CheckBox and Option use the native text API;
Switch, CheckBox and Option use the native state API. Their native events
and IDs are retained without adding event handlers: Button, Switch, CheckBox
and Option use `#PB_EventType_LeftClick`, while Input supports Change,
Focus and LostFocus. Password contents are not logged by the demo.
`GetMobileState()` requires the object to be displayed. In the tested runtime,
the initial Input text was also not reliably readable before the page was
displayed; query it after display. `ShowMobile()` is documented for
dialog/popover containers, not for individual controls.

`Image()` and standalone `Icon()` gadgets use the shared primary-state
procedures. For an image, the state is its SpiderBasic image resource ID:

```purebasic
WebUI::Image(#Preview, ImageID(#FirstImage))
WebUI::SetState(#Preview, ImageID(#SecondImage))
ImageResource = WebUI::GetState(#Preview)
```

For a standalone icon, the state is its registered icon resource ID. Both
resource types can be changed without recreating the gadget; invalid IDs leave
the current assignment intact. An icon can start without an assignment using
`#None`, and `SetState(#Icon, #None)` removes it.
Option passes its group to the native implementation unchanged; identical
group names therefore retain native grouping semantics. In the tested
Chromium browser, equal names on different pages are mutually exclusive as
well; use different group names for independent page groups. Group names with
double quotes, angle brackets, ampersands or line breaks are rejected because
the installed native Option implementation inserts them into an HTML
attribute.

```purebasic
WebUI::Input(10, "", "Name")
WebUI::Switch(11)
SetMobileState(11, #True)
WebUI::SetColor(10, WebUI::#BorderColor, RGB(180, 60, 60))
WebUI::ResetColor(10, WebUI::#BorderColor)
```

Each control has a native section wrapper, a scoped marker, and an invisible
native Button anchor. SpiderBasic places the anchor in the requested native
slot; the DOM observer moves the wrapper next to it without guessing the slot
structure. This also preserves ordering among native and WebUI controls.
The observer transfers generated CSS variables from the page toolbar and
removes freed wrappers. A wrapper is needed because the installed native
`TextMobile()` does not expose a usable `SetMobileAttribute()` target or
remove its DOM node through `FreeMobile()`. The anchor is hidden and has its
own native button handler, but no WebUI event handler; it and the wrapper
use private internal mobile IDs and are freed with the element. The bridge
uses standard DOM APIs and no undocumented SpiderBasic runtime objects.
Placement, styling and wrapper removal occur asynchronously after a page is
attached. Inline JavaScript must be allowed. Use `WebUI::FreeElement()` rather than direct `FreeMobile()`
for these controls and cards. Direct freeing bypasses the registry; reusing
the ID before unregistering can leave stale state or affect the wrong mobile
object. Freeing enclosing native containers directly is likewise unsupported.
Creating WebUI controls requires an open WebUI page; it is not supported
inside an already closed page.

`List()` accepts `#ListBorder` (the native inset/border flag) and the WebUI
`#Shadow` flag, which is removed before the native call. Its
successful ID-0 return is indistinguishable from an error, so check
`IsMobile(0)` before and after the call. For lists, `AddItem()` returns 1
when the item is accepted by the wrapper, otherwise 0. Item flags are the
native `#Header`, `#Tappable`, `#Chevron`, `#NoDivider`, `#LongDivider`,
`#Container`, and `#Expandable` constants. Container/expandable items must be
created with `OpenListItem()`; with no container flag it defaults to
`#Container`. Close nested controls first, then call `CloseListItem()` for the
most recently opened item. Open-list operations are only valid while building
the same current page as the list; ordinary `AddItem()` calls can target a
registered list on another (hidden) page.

`TrackBar()` requires `Minimum < Maximum` and a positive `StepValue`; it
supports native position flags and `#Shadow`. `ProgressBar()` supports
`#Circular`, `#Indeterminate`, one position flag and `#Shadow`. `Image()`
accepts the handle returned by `ImageID()`, not the image's numeric index,
and supports native position flags and `#Shadow`. These controls retain native IDs and events; read and set their values
with `GetMobileState()` and `SetMobileState()` after they are displayed.
`FreeElement()` also frees these registered native controls, including lists.

`TrackBar()` supports `#BackColor`, `#ActiveColor`, `#InactiveColor`,
`#ThumbColor` and `#FocusColor` through `SetColor()` and `ResetColor()`.
`ProgressBar()` supports `#BackColor`, `#ActiveColor` and `#InactiveColor`.
`SpinBox()` supports `#BackColor`, `#TextColor`, `#BorderColor`,
`#ActiveColor`, `#InactiveColor`, `#HoverColor`, `#FocusColor` and
`#IconColor`; its active, inactive and hover colors also affect the step
buttons, while `#IconColor` overrides their symbol color. For these
controls, individual colors take precedence over element-specific theme
colors, then general theme colors and automatically derived defaults.
If a TrackBar has a background override but no inactive-color override, its
inactive track uses that background. Theme changes preserve control values.

`Html()` inserts its argument as raw HTML into the current native page
template. It deliberately does not escape or sanitize markup; pass only
trusted application content. It does not create a gadget ID or participate in
`FreeElement()`.

**Keyboard behavior:** before the stabilization, a focused native
`ButtonMobile()`/WebUI Button did not activate on Enter or Space. The bridge
now adds one real, transparent HTML button inside each native Onsen button
host. Enter and Space activate that native button element and produce the
existing SpiderBasic `#PB_Event_Mobile` event; no synthetic event is sent.
The host is removed from native tab sequencing, and disabled hosts disable
the real target. The adapter was checked in integrated Chromium for normal,
renamed and disabled buttons and for the native back-button variant.

Allowed individual `SetColor()`/`ResetColor()` types:

| Element | Individual color types |
|---|---|
| Button | `#BackColor`, `#TextColor`, `#BorderColor`, `#HoverColor`, `#FocusColor` |
| Text | `#TextColor` |
| Input | `#BackColor`, `#TextColor`, `#BorderColor`, `#PlaceHolderColor`, `#FocusColor` |
| Switch | `#ActiveColor`, `#InactiveColor`, `#ThumbColor`, `#FocusColor` |
| CheckBox, Option | `#ActiveColor`, `#TextColor`, `#BorderColor`, `#FocusColor` |

Individual colors override element-theme colors, which override automatic
palette derivation. `#Auto` and `ResetColor()` remove individual overrides.
Primary buttons derive their background from Primary; Secondary uses Surface;
Outline and Text are transparent by default. An explicit button background
overrides that variant default. Automatic text, focus and border colors are
checked against the effective background. Explicit colors are retained even
when low-contrast. New theme roles default to `#Auto` and require no new
`CreateTheme()` parameters.

### Themes

```purebasic
Result = WebUI::CreateTheme(Theme, Primary = 0, Accent = -1, Back = -1, Surface = -1, Text = -1, Border = -1)
Result = WebUI::FreeTheme(Theme)
Result = WebUI::IsTheme(Theme)
Result = WebUI::SetThemeColor(Theme, ColorType, Color)
Color = WebUI::GetThemeColor(Theme, ColorType, Resolved = #True)
Result = WebUI::SetTheme(Theme)
Theme = WebUI::GetTheme()
Result = WebUI::SetThemeMode(Mode)
Mode = WebUI::GetThemeMode()
Result = WebUI::ResetColor(Gadget, ColorType = WebUI::#All)
```

`CreateTheme()` accepts an explicit positive ID or `#PB_Any`. Explicit
creation returns `1`; automatic creation returns the allocated positive ID.
Failure returns `0`. Creating a theme does not activate it. `FreeTheme()`,
`SetThemeColor()`, `SetTheme()` and `ResetColor()` return `1` for success and
`0` for failure; `IsTheme()` returns `1` or `0`. Invalid arguments are
reported with `Debug`. `GetThemeColor()` returns `WebUI::#Error` (`-2`)
on error, otherwise the resolved RGB color, or the stored value including
`WebUI::#Auto` (`-1`) when `Resolved = #False`. Black (`0`) is a valid color.

`SetThemeMode()` accepts `#LightMode`, `#DarkMode` or `#SystemMode` and
returns 1 on success. `GetThemeMode()` returns the selected mode. Dark and
system appearance derive colors for roles stored as `#Auto`; explicitly
stored theme colors remain unchanged. System mode follows
`prefers-color-scheme` through a small idempotent inline bridge and a
one-second MobileUI timer; it requires inline JavaScript to be permitted.

The immutable, undeletable default theme, `WebUI::#Theme_Default` (`0`), is
active at startup. Its `Primary`, `Accent`, `Back`, `Surface`, `Text`, and
`Border` values are respectively `#000000`, `#555555`, `#F5F5F5`, `#E8E8E8`,
`#222222`, and `#B8B8B8` in light mode. An own theme created without color
parameters resolves to the same light palette. Dark mode derives a dark
palette only for roles stored as `#Auto`. Primary must be a color in
`0..16777215`; other colors may also be `#Auto`. An active theme cannot be
deleted.

```purebasic
WebUI::CreateTheme(1, RGB(64, 126, 1))
WebUI::SetTheme(1)
WebUI::SetThemeColor(1, WebUI::#BackColor, RGB(210, 225, 195), WebUI::#Card)
WebUI::SetColor(#MyCard, WebUI::#BackColor, RGB(230, 240, 220))
WebUI::ResetColor(#MyCard, WebUI::#BackColor)
WebUI::SetTheme(WebUI::#Theme_Default)
WebUI::FreeTheme(1)
```

Theme colors use the shared roles `#PrimaryColor`, `#AccentColor`,
`#SurfaceColor`, `#BackColor`, `#TextColor`, `#TitleColor`, `#BorderColor`,
`#HoverColor`, `#ActiveColor`, `#InactiveColor`, `#FocusColor`, `#IconColor`,
`#PlaceHolderColor`, `#ThumbColor` and `#ShadowColor`. The optional element
type selects a component, such as `#Card` or `#Button`; the
default `#All` selects the general role. Use the `WebUI::` prefix.
`#Auto`, `#All` and `#None` all equal `-1`, with meanings determined by the
parameter.

Element types are `#PageElement`, `#Card`, `#TitleBar`, `#Menu`, `#NavBar`, `#MenuItem`,
`#ContainerElement`, `#Button`, `#Text`, `#Input`, `#List`, `#Switch`,
`#CheckBox`, `#Option`, `#TrackBar`, `#ProgressBar`, `#Image`, `#Palette`,
`#ComboBox`, `#Editor`, `#DatePicker`, `#TimePicker`, `#SpinBox`,
`#FilePicker`, `#Accordion` and `#TabBar`. `#Page` and `#Container` remain native MobileUI aliases with
their original values and different meanings. Replace former `#Type_` names
with these element names and use `#All` instead of `#AllElements`. The old
numeric all-elements value `0` is no longer valid.

Individual card colors override element-specific theme colors, which override
automatic palette-derived colors. `SetColor()` accepts
`#Auto` to remove individual overrides; `ResetColor()` removes one or all.
Explicit colors survive theme changes, including low-contrast combinations
for which the application remains responsible. Automatic card text and
hover colors account for an individually specified card background.

#### Calculation and implementation

Stored values retain `#Auto`; resolved values are calculated on demand. For
automatic palette roles the primary RGB channels are mixed with white using
333/1000 for accent, 961/1000 for page background, 910/1000 for surface,
133/1000 for text and 722/1000 for border, rounded to the nearest channel
integer. Element roles inherit their documented palette roles; automatic
hover mixes the effective background by 80/1000 towards black for luminance
above 0.4, otherwise towards white. The toolbar border starts with a
200/1000 mix in the same direction.

Contrast uses WCAG relative sRGB luminance and `(lighter + 0.05) /
(darker + 0.05)`. Automatic text aims for 4.5:1; automatic focus, icon and
element borders aim for 3:1. If a candidate does not meet the target, the
higher-contrast black or white is used. Automatic hover text and focus colors
are calculated separately for the hover background. Explicit element or
individual colors are not corrected. This is a color check, not a claim of
complete WCAG compliance. CSS uses `Red()`, `Green()` and `Blue()` rather than
assuming the byte order of SpiderBasic RGB integers.

Theme updates do not recreate pages or gadgets. Card styles and toolbar data
attributes are updated through documented `SetMobileAttribute()`. The
installed SpiderBasic 4.00 runtime does not expose a working attribute target
for its native template/section containers, so a fixed JavaScript
`MutationObserver`, inserted into each page template through `HtmlMobile()`,
propagates the toolbar's CSS custom properties to its enclosing WebUI page.
The global guard keeps the observer idempotent when templates are loaded.
It uses standard DOM APIs, no SpiderBasic internals or external libraries;
propagation occurs at the next mutation-observer microtask. Scoped CSS colors
the page, toolbar, NavBar and WebUI containers. The bridge requires inline
JavaScript to be permitted.

### Accordion

```purebasic
Result = WebUI::OpenAccordion(#Accordion, "Allgemeine Informationen")
  WebUI::Text(#PB_Any, "Inhalt")
  WebUI::Input(#Name, "", "Name")
WebUI::CloseAccordion()

WebUI::OpenAccordion(#ExpandedAccordion, "Bereits offen", WebUI::#Expanded)
  WebUI::CheckBox(#Option, "Option")
WebUI::CloseAccordion()

WebUI::SetState(#Accordion, #True)
IsOpen = WebUI::GetState(#Accordion)
```

An accordion starts closed unless `#Expanded` is combined with `#Shadow` or
used alone. The title is one native button and the content is a persistent
native section. Closing it hides the content without recreating or resetting
its WebUI gadgets. Nested accordions and other WebUI containers are supported
by the existing container stack. `SetState()` updates the state and visibility
without sending a synthetic event. Clicking the title sends the documented
native `#PB_Event_Mobile` with `EventType()` `#PB_EventType_LeftClick`;
`GetMobileAttribute(EventMobile(), "data-webui-accordion-owner")` returns the
owning accordion gadget ID. The public state and owner attributes provide the
small event integration surface.
The title's CSS chevron indicates whether the section is open or closed and
inherits its text color.

Theme element type `#Accordion` accepts the shared `#BackColor`, `#TextColor`,
`#TitleColor`, `#BorderColor`, `#HoverColor`, `#ActiveColor`,
`#InactiveColor`, `#FocusColor`, `#IconColor` and `#ShadowColor` roles.
Use `SetColor()` and `ResetColor()` for individual overrides.

```purebasic
WebUI::SetThemeColor(#Theme, WebUI::#BackColor, RGB(230,235,240), WebUI::#Accordion)
WebUI::SetCSS(#Accordion, "box-shadow", "0 4px 12px rgba(0,0,0,0.2)")
```

### TabBar

```purebasic
If WebUI::OpenTabBar(#Tabs, WebUI::#Shadow)
  If WebUI::OpenTab("Allgemein", #IconInfo)
    WebUI::Input(#Name, "", "Name eingeben")
  WebUI::CloseTab()
  EndIf

  If WebUI::OpenTab("Notizen")
    WebUI::Editor(#Notes, "", 5)
  WebUI::CloseTab()
  EndIf
WebUI::CloseTabBar()
EndIf

WebUI::SetState(#Tabs, 1)
SelectedTab = WebUI::GetState(#Tabs)
WebUI::SetCSS(#Tabs, "box-shadow", "0 4px 12px rgba(0,0,0,0.2)")
```

Tab indexes start at zero. The first tab is selected initially. Empty TabBars return
`#None` from `GetState()`, invalid `SetState()` indexes leave the selection unchanged,
and selecting the active tab does not generate a state change.
`CountItems()` returns the number of tabs, including inactive tabs.

A tab button produces the normal `#PB_Event_Mobile` left-click event for the
application. The TabBar module updates only the selected tab and content
visibility; `SetState()` does not generate a synthetic event. The button exposes
`data-webui-tab-owner` and `data-webui-tab-index` attributes, so an application
can uniquely identify the affected TabBar and its index.

The TabBar shares `#BackColor`, `#TextColor`, `#TitleColor`, `#BorderColor`,
`#HoverColor`, `#ActiveColor`, `#InactiveColor`, `#FocusColor`, `#IconColor`
and `#ShadowColor`. Element type `#TabBar` supports element-type-specific theme
colors. Tab content containers preserve child gadget values across switches.

### Palette and shadows

```purebasic
PaletteID = WebUI::PaletteGadget(Gadget, Color = $333333, Flags = 0)
WebUI::SetCSS(Gadget, "box-shadow", "0 4px 12px rgba(0,0,0,0.2)")
WebUI::ResetCSS(Gadget, "box-shadow")
```

`PaletteGadget()` creates a native responsive color palette. The six fixed
swatches are dark blue `#28465B`, dark green `#355A30`, dark red `#8E2424`,
brown `#564229`, dark teal `#00695C` and yellow `#E7A500`, in that order.
They do not change with the theme or display mode. `#ShowNames` and
`#ShowValues` show localized names and hexadecimal values in the palette;
`#ShowValues` also enables chart data labels when used with `Chart()`.
`#Compact` tightens the layout. Optional actions are enabled with
`#AllowAuto`, `#CustomColor`, `#ShowReset` and `#ShowMode`.
`#CustomColor` adds the browser's native color chooser, initialized to the
selected color (or the current theme's primary color for `#Auto`). A committed
choice updates the palette; dismissing it without a choice leaves the state
unchanged. `#ShowReset` restores the color originally passed to
`PaletteGadget()`, including `#Auto`. Reset never changes the global theme by
itself. An application using a palette for theme selection can initialize it
with `#Auto`, apply selected colors in its event handler and call
`SetTheme(#Theme_Default)` when its state returns to `#Auto`, as in the demo.
`#Popup` adds a button that opens/closes the palette panel and `#ShowMode`
cycles the global display mode. `#Shadow` enables the palette's drop shadow.
Palette changes are read with
`GetState()`; programmatic changes use `SetState()` and do not generate mobile
events. Native user actions arrive through `#PB_Event_Mobile` and
`EventMobile()`/`EventType()`. `GetPaletteGadget(EventMobile())` resolves the
child control or palette itself to the owning palette ID. The event remains a
native child event: swatches, popup, mode and reset controls generate clicks;
the custom chooser produces a change event on selection and can also produce
focus events.
There is no dedicated palette-change event. Compare the color with the last
known value to act only on actual color changes.

```purebasic
Global PaletteID.i, LastPaletteColor.i

Procedure MobileEvents()
  Protected Palette.i, Color.i
  If EventType() = #PB_EventType_LeftClick Or EventType() = #PB_EventType_Change
    Palette = WebUI::GetPaletteGadget(EventMobile())
    If Palette = PaletteID
      Color = WebUI::GetState(Palette)
      If Color <> LastPaletteColor
        LastPaletteColor = Color
        ; Apply the selected color here.
      EndIf
    EndIf
  EndIf
EndProcedure

PaletteID = WebUI::PaletteGadget(#PB_Any, RGB(40, 70, 91))
LastPaletteColor = WebUI::GetState(PaletteID)
BindEvent(#PB_Event_Mobile, @MobileEvents())
WebUI::SetState(PaletteID, RGB(40, 70, 91))
LastPaletteColor = WebUI::GetState(PaletteID)
```

Shadow state is opt-in; the `#Shadow` creation flag is supported by `OpenContainer()`,
`Card()`, WebUI elements and `List()`, `TrackBar()`, `ProgressBar()` and
`Image()`. Shadow color is theme role `#ShadowColor`; it defaults to black.
The shadow is a CSS box shadow and does not change control state or native
event handling. An individual `box-shadow` can be set or reset at runtime.

```purebasic
PaletteID = WebUI::PaletteGadget(#PB_Any, $416991, WebUI::#Popup | WebUI::#CustomColor | WebUI::#AllowAuto | WebUI::#ShowReset | WebUI::#ShowMode)
```

### Pages and navigation

```purebasic
Result = WebUI::OpenPage(Page, Title$, ShowMenu.i = #False, MenuIcon.i = WebUI::#None)
Result = WebUI::SetAttribute(Page, "Logo", Icon.i)
Result = WebUI::SetAttribute(Page, "PositionLogo", Position.i)
Result = WebUI::SetAttribute(Page, "MenuIcon", Icon.i)
Result = WebUI::SetAttribute(Page, "PositionMenu", Position.i)
Result = WebUI::SetAttributeText(Page, "Title", Title$)
Icon.i = WebUI::GetAttribute(Page, "Logo")
Title$ = WebUI::GetAttributeText(Page, "Title")
Result = WebUI::SetIconColor(Icon.i, Color.i)
WebUI::ClosePage()
WebUI::Start(Page)
WebUI::ShowPage(Page)
WebUI::GoBack()
```

- `Page` is a unique integer page key; do not pass `#PB_Any`.
- `OpenPage()` creates a hidden native `#PB_Mobile_Template` and leaves it
  open for content creation. It returns `1` on success and `0` on failure.
- `ClosePage()` closes that template after all nested containers are closed.
- Create every page before calling `Start()`. `Start()` creates the native
  `NavigatorMobile()` for the initial page.
- `ShowPage()` pushes a known page on the native navigator. `GoBack()` pops
  the current page when there is a previous page. Both reject requests while
  a navigator transition is busy and report the condition with `Debug`;
  retry after the current transition. A watchdog checks the documented native
  page state after a missing change event and reconciles the existing
  navigator when that state is confirmed; an unconfirmed state sets the
  navigator to a fault state instead of manipulating the stack speculatively.
  The final pop to the initial page uses Onsen's documented
  `ons-navigator.resetToPage()` so the native stack is reset to that single
  remaining page; the transition callback synchronizes the confirmed page
  through the module bridge. Chromium verified the formerly failing root-back
  case after five balanced same-template push/back pairs, then another
  push/back. Ten dropped-event recovery cycles, each followed by five
  push/back pairs, were also verified. Treat 0.3.17.2 as not accepted until the
  remaining platform checks are resolved. See `TESTPLAN.md`.
- `Logo` and `MenuIcon` accept a registered SVG or font icon ID, including
  zero; `#None` removes the assignment. `GetAttribute()` returns the assigned
  resource ID regardless of resource type, or `#None` when no icon is assigned.
- `PositionLogo` accepts `#Left` or `#Right`. `PositionMenu` accepts `#Left`,
  `#Right` or `#None`; `#None` hides the menu trigger without removing its
  assignment. The existing trigger is moved rather than recreated, preserving
  its event handling and the shared menu assignment. Changing its position
  closes an open shared menu.
- `Title` is a text attribute and must be read or changed with
  `GetAttributeText()` or `SetAttributeText()`. `SetAttribute()` and
  `SetAttributeText()` return `1` on success and `0` on invalid page IDs,
  unsupported attributes or invalid values. Invalid assignments leave the
  current value unchanged. `GetAttribute()` returns `#Error` for an invalid
  page or unsupported numeric attribute; `GetAttributeText()` returns an empty
  string for an invalid page or unsupported text attribute.
- Assign attributes after `OpenPage()` succeeds, either while creating that
  page or later, including while it is not visible. Each page retains its own
  values across navigation. Page IDs and icon IDs may both be zero.
- `SetIconColor()` updates every visible registered use of that icon, including
  title-bar logos and menu triggers. RGB zero is valid; `WebUI::#Auto` (`-1`)
  selects a theme-dependent tint and `WebUI::#OriginalColor` (`-2`) restores
  an SVG's original colors or a font glyph's inherited color. SVG recoloring
  uses a local CSS mask and preserves its alpha silhouette and aspect ratio;
  no SVG is fetched from a service.
- The menu symbol stays at the outer edge when it shares a side with the logo.
  Long titles are centered and truncated with an ellipsis where necessary,
  including when no logo is displayed.
- `ShowMenu` accepts `#False`, `WebUI::#Left`, or
  `WebUI::#Right`. It selects the position of the button for the shared menu.
  The optional `MenuIcon` is a registered SVG or font icon ID, including zero;
  `#None` uses the CSS hamburger symbol. The button has the accessible label
  `Menü`. Invalid positions or icon IDs are rejected before creating the page.

```purebasic
WebUI::IconSVG(0, "icons/logo.svg")
Alternative = WebUI::IconSVG(#PB_Any, "icons/logo-alternative.svg")
FontIcon = WebUI::IconFont(#PB_Any, Chr($2605))
If WebUI::OpenPage(0, "Start", #False)
  WebUI::SetAttribute(0, "Logo", 0)
  WebUI::SetAttribute(0, "PositionLogo", WebUI::#Right)
  WebUI::SetAttribute(0, "MenuIcon", FontIcon)
  WebUI::SetAttribute(0, "PositionMenu", WebUI::#Left)
  WebUI::SetAttributeText(0, "Title", "Startseite")
  LogoID = WebUI::GetAttribute(0, "Logo")
  Title$ = WebUI::GetAttributeText(0, "Title")
  WebUI::ClosePage()
EndIf
WebUI::SetAttribute(0, "Logo", Alternative)
WebUI::SetAttribute(0, "Logo", WebUI::#None)
```

The toolbar uses two noninteractive native `ButtonMobile()` logo slots and one
reusable menu trigger created inside `ToolBarMobile()`. SVG logos use an
external image background or an in-browser CSS mask; font logos render their
registered glyph directly. `SetIconColor()` updates both resource types
without changing the page or recreating a control. A scoped CSS grid
reserves equal side columns when a logo is present. In the tested
SpiderBasic 4.00/Onsen runtime, navigator transitions move the native page
elements rather than creating replacements, so the registered mobile objects
remain usable after push/pop. The module reapplies stored page attributes after
the navigator's change event. See `TESTPLAN.md` for the tested environments
and remaining checks.

### Shared menus, action menus and responsive navigation bars

```purebasic
Result.i = WebUI::OpenMenu(MenuGadget.i, Flags.i = 0)
ItemID.i = WebUI::AddMenuItem(Gadget.i, Page.i, Title$, Icon.i = WebUI::#None)
WebUI::CloseMenu()
Result.i = WebUI::SetMenu(Gadget.i, Menu.i)
Menu.i = WebUI::GetMenu(Gadget.i)
Source.i = WebUI::GetMenuSource()

Result = WebUI::OpenNavBar(MenuGadget.i)
ItemID = WebUI::AddMenuItem(Gadget.i, Page.i, Title$, Icon.i = WebUI::#None)
WebUI::CloseNavBar()
```

Define one shared `OpenMenu()` at the top level of a page and close it with
`CloseMenu()`. All pages with a menu button use this menu. It opens below the
title bar without shifting page content, supports scrolling, and closes on
selection, outside click or Escape. `OpenNavBar()` creates a page-local bar.
Both accept entries through `AddMenuItem()`; WebUI navigates automatically and
highlights the current page, including after back navigation. Target pages may
be defined later but must exist before selecting an entry.
`CountItems()` counts the registered entries of either kind of menu.

Use `#ActionMenu` in `OpenMenu()` to define an assignable action menu without
replacing the shared title-bar menu. `SetMenu()` accepts buttons and completed
action menus, returns `#True` on success and `#False` on invalid IDs or types,
and removes an assignment when `Menu` is `#None`. `GetMenu()` returns the
assigned ID, `#None` when unassigned, or `#Error` for unsupported gadgets.
Menu ID zero is valid. Multiple buttons may share a menu. `OpenMenu()` returns
the allocated ID for `#PB_Any` or `1` for an explicit ID; `0` indicates failure.

```purebasic
If WebUI::OpenMenu(#RecordMenu, WebUI::#ActionMenu)
  WebUI::AddMenuItem(#Edit, WebUI::#None, "Bearbeiten", #Icon_Edit)
  WebUI::AddMenuItem(#Details, WebUI::#None, "Details")
  WebUI::CloseMenu()
EndIf
WebUI::Button(#Actions, "", WebUI::#Outline, #Icon_More)
WebUI::SetMenu(#Actions, #RecordMenu)
```

An item with `Page = #None` produces its ordinary gadget click event without
navigating or changing the active page. `GetMenuSource()` returns the last
button that opened an action menu, or `#None` before one has opened or after
the source or its assigned menu is freed. This small additional query is necessary because the
item's ordinary event identifies the item, not the button that opened a shared
menu. Opening the menu still emits the button's ordinary event.

The popup opens near its button, remains within the viewport, scrolls when
needed, and closes on selection, a second trigger click, outside click, Escape,
navigation, removal or freeing. Freeing a menu clears its button assignments;
freeing a button does not free shared menus or icons. Action menus also work
inside modal dialogs and follow the current theme and optional CSS attributes.

The existing menu bridge uses SpiderBasic's internal mobile object lookup to
find definitions even when the defining page is not the initial page; action
menus reuse that same lookup. Compatibility with future SpiderBasic runtime
changes is therefore not guaranteed.

Add a NavBar at the top level before other containers. Above 44rem it is sticky;
at or below 44rem it is fixed at the bottom. `Icon` is a registered numeric SVG
ID; `#None` omits it. ID zero is valid. Invalid and unregistered IDs are
rejected. The bar's horizontal bleed matches the default 16px page padding.

The older `AddNavBarItem()`, `SetNavBarIcon()` and `#ToolBar` interfaces were
replaced by `AddMenuItem()`, `SetIcon()` and `#TitleBar`. Page title-bar
resources and positions are now managed through the functional page attributes
documented above.

### Containers and grid

```purebasic
Result = WebUI::OpenContainer(#Container, Flags.i = 0)
WebUI::CloseContainer()

Result = WebUI::OpenGrid(#Grid, MinWidth.i = 280, MaxColumns.i = 3, Gap.i = 12)
WebUI::CloseGrid()

Result = WebUI::OpenField(#Field, Label$)
WebUI::CloseField()
```

- `OpenContainer()`, `OpenGrid()` and `OpenField()` create native
  `#PB_Mobile_Section` containers. Pass
  `#PB_Any` to get an automatically allocated ID; the return value is that ID.
  For an explicit ID, success is `1`.
- `OpenContainer()` accepts the opt-in `#Shadow` flag. Its shared layout has
  12px padding and a 12px gap between direct children.
- `OpenGrid()` validates `MinWidth` in 1..2000 px, `MaxColumns` in 1..12 and
  `Gap` in 0..200 px. Its CSS grid uses the available width and limits the
  number of columns without injecting dynamic style elements.
- Containers, grids, fields and list-item containers share one nesting stack.
  Close the most recently opened item with its matching close command before
  closing its parent. A page must be open while adding them.
- `OpenField()` returns `1` for an explicit ID or the allocated ID for
  `#PB_Any`; `0` indicates failure. `CloseField()` closes the field and its
  content section. Explicit ID `0` is valid when available. Fields can be used
  inside containers, grids and open list item containers, and can contain
  multiple existing native or WebUI controls.
- Fields use a 35/65 label/content grid on wide layouts and stack the label
  above the content when the field is narrower than 36rem. The layout uses a
  container query, with a viewport-width fallback. Long labels wrap and field
  content is constrained to avoid horizontal overflow. Compact controls keep
  their intrinsic width.
- The label is escaped and inserted as ordinary text. Because SpiderBasic
  4.00 does not provide a documented attribute setter for native section
  containers, the label is not automatically associated with an input. A
  field can contain multiple controls; add per-control accessible names where
  the native control API supports them.
- Fields have no separate background, border or shadow. Their label inherits
  text color from the active page/container theme; contained controls retain
  their existing theme handling. Theme changes do not recreate or reset
  controls.

```purebasic
If WebUI::OpenField(#PB_Any, "Name")
  WebUI::Input(#Name, "", "Name eingeben")
  WebUI::CloseField()
EndIf
```

The component demo shows an input inside a responsive field on its
**Container und Grid** page.

### Layout and spacing

```purebasic
Result = WebUI::SetCSS(#Gadget, "width", "50%")
Width$ = WebUI::GetCSS(#Gadget, "width")
WebUI::SetCSS(#Gadget, "margin", "8px 12px")
WebUI::SetCSS(#Layout, "gap", "16px")
WebUI::ResetCSS(#Gadget, "width")
WebUI::ResetCSS(#Gadget)
```

`SetCSS()` accepts browser-supported CSS property names and values,
including shorthands, custom variables and functions such as `calc()` and
`clamp()`. It returns false for invalid IDs, unsupported properties or values,
and protected properties without changing the current setting. `GetCSS()`
returns the CSSOM-normalized individual value, not a computed pixel value;
an empty string means no individual value. `ResetCSS()` removes one
property, or all overrides when its property argument is omitted. CSS shorthand
and longhand interactions follow CSSOM rules.

The shared defaults are 8px between page gadgets, 12px between direct
container children, 12px container padding, 16px page padding and the existing
12px grid spacing. `gap`, `row-gap` and `column-gap` apply to a page, container,
grid, field, accordion, TabBar or menu. For fields, accordions and TabBars they change
the gap between content gadgets without changing their label, header or panel
structure. Grid columns remain controlled by `OpenGrid()`'s CSS grid.

`width` accepts ordinary CSS lengths, `auto`, percentages and CSS functions.
Widths include borders and padding (`box-sizing:border-box`) and wrap when
space is insufficient. For simple percentages up to 100%, WebUI adjusts the
flex basis by the parent column gap and distributes remaining space according
to the percentages; two 50% gadgets therefore fit on one row with a gap. This
differs from standard CSS percentage sizing. Other width expressions use
ordinary CSS sizing and flex shrink.

Buttons, Text, CheckBox, Option, Switch, DatePicker, TimePicker, SpinBox,
PaletteGadget and Image default to `auto`. Input, Editor, ComboBox, TrackBar,
ProgressBar, FilePicker, List, Card, Container, Accordion, TabBar and Grid
default to 100%. The layout demo shows runtime changes, 50/50 and 25/75
examples, and queried widths.

CSS overrides have priority over individual semantic colors, element theme
colors, general theme colors and defaults. They survive theme and icon color
changes; resetting reveals the currently applicable underlying style.
Applications are responsible for contrast when overriding CSS colors.

To preserve internal structure and functionality, `display`, `position`,
insets, flex and grid properties, box sizing, overflow, transforms, animations, transitions,
pointer events and other structural properties are protected. Internal
`--webui-*` variables cannot be set. `gap` is restricted to layout containers.
Overrides affect the gadget's outer element; they do not target component
internals. Intentional sizes and margins can still cause clipping or overflow.

The former `SetMargin()`, `SetPadding()`, `SetGap()`, `SetWidth()`,
`GetWidth()`, `SetShadow()` and `GetShadow()` commands have been removed.
Use CSS properties through the attribute API; `#Shadow` remains available.

### SVG and font icon registration

```purebasic
Result = WebUI::IconSVG(#Icon, File$)
Result = WebUI::IconFont(#Icon, Glyph$, FontFamily$ = "")
GadgetID = WebUI::Icon(Gadget.i, IconID.i)
Result = WebUI::SetState(Gadget.i, IconID.i)
IconID = WebUI::GetState(Gadget.i)
```

- `WebUI::#None` has the value `-1`; for icon assignment it
  means no icon.
- Icon IDs are nonnegative and independent from page, container, menu, and
  gadget IDs. ID `0` is valid.
- `IconSVG()` accepts an explicit nonnegative ID or `#PB_Any`. The SpiderBasic
  compiler emits `#PB_Any` as `-1`; in this parameter context it requests an
  automatically allocated ID. Explicit registration returns `1`, automatic
  registration returns the new ID (possibly `0`), and errors return
  `WebUI::#None` (`-1`). Duplicate IDs are rejected without replacing the
  existing registration.
- `SetIconColor(Icon, Color)` accepts a registered icon and either an RGB
  value in `0..16777215`, `WebUI::#Auto` (`-1`), or `WebUI::#OriginalColor` (`-2`).
  `#Auto` uses theme colors; `#OriginalColor` restores the original SVG.
  The latter special value is distinct from `#None` in this context; RGB black (`0`)
  and icon ID `0` are valid.
- `File$` must be a nonempty relative `.svg` path. Absolute paths, URL
  schemes, query/fragment suffixes and `..` path segments are rejected.
  Spaces and Unicode filenames are URL-encoded. The procedure registers the
  path only; it does not check whether the file exists. The browser discovers
  a missing file when it requests the image.
- Copy each SVG file beside the exported HTML in its relative location (for
  example, `icons/classes.svg`). No external icon service is used.
- `IconFont()` registers a glyph and an optional font family in the same icon
  registry. If a family is specified, the application must load that font;
  otherwise the glyph uses the inherited font. The font family accepts
  letters, digits, spaces, hyphens and underscores.
- `Icon()` creates a standalone icon gadget that accepts either registered
  resource type, including ID `0`. Its `GetState()` result is the resource ID
  regardless of type; `#None` means no assignment and `#Error` means an
  invalid gadget. Invalid `SetState()` IDs return `#False` and retain the
  current resource. Programmatic changes do not generate user events.
- `SetIconColor()` applies to both SVG and font resources. `#OriginalColor`
  preserves SVG artwork and lets font glyphs inherit their color; `#Auto`
  uses the inherited theme text color for standalone icons.

### Cards and color

```purebasic
Result = WebUI::Card(Gadget.i, Title$, Text$, Icon.i = -1, Flags.i = 0)
Result = WebUI::SetIcon(Gadget.i, Icon.i)
Icon.i = WebUI::GetIcon(Gadget.i)
WebUI::SetColor(Gadget.i, ColorType.i, Color.i)
```

`Card()` returns the button gadget ID. With `#PB_Any`, it returns the allocated
ID; an explicit ID of `0` is supported. A `0` return can therefore indicate
an explicit-zero card or a failed creation; check the compiler/runtime log
when diagnosing that case.

The optional icon defaults to `-1` (`WebUI::#None`). Pass a registered SVG
icon ID, including `0`, to render it; an unregistered/invalid ID is reported
and the card is not created. `SetIcon()` returns `#True` on success and
`#False` on failure. It adds, replaces or removes an additional SVG icon on a
Button, Card, or menu item without recreating it; both navigation and dropdown
items are supported. Standalone `Icon()` gadgets use `SetState()` and
`GetState()` instead. A rejected ID leaves the current icon unchanged.
`GetIcon()` returns the assigned ID, `#None` if absent, or `#Error` for
unsupported or unknown gadgets. `#PB_Any` and
`#None` both have the numeric value `-1`, but mean different things in the
icon-registration and card-assignment parameter contexts.

`SetCardIcon()` was removed in 0.3.26. Replace existing calls with
`SetIcon(Gadget, Icon)`; there is no compatibility alias.

Titles and descriptions are passed as ordinary text to one native
`ButtonMobile()`; the module also sets them as `data-title` and
`data-description` attributes. CSS renders the description in a pseudo
element, while the title remains native button text. This avoids turning user
content into HTML while keeping the card keyboard-focusable and accessible
through its combined `aria-label`. The optional `#Shadow` flag enables a
theme-colored drop shadow.

SpiderBasic 4.0's `ButtonMobile()` test runtime did not synthesize click
events from Enter or Space. WebUI therefore sets a fixed `onkeydown` adapter
through `SetMobileAttribute()`; it calls the same native button's `click()`
once for Enter/Space and does not interpolate title, description, or other
user data into JavaScript.

The public color constants are:

```purebasic
WebUI::#TitleColor
WebUI::#TextColor
WebUI::#BackColor
WebUI::#HoverColor
WebUI::#BorderColor
```

`SetColor()` accepts SpiderBasic RGB values. Each card retains its own five
colors; `SetColor()` changes one property. RGB value zero is valid black.
Unknown gadget IDs and color types
are reported with `Debug` and do not alter card state.

Unspecified card colors follow the active theme. The 0.3.16 default is
neutral grayscale instead of the earlier blue palette.

### Tooltips

```purebasic
WebUI::SetToolTip(Gadget.i, Text$)
Text$ = WebUI::GetToolTip(Gadget.i)
```

Tooltips are available on registered supported gadgets; an empty text removes
the tooltip. The text is displayed as text, not HTML. A shared tooltip appears
after a short mouse hover or on keyboard focus, and is hidden on leave, blur,
Escape, navigation or removal. It uses `#ToolTip` theme colors and does not
change the layout. Icon-only buttons use their tooltip as an accessible label
when no other label is present. Text, ComboBox and Editor elements do not
currently expose a tooltip target. Touch long-press is not implemented.
Very long tooltip content is clipped to the available viewport height.

## Card architecture and event handling

Each card is a single native `ButtonMobile()`. SVG files are loaded as
external local CSS image resources, not inserted as markup. Their original
colors and transparency are preserved by default. `SetIconColor()` opts into
a CSS mask for a single-color silhouette; `#OriginalColor` restores the
original image. The mask preserves the SVG alpha and aspect ratio but
necessarily removes its multiple colors. `SetMobileAttribute()` updates the
button's module-owned style without recreating it. Static card CSS is inserted
by `HtmlMobile()` into each page template.

Handle card events in the application using `EventMobile()` and
`BindEvent(#PB_Event_Mobile, ...)`, comparing against the ID returned by
`Card()` or the explicit ID used to create it. The module separately binds
one handler for its navigation menu and navigator change events.

## References

- [SpiderBasic MobileUI overview](https://www.spiderbasic.com/documentation/mobile/index.html)
- [ButtonMobile()](https://www.spiderbasic.com/documentation/mobile/buttonmobile.html)
- [ContainerMobile()](https://www.spiderbasic.com/documentation/mobile/containermobile.html)
- [HtmlMobile()](https://www.spiderbasic.com/documentation/mobile/htmlmobile.html)
- [SetMobileAttribute()](https://www.spiderbasic.com/documentation/mobile/setmobileattribute.html)
- [URLEncoder()](https://www.spiderbasic.com/documentation/http/urlencoder.html)
- [GetMobileAttribute()](https://www.spiderbasic.com/documentation/mobile/getmobileattribute.html)
- [NavigatorMobile()](https://www.spiderbasic.com/documentation/mobile/navigatormobile.html)
- [ChangeNavigatorMobilePage()](https://www.spiderbasic.com/documentation/mobile/changenavigatormobilepage.html)
- [Onsen UI `ons-navigator.resetToPage()`](https://onsen.io/v1/reference/ons-navigator.html#method-resetToPage)
- [SpiderBasic command-line compiler](https://www.spiderbasic.com/documentation/reference/cli_compiler.html)

The module uses documented MobileUI commands and ordinary SpiderBasic string,
map, list, RGB, URL-encoding, and attribute functions. The compiler shipped
with the installation is the final authority for the installed SpiderBasic
version.

## Known limitations

- Page templates and card records live for the lifetime of the application;
  this module does not expose a page/card destruction API.
- WebUI manages one native navigator per module instance.
- Dynamic content is plain text. Rich user-authored HTML is intentionally not
  supported by `Card()`.
- The logo layout uses CSS `:has()` and requires a browser that supports it.
- Table cards use CSS container queries and striped rows use `color-mix()`;
  browsers without these features may show the desktop layout or omit stripes.
- The recorded browser checks cover the VS Code Electron/Chromium browser;
  other browsers and physical devices remain open.
- External SVGs retain their original colors and cannot be automatically
  contrasted with every possible custom background. Supply appropriate
  assets when their contrast is insufficient.
