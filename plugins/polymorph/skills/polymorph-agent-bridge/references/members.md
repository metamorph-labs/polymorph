# How the members read and act

The last section lists every member an agent can see, with its `agent:` segment. This file
says what the names mean where a caller can go wrong. The JSON answer of `component` gives each
one's type:

```sh
npx -y @metamorph-labs/polymorph@1.0.26 component LineChart --framework <framework> --json
```

## What holds for every member

- **A choice** is `{ id, label }`, with `disabled: true` on one a person cannot pick and
  `destructive: true` on one that waits for a person. An action that takes `id` names one
  choice, and one that takes `ids` names the whole set. A repeated id takes ` (2)` after it.
- **The application owns a controlled value.** A member whose value the application holds changes
  when the application passes the new value back. Until it does, a step succeeds with an empty
  `changed`.
- **A press is a person's press.** An action that presses a link takes the path a person's click
  takes: `onNavigate` routes it, or the browser leaves the page, and the step may never return.
- **A refusal is a `failed` step** with the member's reason: a read-only field refuses
  `fill`, and a `Dialog` that is not dismissible refuses
  `close`.

## What an id names

A member drawn from a list the application passes names each choice by a field of the entry. The
text answer of `npx -y @metamorph-labs/polymorph@1.0.26 component <Name> --framework <framework>` prints that entry's fields under
Types.

| Member | `choose` takes | Each id is |
| --- | --- | --- |
| `Select` | one id | the `value` of an entry of `options`, a `SelectOption` |
| `Combobox` | one id | the `value` of an entry of `options`, a `ComboboxOption` |
| `MultiSelect` | the whole set of ids | the `value` of an entry of `options`, a `MultiSelectOption` |
| `TreeSelect` | one id | the `id` of an entry of `items`, a `TreeItem` |
| `RadioGroup` | one id | the `value` of an entry of `options`, a `RadioOption` |
| `CheckboxGroup` | the whole set of ids | the `value` of an entry of `options`, a `CheckboxGroupOption` |
| `SegmentedControl` | one id | the `value` of an entry of `options`, a `SegmentedControlOption` |
| `ChoiceCard` | the whole set of ids | the `value` of an entry of `options`, a `ChoiceCardOption` |
| `Tabs` | one id | the `value` of an entry of `tabs`, a `TabDescriptor` |

- `Select` and `TreeSelect` with `emptyOption` list the empty choice as `''`.
- An entry with `disabled: true` is listed with that flag, and a step that names it answers
  `invalid-value`.
- Another member names its choices as it says below, such as a `Menu` entry by its label.

## Fields

- `Input`, `Textarea` and `SearchInput`: `fill`
  writes the whole value, as typing it does, and `clear` empties it. Their
  value is read, whatever the field holds: only `PasswordInput`, `OTPInput` and a
  password field keep a value secret.
- `NumberInput`: `set` commits a number held within
  its bounds, and `clear` commits `null`.
- `Slider`: `set` moves the first thumb and
  `set-high` the second of a range.
- A field that holds formatted text takes the form its own `value`
  shows, and refuses another form with the reason. `DatePicker` takes `2026-07-15`, or
  `2026-07-15T09:30:00` at a time granularity. `DateRangePicker` takes
  `2026-06-01/2026-06-14`. `TimeInput` takes `09:30:00`. `PhoneInput` takes a
  number with its `+` code or the national number, and reads the E.164 value.
- `FormField` declares nothing. Its label names the control, and its hint and its error are
  the control's `description`, which an agent reads after a fill.
- `PasswordInput` and `OTPInput` run nothing. A person types a secret.
- `FileUpload` runs `remove` and
  `retry` on the `rows` ids, and adds
  no file: a file is on the person's disk.

## Choices

- A choice made while a list is closed needs no `open` first.
- `Combobox`: `choose` picks among every option the
  application passed, not only those the typed text leaves, and
  `fill` types the query, which the application hears as typing.
