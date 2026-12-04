# DataTable

A Table with column definitions, controlled sorting, row selection with bulk actions, row
expansion, loading skeletons, a required empty state (or `null` where the page owns it) and a
pagination slot.

It is an assembly. Every visible part is Table, Checkbox, Badge, Skeleton, EmptyState,
Pagination or Button. DataTable adds wiring and laws, not new visuals.

## API

```ts
interface Column<Row> {
  key: string
  header: string
  cell?: (row: Row, index: number) => ReactNode // default: String(row[key]); `index` is the row's place in `data`, from 0
  sortable?: boolean
  numeric?: boolean                     // Table's `numeric`: tabular figures, at the system's side of the column
  width?: 'fill' | 'sm' | 'md' | 'lg'   // default: its content's width; `fill` takes the room the other columns leave; `sm`/`md`/`lg` state it
  hideOrder?: number                    // the column may leave a `fit` table with no room for it; the lowest leaves first
}

interface DataTableRowDetail<Row> {     // what `rowDetail` is called with
  row: Row                              // the caller's own row
  close: () => void                     // closes this row's detail; focus returns to the row's disclosure
}

interface DataTableProps<Row> {
  columns: Column<Row>[]
  data: Row[]
  getRowId: (row: Row) => string
  sort?: { key: string; direction: 'asc' | 'desc' }        // controlled
  onSortChange?: (sort) => void
  selection?: ReadonlySet<string>                           // presence enables selection
  onSelectionChange?: (next: ReadonlySet<string>) => void
  getRowLabel?: (row: Row) => string                        // the whole name of a row's checkbox: "Select Invoice 12"
  getRowName?: (row: Row) => string                         // the row's own name, "Invoice 12"; `detailsLabel` reads it
  onRowClick?: (row: Row) => void                           // opens the row; a press on a control in a cell never triggers it
  rowDetail?: (detail: DataTableRowDetail<Row>) => ReactNode // presence enables expansion; drawn under an open row
  expanded?: ReadonlySet<string>                            // the open rows by id; controlled when given
  defaultExpanded?: ReadonlySet<string>                     // the rows open at first, while the table holds the set
  isRowExpandable?: (row: Row) => boolean                   // false: no disclosure and no detail for that row
  onExpandedChange?: (next: ReadonlySet<string>) => void    // called with the next set, controlled or not
  bulkActions?: ReactNode                                   // shown while selection.size > 0
  loading?: boolean
  emptyState: EmptyStateProps | null                        // required — completeness law; `null` where the page owns the empty case
  pagination?: ReactNode                                    // a <Pagination> or <CursorPagination>, rendered below
  stickyHeader?: boolean
  overflow?: 'fit' | 'scroll'                               // default 'fit': fill columns give up their room before the table pans
  columnWidths?: Readonly<Record<string, number>>           // presence enables resizing; the widths the reader gave, in px, by key
  onColumnWidthsChange?: (widths: Readonly<Record<string, number>>) => void // on release and after each key step
  label: string                                             // table accessible name
  messages?: {                                              // the localization seam: every key the table uses, or none
    selected: (count: number) => string                     // the bulk bar's count; default `{n} selected`
    selectAll: string                                       // header checkbox; default "Select all"
    selectRow: string                                       // row checkbox when getRowLabel is absent; default "Select row"
    detailsLabel?: (rowName: string | undefined) => string  // row disclosure and its column's header; default "Details for {rowName}", or "Details"
    resizeLabel?: (header: string) => string                // a column's separator, from its header; default "Resize {header}"
  }
}
```

Attributes: root `data-overflow`, `data-loading?`, `data-empty?`; a column's box `data-width?`,
`data-resized?`, and in the header `data-column`; a separator `data-resizes` (its column's key)
and `data-state="dragging"` while held; plus Table's own per part.

**Localization.** The assembly has five strings of its own: the bulk bar's count, the two
checkbox names, the row disclosure's name and a column separator's name. They are in `messages` (the localization seam),
so an app can localize them. The count is a function, because "3 selected" needs a plural rule
and plural rules belong to the app's catalog. Hosts that pass nothing get generic English
defaults. `label`, `emptyState`, the column headers, `getRowLabel` and `getRowName` are the
app's.

`detailsLabel` is optional in the type, so `messages` written for a table without `rowDetail`
still compile. A localized host that passes `rowDetail` passes `detailsLabel` as well: without
it the disclosures read the English default beside the host's own strings. It is called once
per row with what `getRowName` returns for that row, or with `undefined` when `getRowName` is
absent, and once with `undefined` for the expansion column's header. The defaults are
`Details for {rowName}` and `Details`. It is not named `rowDetails`, which differs from the
`rowDetail` prop by one letter.

A row has two names, and each has one reader. `getRowLabel` returns the whole name of the
row's checkbox, "Select Invoice 12", and only the checkbox reads it. `getRowName` returns the
row's own name, "Invoice 12", and `detailsLabel` makes the disclosure's name from it,
"Details for Invoice 12". The disclosure never reads `getRowLabel`: a control's whole name
inside another control's name reads "Details for Select Invoice 12".

**Expansion.** `rowDetail` turns expansion on. Each row gets a disclosure, and an open row
draws what `rowDetail` returns for it in a full-width row under itself. Any number of rows can
be open. Sorting and selection are controlled because they reach past the visible page. An
open row affects only itself, so the table holds the set of open rows when `expanded` is
absent. It starts with the rows `defaultExpanded` names, or with every row closed. With
`expanded` the app holds it. `onExpandedChange` is called with the next set in both cases.
`expanded`, `defaultExpanded` and `onExpandedChange` are the three props Collapsible's `open`
and AppShell's `collapsed` have. A detail adds content and hides no column.

The table's own set follows every change, whoever holds the set. An app that stops passing
`expanded` finds the rows as the last change left them, in every renderer.

The set keeps the id of a row that is not in `data`. `data` is one page, and a reader who opens
a row, pages away and comes back finds the row still open. An app that wants the rows closed
when the page changes holds the set with `expanded` and clears it.

`rowDetail` is called with one object, `{ row, close }`, and every renderer hands the same two
named values. They are a function's argument in React and Solid, the scoped slot's props in
Vue (`#rowDetail="{ row, close }"`), the snippet's parameter in Svelte and the template's
variables in Angular (`let-row="row" let-close="close"`). `row` is the caller's own row and
never a copy of it. The row is one named value and not the slot's props themselves, because a
row's fields are data: Vue copies an object bound as slot props and reads a field named
`class`, `style` or `key` as its own.

A detail is closed from inside with `close`, which a detail's Save or Done calls. `close`
removes the row from the open set and calls `onExpandedChange`, whether the table or the app
holds the set. When focus is inside the detail it first moves focus to the row's disclosure.
It does nothing for a row that is not open. An app that only removes the id from `expanded`
while focus is inside the detail loses focus to the page, because the focused element leaves
with the detail.

`isRowExpandable` says whether a row has a detail. A row it refuses has an empty cell in the
expansion column and never draws a detail row, whatever `expanded` holds. It is a predicate
because a function that draws cannot report that it drew nothing: the table has to know
before it draws the disclosure. Without it every row has a detail.

**Columns and overflow.** A column is as wide as its content, and a column of long text wraps at
a body cell's measure, three of `--pm-space-10`, as Table's cells do. A column with
`width: 'fill'` takes the room the other columns leave and wraps its text in it. Several fill
columns share that room. A table without a fill column shares its spare room among its columns,
as Table does.

A column may instead state its width: `sm`, `md` or `lg` makes its content one, two or three of
`--pm-space-10` wide, the last a body cell's measure. Its text wraps at that width, a long address
breaking where it must, and content that cannot wrap, such as a Badge, widens the column rather
than leave it. A stated column takes spare room only after the other columns, so a table of
stated columns lines up with another of the same columns. The widths are names and not lengths,
because application code writes no lengths (`docs/rules.md`): the system owns what each name
measures. A stated width holds in `fit` and in `scroll`.

`overflow` says what the table does in a container narrower than its columns. In `fit`, the
default, the fill columns give their room up first, down to a floor of two of `--pm-space-10`,
the measure under which List moves a row's meta to its own line. Every other column keeps its
own width, so a short value is never broken to make room. In `scroll` every column keeps its
own width, a fill column included, and the table pans. In both, a table that still does not fit
pans inside its region, and nothing is clipped. The table measures the container it is drawn
in, never the viewport, so the same table fits a page, a split pane and a card.

`fit` is the default because a table on a laptop beside a sidebar should show its columns before
it asks the reader to pan. A table written without `width` and `overflow` draws as it did: with
no fill column, `fit` and `scroll` ask for the same widths. `scroll` is for a table whose every
column must keep its width, such as a ledger read across.

## Anatomy & recipe (exact tokens; parts inherit their own specs)

```
[bulk bar?]           — while selection is non-empty
[Table]               — selection column? + expansion column? + data columns
[detail row?]         — under each open row, across every column
[empty | skeleton]    — body states
[pagination row?]     — Inline justify end, padding-top --pm-space-4, the frame inset at its sides and under it
```

| Part | Recipe |
| --- | --- |
| selection column | leading column, width `--pm-control-height-sm`; header = Checkbox `aria-label="Select all"`, checked when every row **on this page** is selected, `indeterminate` when some are; select-all **adds** this page's ids to `selection` and unselect-all **removes** them, never replacing the set; row = Checkbox `aria-label` from `getRowLabel` (fallback "Select row"); clicking the checkbox never triggers row `interactive` handlers *(returning `new Set(page ids)` would silently discard the selection on other pages the first time the header is used. That happens only when paginated, which is the case `selection` is controlled for. The header acts on the rows below it and leaves the rest of the set alone. The bar counts the whole selection, because a bulk action acts on all of it.)* |
| expansion column | present when `rowDetail` is given; after the selection column and before the data columns, width `--pm-control-height-sm`; header = the column's name from `messages.detailsLabel(undefined)`, visually hidden (`conventions/a11y`), so the column is announced and nothing is drawn; the hidden name carries `data-undrawn`, which tells the grid the cell shows nothing; row = one icon-only Button, `ghost`/`neutral`/`sm`, named by `messages.detailsLabel` from `getRowName`, icon `down` while closed and `up` while open, `aria-expanded` from the row's state and, while open, `aria-controls` naming the detail row; clicking it never triggers row `interactive` handlers; a row `isRowExpandable` refuses has an empty cell *(the wrapper that stops the checkbox's click stops this one. The two icons are the glyph Collapsible and Accordion rotate between, drawn as two roles because a Button's icon is the caller's and takes no rotation)* |
| detail row | `<tr data-detail>` directly after its row, rendered only while the row is open and `isRowExpandable` does not refuse it; one `<td>` with a `colSpan` of every column, the selection and expansion columns included; padding `--pm-space-3` `--pm-space-4` · `text.sm` · `--pm-text-primary` · border-bottom `1px solid --pm-border-subtle` · bg `--pm-bg-subtle`; never `selected`, never interactive, no hover state; the cell composes the focus ring (`conventions/focus`), which shows when the grid's arrow keys reach it; its content sits in a `container-type: inline-size` box, which is `position: sticky` at `inset-inline-start` `--pm-space-4` and at most `100cqi` less the cell's two inline paddings wide *(a body cell's padding, type and rule, so the rows keep one rhythm. The subtle fill separates the detail from the rows, which are drawn on the surface, and a selected row's detail keeps it, because the selection is the row's and not the detail's. The container lets the content respond to the detail's width and keeps a long detail out of the table's `max-content` width. When its columns do not fit, the table is wider than its wrapper and pans inside it. `100cqi` is the wrapper's width, so the box is as wide as the part of the table a reader sees, and `sticky` keeps it at the wrapper's inline start while the table pans. A detail as wide as the table would run past the visible edge, and a reader would pan to finish a sentence)* |
| column box | each data header and data cell holds its content in one `<span>` box, which carries the column's `data-width` (and, in the header, its key as `data-column`); `display: block`, `inline-size: max-content`, at most three of `--pm-space-10`, and at least the whole cell; in a sortable header the box sits in the sort button beside the glyph and takes no least width *(a Table cell takes no class, so the box carries the column's width and the cell is sized from it. As wide as its content, the box is also the least width its cell asks for, so a short value is never broken and a column of text keeps its measure. Stretched across a wider cell, a figure still sits at `--pm-numeric-align`'s side and a Meter takes the whole cell. A least width of the whole button would push the sort glyph out of it)* |
| fill column, `fit` | the box is `inline-size: auto`, at least two of `--pm-space-10`, with no most; its header and cells are `inline-size: 100%`; the grid's least width is `0` in place of Table's `max-content` *(the table gives a `100%` column everything left once every other column has its own width. Every other column's box asks for its own width, so the table's least width is its columns' least widths: the fill columns' floors and every other column whole. The box fills its cell by its `auto` width, and its floor is a length with no percentage in it: while a table measures its columns, Firefox and WebKit read a least width that holds a percentage as none, `max()` included)* |
| fill column, `scroll` | the box is as any column's *(every column at its own width)* |
| stated column | `sm`, `md`, `lg`: the box is `inline-size: auto` and at least one, two or three of `--pm-space-10`, with no most; in a sortable header too, beside the glyph; its header and cells are `inline-size: 1px` *(a cell's own width is the most its column asks for, and a table never makes a column narrower than its content, so the column is as wide as its box and takes spare room after the other columns. The box fills its cell, so the cell's `overflow-wrap: anywhere` wraps its text at the stated width, and content that cannot wrap widens the column)* |
| separator | a resizable column's header ends in one `role="separator"`, `aria-orientation="vertical"`, outside the sort button (Table.Header's `end`); `control-height-sm` wide, centred on the edge between two headers and raised over the next one, the last column's inside its own header; its header row is isolated; a line on the edge, `--pm-border-subtle` at rest, `--pm-border-strong` under the pointer, `2px` `--pm-accent-bg` while held or focused; composes the focus ring; `cursor: col-resize`, `touch-action: none` *(SplitPane's divider: the 24px target the control-height law's minimum gives, and a line that thickens, because colour alone would be lost against a header. Half of it lies over the next header's start padding, and the last one stays inside the region, which it would otherwise make pan)* |
| resized column | every box carries `data-resized`; the header's box carries the width as `--pm-data-table-column`, declared on the root, and is at least that wide; the other boxes fill their cells; its header and cells are `inline-size: 1px` *(as a stated column: the column is as wide as its box, and spare room goes to the other columns first)* |
| overflow values | set as properties on the root, so a table in a row's detail follows its own root's `overflow` |
| columns that leave | measured after every change to the columns, the rows, the sort, `overflow` or `loading`, and whenever the root's width changes; while it measures, the root carries `data-measuring`, under which the grid is `inline-size: 0`, and each column's header gives its width there; the region's width is the scroll port's `clientWidth` *(a table at `inline-size: 0` is as wide as its least width, so the headers read what each column asks for at the least. The attribute is set and removed in one task, so that width is never painted. A column that has left is not drawn, so the width it asked for when last drawn is kept, to know when it fits again)* |
| selected rows | Table's `selected` recipe (`--pm-selection-surface`, hover `--pm-selection-surface-hover`) |
| bulk bar | bg `--pm-selection-surface` · border `1px solid --pm-selection-border` · radius `--pm-radius-sm` · padding `--pm-space-2` `--pm-space-4` · margin-bottom `--pm-space-3`, and the frame inset above it and at its sides · left: "`{n} selected`" `text.sm` `--pm-accent-text` · right: `bulkActions` in an Inline gap 3, `ghost`/`soft` `sm` buttons only; a destructive bulk action is `soft/danger` and must go through ConfirmDialog *(the bar represents the selection, so it uses the selection family. It holds buttons, so its fill is the selected surface, and the count takes the accent's text colour, which the contrast law holds on that surface)* |
| frame inset | what the bulk bar and the pagination row stand in from the assembly's edge: `--pm-inset-pane` less the inset of a Card the table sits in (`--pm-surface-bleed`, `card.md`), never less than nothing. The table's edge cells stand the pane inset in (`table.md`), so the pager's words end where the last column's do and clear a panel's rounded corner. In a Card the card's own inset is already there, and the frame inset is nothing |
| root | `container-type: inline-size` *(container-first responsiveness: the assembly is the container its own chrome measures. The Table inside has a second, narrower container, its scroll port. So the bulk bar responds to the width of the whole assembly, and the columns respond to the width they are drawn in. Neither responds to the viewport)* |
| bulk bar + pager, wrapping | both rows are `Inline … wrap`, so each row's gap also applies between wrapped lines *(the toolbar rule of container-first responsiveness, `docs/layout.md`: the bulk bar and pager wrap like toolbars)* |
| bulk bar, narrow container | below a `36rem` **container** each cluster takes the whole line (`flex: 1 0 100%`): the count on one line, the actions on the next, full width *(this is DataTable's toolbar row; `36rem` is a rem literal with a comment, because a breakpoint is geometry, not theme)* |
| pager, narrow container | the Pagination inside wraps its own run of pages (see `pagination.md`), because a pager's length depends on the data: eleven pages means eleven controls |
| loading | header renders; body = 5 rows × columns of `Skeleton shape="text"` (`textStep="sm"`, width `100%`); `aria-busy` on the region; selection and expansion column skeletons are `circle size={4}`; no row is open while loading |
| empty | `EmptyState` from `emptyState`, in the body's place (Table chrome hidden); `data-empty`. With `emptyState` `null`, the table keeps its header over no rows, its name and every other part as with rows, and takes no `data-empty` *(the page around the table owns the empty case: ListPage and SearchPage draw their own EmptyState in the table's place, and a table that also drew one would say it twice. A header over no rows is the smallest table that is still the table, so a reader who reaches it hears its name and its columns. `null` and not an absent prop, so every DataTable still says what it shows with no rows)* |
| pager | `pagination` holds a Pagination, a CursorPagination, or CursorPagination's `append` form ("Load more"), which adds rows below the ones shown. While the next rows load, the app sets the pager's `pending`, not `loading`: `loading` replaces the body with skeletons, and the rows already read must stay. While the app does something else to the rows (a bulk action, a save), it sets the pager's `disabled`, which both pagers take. The header's select-all then acts on every row shown, which is every row on this page |
| sorting | delegated to Table.Header `sortable`/`aria-sort`; exactly one sorted column (controlled shape enforces it) |

**Columns that leave.** A column with a `hideOrder` may leave a `fit` table that does not fit
once its fill columns are at their floor. Columns leave one at a time, the lowest `hideOrder`
first, and of two with the same order the one further along the row first, until the table
fits or no column that may leave is drawn. They come back in the reverse order, each once the
region has room for its whole width. A column without `hideOrder` never leaves, and neither
does the sorted column, which says what order the rows are in, whatever its `hideOrder`. The
first column is not kept for being first: a table whose first column is an id, a date or a
number often names its rows in the second, and the author knows which column a reader needs
to tell rows apart, so that column takes no `hideOrder`. No column is a row header for
assistive technology, because every cell is a `<td>`, so a column that leaves takes no row's
name with it. A table that still does not fit pans, as any table
does, and nothing is clipped. In `scroll` no column leaves. The table measures the region it
is drawn in, Table's scroll port, never the viewport, so the same table leaves different
columns in a page, a split pane and a card.

A column that has left is not drawn: its header and its cells go together. The grid's arrow
keys, the detail row's span and every row keep one count of columns, and a screen reader
announces the columns that are there. Its data is not drawn anywhere else. An app that wants it
under an open row puts it in what `rowDetail` returns, which the app writes. A row keeps its
names: `getRowLabel` and `getRowName` read the row, not its cells. Sorting by a column that has
left brings it back, because the sorted column stays, and an agent reads every column among
`columns`, so it can sort by one that has left. `hideOrder` is for a column a reader can do
without at a glance, such as a second date or a requester's address. A column a reader needs
to tell rows apart takes none.

**Resizing.** `columnWidths` turns resizing on, as `selection` turns selection on: each column
but a `fill` one ends in a separator, which a reader drags or moves with the arrow keys. The
widths are pixels, by column key, which the table hands the application and takes back; the
application never writes one. The table stores nothing. It calls `onColumnWidthsChange` with
every width it was given and the one that moved, when the reader lets go of a separator and
after each key step, and draws the new width once the application passes it back. While the
pointer is down the column follows it. A pointer the browser cancels changes nothing. A width
is the content's: the column's header box is at least that wide, its text wraps there, and
content that cannot wrap widens it, as a stated width does. A width the reader gave replaces
the column's stated one.

Every column keeps a least width: one of `--pm-space-10`, or its own width when that is less,
so a separator never widens a narrow column on a step down. Its most is the width of the
region the table is drawn in. Below a phone width (`30rem`, the phone register in
`docs/layout.md`) the table draws no separators and every column takes its own width, because
a dragged width suits the window it was dragged in and a phone has no room to drag.

A separator is SplitPane's divider stood on end, with SplitPane's keys: ArrowRight and
ArrowLeft move the edge by two hundredths of the region, PageUp and PageDown by a tenth, Home
and End go to the least and the most width, and the arrows follow the writing direction.
ArrowUp and ArrowDown do nothing. It is named by `messages.resizeLabel` from the column's
header, "Resize Requester", and its `aria-valuenow`, `aria-valuemin` and `aria-valuemax` are
the column's width and bounds in pixels. An agent does not read or set widths: a width is a
reader's preference about their own screen.

The per-row disclosure, `rowDetail`, adds content under a row and hides no column. A layout
that replaces the columns with a row's detail at a width is a different anatomy and needs its
own spec through intake, not a flag on this one.

**Choosing columns is the application's.** `columns` is a prop. An app that lets a reader
choose columns filters the array it passes and draws the chooser itself, a MultiSelect of the
column headers. The only columns DataTable leaves out on its own are those without room, so
the table draws the columns it is given whenever they fit, and the app saves the reader's
choice with the reader's other preferences.

## States

Entries: plain 3×4, sortable sorted asc, selection with none/some (bulk bar +
indeterminate header)/all, expandable with every row closed, a row open, a row that takes no
detail, selection with expansion, loading, empty, no empty state of its own, a column that
fills, the same columns in `scroll`, stated widths, columns that leave, resizable, an action in
a cell of rows that open, with pagination row.
`requiredSelectors`: `[data-loading]`, `[data-empty]`, plus composed parts' own.

## Motion

The bulk bar enters with `slide-fade` (`control` class, distance `sm`, edge top). It has no
exit animation, because it leaves with the selection and an exit would delay the table's
return. A detail row appears and leaves without animation, because a row that grows moves
every row under it. Skeleton rows shimmer per Skeleton. Everything else inherits. At `none`:
instant.

## Icons — via composed parts (`sort*`, `confirm`, `indeterminate`, `down`, `up`). A11y — table
`label`; "`{n} selected`" is `aria-live="polite"` (one announcement per change, not
per row); header select-all announces its tri-state via Checkbox semantics.

A row is interactive exactly when `onRowClick` is given, and a click on it calls
`onRowClick` with the row. A press on a control in a cell does not: the row's checkbox and
disclosure, and any link, button, switch, field, menu trigger or other focusable element a
column's `cell` draws, act on their own press alone (Table's interactive rows).