- `MultiSelect`: `choose` sets the whole selection, and
  `[]` clears it.
- `SplitButton`, `Toolbar`, `Menu`, `ContextMenu`, `Menubar` and `List`: `choose` runs an entry by its id, without opening the menu. The id is the entry's
  label, after each enclosing submenu's label and, on a `Menubar`, its menu's title, joined
  by ` / ` (`Move to / Billing`, `File / Save`). A `danger` entry waits for a person.

## Overlays and disclosure

- A closed `Dialog`, `Drawer` or `Popover` is not listed. Press the
  control that opens it, usually a `Button`, then read again. An open one runs
  `close`. A `Dialog` that is not dismissible is answered with one of its own Buttons.
- `ConfirmDialog` runs `cancel` only. Its confirm is the
  person's. The Button that opens it is the application's, and an agent presses it: a
  `tone="danger"` one asks `confirm` first, so the person is asked twice.
- Content in a closed `Accordion` item, `Collapsible` or tab is not listed. Run
  `expand`, `open` or
  `choose` first, then read again.
- A modal does not hide the page behind it from the bridge, and neither does a stylesheet: only
  an absent element and content marked `hidden` are left out. Read `within` to tell the members
  inside an open `Dialog` from the ones behind it.

## Tables, lists and paging

- `Table`: `columns` lists the sortable headers, each by its label.
  `sort` presses a header once, and the application decides the order,
  so read `sort-key` and `sort-direction` afterwards.
- `DataTable`: `sort-ascending` and
  `sort-descending` take a column's key. Its row Checkboxes and
  disclosure Buttons are members listed `within` it, and `selection`
  and `expanded` read row ids.
- No table reads its cells. A model that needs the rows gets them from a tool of the
  application's own.
- `List`: `choose` presses an item, whose id is its `href`, or
  its title when it has none. An item that is only read is not a choice.
- `Pagination`: `set` asks for a page by its number.

## Charts

A chart is listed while a person has something to operate in it: `onSelect`
on `VirtualList`, `BarChart`, `LineChart`, `AreaChart`, `Heatmap`, `DonutChart`, `ScatterChart`, `Histogram`, `RadarChart`, `FunnelChart` and `Treemap`, a legend that hides and shows a series on `Listbox`, `Reactions`, `BarChart`, `LineChart`, `AreaChart`, `ScatterChart` and `RadarChart`, or a brush on
`LineChart` and `AreaChart`. Without `onSelect`, `items` is empty.

- `items` lists at most `CHART_MARK_CAP` marks: the whole positions
  around the reading position. `position` is the reading position, and
  `count` how many positions the chart has.
- `read` moves the reading, which brings other marks into
  `items`. `choose` picks a listed mark as Enter does, so
  `onSelect` receives what a person's press reports.
- `toggle` hides or shows one of `series`,
  and `hidden` lists the hidden ones. `choose` and `toggle` each name,
  as `among`, the list their id belongs to, and each refuses an id of the other list.
- `brush` takes the row a range ends on and commits the range,
  and `range-start` and `range-end` read it.

## Toasts and the app shell

- `Toast` is one member on the viewport. `notices` lists the notices
  on screen by their ids, `details` says what each holds, and
  `dismiss` and `act` answer one. Neither
  waits for a person.
- `AppShell`: `go` presses one of
  `destinations`, and `current` is where the person
  is. `collapse` and `expand` work the rail,
  and `open` and `close` the drawer below its
  breakpoint.

## What no agent does

- Type a secret, or reveal one.
- Add a file to `FileUpload`, or start a `RecordButton`, which runs
  `stop` only.
- Confirm for a person: `ConfirmDialog`'s confirm and `ApprovalCard`'s answers are
  withheld.
- Press a `Link` that opens a new tab: a browser opens one only in a person's own gesture.
- Read or run `CopyButton`, `Tooltip`, `HoverCard`, `Plan` or `ChatMessage`,
  which declare nothing.

## Every member an agent can see