A row's disclosure is a button with `aria-expanded`, and while its row is open it names the
detail row with `aria-controls`. Its name says which row it opens, so a list of the page's
buttons does not read "Details" once per row. The expansion column has a header, which is
announced and not drawn.

```contract
name table from label
name table from label when no empty state
announces live:polite when some selected
click activates on row when plain
attr expander aria-expanded=false when expandable
attr expander aria-expanded=true when a row open
```

## Keyboard — the grid model

DataTable is keyboard-navigable as a grid. Making every checkbox its own tab stop is rejected.
A fifty-row table with a checkbox per row would have fifty-one tab stops, and a keyboard user
heading for the pagination control below would have to pass all of them. The grid uses **one**
tab stop with arrow keys inside it, as a listbox does, for the same reason.

The model (`packages/react-ui/src/structure/grid-keyboard.ts`):

- Table exposes `role="grid"` (+ `aria-multiselectable` with selection). Rows and cells keep
  their native table semantics, so no hand-written `row`/`gridcell` duplicate can drift.
- One roving tab stop, set as a DOM property and never through React state, so a held arrow
  key does not re-render fifty rows. Coordinates are derived from wherever focus lands, so
  clicks and keypresses stay consistent without coordinating.
- Arrows move by cell. A text-entry widget in a cell keeps its own arrows and caret.
- Checkboxes, sort headers and row disclosures stay real widgets *inside* cells; the roving
  stop reaches them and Space/Enter activate them.
- A detail row (`tr[data-detail]`) is one cell across every column, and the arrow keys
  reach it as they reach a cell of text. ArrowDown from a cell of an open row moves to the
  row's detail cell, and ArrowDown again moves to the next row, in the column the reader was
  in. ArrowUp is the reverse. A row's index counts only the rows that are not a detail, and
  a detail is found from the row it follows. A detail the arrow keys passed over could be
  read only with a pointer or a screen reader's own cursor, because a detail of text holds
  no tab stop.
- ArrowLeft, ArrowRight, Home and End do nothing in a detail cell, because its row has no
  other cell. The grid still takes the key, so the page does not scroll. Ctrl or Meta with
  Home or End leaves the detail cell for the grid's first or last cell, as from any cell.
- The detail cell takes the roving stop itself, whatever it holds, and no `tabindex` is
  written on what it holds. A detail's controls keep their place in the page's tab order:
  Tab from the detail cell, or from the row's disclosure, reaches the first of them. A key
  pressed in what a detail holds is that content's own. A detail is free content, a form or
  a second table, and a grid cannot know how to move through it.
- The grid's first tab stop is the first cell of the header row that draws something. A cell
  that holds `[data-undrawn]` only names its column, so the expansion column's header is
  never the first stop: in a table without selection the first stop is the first data
  column's header, and with selection it is the header's checkbox. A tab stop on a cell
  that shows nothing puts a focus ring around an empty corner. The cell stays reachable
  with the arrow keys, because it carries the column's name, and a stop the reader has
  placed stays where it is.