Each member's actions, then, after `|`, the states an agent reads, a `(secret)` one read as
`{ secret: true }`. A member not listed is hidden from agents.

- `SplitPane`: `agent: set | position`
- `RichTextContent`: `agent: select | annotations, active`
- `JsonTree`: `agent: expand, collapse | expanded, branches`
- `Button`: `agent: press | disabled, loading, pressed, expanded`
- `RecordButton`: `agent: stop | recording, disabled`
- `ProviderButton`: `agent: press | disabled, loading`
- `AvatarButton`: `agent: press | disabled, loading`
- `SplitButton`: `agent: press, choose, open, close | disabled, loading, open, entries`
- `Toolbar`: `agent: press | commands, pressed`
- `Input`: `agent: fill, clear | value, disabled, invalid, readonly`
- `NumberInput`: `agent: set, clear | value, disabled, invalid, readonly`
- `Select`: `agent: choose, open, close | value, options, open, disabled`
- `Combobox`: `agent: choose, fill, clear, open, close | value, options, input-value, open, disabled, invalid`
- `MultiSelect`: `agent: choose, fill, open, close | value, options, input-value, open, disabled, invalid`
- `TreeSelect`: `agent: choose, open, close | value, options, open, disabled, invalid`
- `SearchInput`: `agent: fill, clear | value, disabled`
- `PasswordInput`: `agent: | value (secret), revealed, disabled, invalid, readonly`
- `OTPInput`: `agent: | value (secret), disabled, invalid`
- `Textarea`: `agent: fill, clear | value, disabled, invalid, readonly`
- `RichTextInput`: `agent: fill, clear, submit | value, disabled, invalid, readonly, empty`
- `TagInput`: `agent: add, clear | value, disabled, invalid`
- `FileUpload`: `agent: remove, retry | files, rows, disabled, invalid`
- `Checkbox`: `agent: check, uncheck | checked, disabled`
- `RadioGroup`: `agent: choose | value, options, disabled, invalid`
- `CheckboxGroup`: `agent: choose | value, options, disabled, invalid`
- `Listbox`: `agent: choose, toggle | value, options, multiple, disabled, invalid`
- `TransferList`: `agent: add, remove | value, available, chosen, disabled, invalid`
- `SegmentedControl`: `agent: choose | value, options, disabled`
- `ModeSwitch`: `agent: choose | value, options, disabled`
- `ToggleGroup`: `agent: choose | value, options, disabled`
- `ChoiceCard`: `agent: choose | value, options, mode, disabled`
- `Switch`: `agent: check, uncheck | checked, disabled`
- `Slider`: `agent: set, set-high | value, high, disabled, invalid`
- `Rating`: `agent: set, clear | value, max, readonly, disabled, invalid`
- `DatePicker`: `agent: set, clear, open, close | value, open, disabled, invalid`
- `Calendar`: `agent: set | value, disabled`
- `DateRangePicker`: `agent: set, clear, open, close | value, open, disabled, invalid`
- `MonthInput`: `agent: set, clear | value, disabled, invalid, readonly`
- `TimeInput`: `agent: set, clear | value, disabled, invalid, readonly`
- `DurationInput`: `agent: set, clear | value, disabled, invalid, readonly`
- `ColorInput`: `agent: set | value, disabled, invalid`
- `EmojiPicker`: `agent: choose | category`
- `PhoneInput`: `agent: set, clear | value, country, disabled, invalid, readonly`
- `InlineEdit`: `agent: edit, save, cancel | value, editing, pending, error, disabled`
- `ImageEditor`: `agent: | empty, busy, disabled`
- `SignaturePad`: `agent: clear | signed, disabled, readonly, invalid`
- `Link`: `agent: press | external`
- `Dialog`: `agent: close | open`
- `ConfirmDialog`: `agent: cancel | open, pending`
- `Drawer`: `agent: close | open`
- `Lightbox`: `agent: close, next, previous | open, index, images`
- `Command`: `agent: choose, close | open, items, query`
- `Popover`: `agent: close | open`
- `Tour`: `agent: next, previous, dismiss | open, step, steps`
- `Menu`: `agent: choose, open, close | open, entries`
- `ContextMenu`: `agent: choose | open, entries`
- `Menubar`: `agent: choose, close | open, entries`
- `Tabs`: `agent: choose | value, tabs`
- `Toast`: `agent: dismiss, act | notices, details`
- `NotificationCenter`: `agent: open, close, read, read-all, choose | open, unread-count, items, unread`
- `Alert`: `agent: dismiss | tone, title, dismissible`
- `ErrorSummary`: `agent: choose | items`
- `Banner`: `agent: dismiss | tone, dismissible`
- `Card`: `agent: press`
- `Accordion`: `agent: expand, collapse | value, items`
- `Collapsible`: `agent: open, close | open`
- `AudioPlayer`: `agent: | playing, failed, position, duration`
- `VideoPlayer`: `agent: | playing, failed, position, duration, muted, captions`
- `Stepper`: `agent: set | active-index, steps`
- `Timeline`: `agent: choose | items, current`
- `EventCalendar`: `agent: previous, next, today, view, choose | view, start, end, events, items`
- `List`: `agent: choose, run | items, actions, current`
- `SortableList`: `agent: move | items, disabled`
- `Board`: `agent: move, choose | columns, places, cards, disabled`
- `VirtualList`: `agent: read, choose | rows, items, current, position, count, more, loading`
- `Tree`: `agent: choose, expand, collapse | value, expanded, items, loading`
- `Reactions`: `agent: toggle | reactions, disabled`
- `Table`: `agent: sort | sort-key, sort-direction, columns`
- `DataTable`: `agent: sort-ascending, sort-descending | sort-key, sort-direction, columns, selection, expanded, hidden, loading`
- `FilterBar`: `agent: clear | filtered, folded, result-count`
- `Pagination`: `agent: set | page, page-count, disabled`
- `CursorPagination`: `agent: previous, next | has-previous, has-next, position, pending, disabled`
- `Breadcrumbs`: `agent: choose | items`
- `SectionNav`: `agent: choose | current, items`
- `TableOfContents`: `agent: choose | current, items`
- `SiteHeader`: `agent: choose, open | current, links, groups, open`
- `SiteFooter`: `agent: choose | links`
- `FeatureGrid`: `agent: choose | items`
- `PricingTable`: `agent: choose | plans, featured, current`
- `Carousel`: `agent: set | index, slides`
- `BarChart`: `agent: read, choose, toggle | items, position, count, series, hidden`
- `LineChart`: `agent: read, choose, toggle, brush | items, position, count, series, hidden, range-start, range-end`
- `AreaChart`: `agent: read, choose, toggle, brush | items, position, count, series, hidden, range-start, range-end`
- `Heatmap`: `agent: read, choose | items, position, count`
- `DonutChart`: `agent: read, choose | items, position, count`
- `ScatterChart`: `agent: read, choose, toggle | items, position, count, series, hidden`
- `Histogram`: `agent: read, choose | items, position, count`
- `RadarChart`: `agent: read, choose, toggle | items, position, count, series, hidden`
- `FunnelChart`: `agent: read, choose | items, position, count`
- `Treemap`: `agent: read, choose | items, position, count`
- `AttachmentChip`: `agent: remove | name, status`
- `PromptInput`: `agent: fill, clear, submit, stop, remove | value, attachments, streaming, disabled`
- `ChatThread`: `agent: | streaming`
- `ToolCall`: `agent: expand, collapse | status, expanded`
- `ApprovalCard`: `agent: | title, decision, pending`
- `ReasoningDisclosure`: `agent: expand, collapse | expanded, streaming`
- `ArtifactPane`: `agent: choose, close | view, views, streaming`
- `AppShell`: `agent: collapse, expand, open, close, go | collapsed, open, destinations, current`