- A resizable column's separator takes the tab stop after its header's while the header holds
  the stop, so Tab from the header reaches it and Shift+Tab returns. The grid takes no key
  pressed on a separator: its arrows move the column's edge. A separator in every header would
  be a tab stop per column, which the one-stop model exists to avoid.
- Rows that sorting, paging, loading or the app's own data replace keep one tab stop: the stop
  goes to the same coordinates, or to the last row when there are fewer. When the row that holds
  focus leaves the document, a browser hands focus to the page; the grid takes it back to the
  same column of the row that takes the removed row's place, or of the last row when the removed
  row was the last. Focus the reader moved out of the grid stays where it is. Tree keeps focus
  the same way (`tree.md`).

```contract
role table grid
attr table aria-multiselectable=true when selectable
key ArrowRight moves-focus-next on cell when selectable
key ArrowLeft moves-focus-previous on cell when selectable
key Space activates on rowcheck when selectable
key Enter activates on sort when sorted, ascending
key Enter opens on expander when expandable
key Space activates on expander when a row open
role resize separator when resizable, with the requester as wide as the reader left it
attr resize aria-orientation=vertical when resizable, with the requester as wide as the reader left it
attr resize aria-valuenow when resizable, with the requester as wide as the reader left it
key ArrowRight activates on resize when resizable, with the requester as wide as the reader left it
key ArrowUp nothing on resize when resizable, with the requester as wide as the reader left it
key Enter nothing on action when an action in a cell
key Space nothing on action when an action in a cell
```

## Agent

An agent reads the sort, the columns, the selection, the open rows, the columns that have left
for want of room and whether the table is loading, and sorts by a column, ascending or descending, which calls `onSortChange` as a press
on that column's header does. Each column is a choice whose id is its `key` and whose label is
its `header`; a column that is not `sortable` is a disabled choice, so sorting by it is refused.
Sorting a column the way it is sorted already changes nothing. The sort and the selection
belong to the application, so they change when it passes the new value back. The selection and
the open rows read as row ids, the values `getRowId` returns. `hidden` reads as column keys,
and `columns` lists every column, a column that has left included.

An agent selects rows and opens their details with the controls a person uses: each row's
Checkbox, the header's select-all Checkbox and each row's disclosure Button are members of
their own, listed within the DataTable, as are the controls the application passes (a cell's
content, a row's detail, the bulk actions, the empty state and the pagination). The table does
not withhold its own Checkboxes and Buttons, because they share the table with the application's
cells and details, and withholding the table would withhold those too. The Table it draws is its
own part and registers nothing, so an agent sees one DataTable and not a Table beside it. A
header's sort control is not a member, so the table's sort actions are an agent's only way to
sort.

```agent
state sort-key id
state sort-direction text
state columns choices
state selection ids
state expanded ids
state hidden ids
state loading boolean as root data-loading
action sort-ascending id calls onSortChange
action sort-descending id calls onSortChange
```
