# Table

A styled native table for scanning records, and the main data display of ListPage. It
adapts to density through its tokens.

It includes the sorting control. Sorting *logic*, selection and pagination belong to
DataTable (`data-table.md`).

## Anatomy

```
[wrapper — horizontal scroll container]
  [<table>]
    [<caption> — the table's name, announced; drawn only on request]
    [<thead> [<tr> [<th>*]]]
    [<tbody> [<tr> [<td>*]]*]
    [<tfoot> [<tr> [<td>*]]?]   — totals
```

Composition API (not a data grid): `Table`, `Table.Head`, `Table.Body`, `Table.Row`,
`Table.Header` (th), `Table.Cell` (td), `Table.Foot` (tfoot: a totals row for `numeric`
columns). Head, Body and Foot take their rows and nothing else.

## API

| Component | Prop | Type | Default | Notes |
| --- | --- | --- | --- | --- |
| `Table` | `stickyHeader` | `boolean` | `false` | |
| | `caption` | `string \| undefined` | — | **the table's name**, as a `<caption>`. Announced, not drawn. A table a reader finds by its name takes it |
| | `captionVisible` | `boolean` | `false` | draw it above the table as well |
| `Table.Head` | `children` | `ReactNode` | — | the header rows |
| `Table.Body` | `children` | `ReactNode` | — | the body rows |
| `Table.Foot` | `children` | `ReactNode` | — | the totals rows |
| `Table.Header` | `sortable` | `boolean` | `false` | shows sort affordance |
| | `sortDirection` | `'asc' \| 'desc' \| undefined` | — | controlled by caller |
| | `onSort` | `() => void` | — | |
| | `numeric` | `boolean` | `false` | tabular figures, at the side of the column the system chooses: the end, or the start under `overrides.numeric.align: start` |
| | `end` | `ReactNode` | — | drawn in the cell after the content and the sort control, outside the control; DataTable draws a column's separator there |
| `Table.Row` | `interactive` | `boolean` | `false` | hover + cursor; row-level `onClick` |
| | `selected` | `boolean` | `false` | |
| `Table.Cell` | `numeric` | `boolean` | `false` | |

Attributes: rows `data-interactive?`, `data-selected?`; headers `data-sortable?`,
`aria-sort`; cells `data-numeric?`; table `data-sticky-header?`.

## Recipe (exact tokens)

| Part | Tokens |
| --- | --- |
| caption, visible | `text.sm` quartet · `--pm-text-secondary` · padding-block-end `--pm-space-3` · `text-align: start` (the UA centres a caption; no other recipe here centres anything) |
| caption, announced | the `visuallyHidden` clip recipe from `conventions/a11y.module.css`: in the accessibility tree, out of the layout |
| header cell | `text.xs` quartet + `text-transform: var(--pm-overline-case)` (the overline case, conventions §6) · `--pm-text-secondary` · padding `--pm-space-3` `--pm-space-4`, the edge cells' outer side `--pm-table-edge` · border-bottom `1px solid --pm-border-default` · bg `--pm-bg-surface` when sticky (opaque over scroll), else transparent |
| sortable header | hover `--pm-text-primary` · sort icon `--pm-icon-size-sm`, gap `--pm-space-1`: unsorted `sort` at `--pm-text-muted`, active `sort-asc`/`sort-desc` at `--pm-accent-text` · icon `opacity: 0` at rest, `1` on header hover, sort-button `:focus-visible`, or `[data-active]`, so arrows appear on approach instead of showing permanently in every header · the sort button's focus ring goes around it with a `--pm-space-1` gap (conventions §4, around), because its label reaches its edge; the header cell's padding holds the ring's reach |
| body cell | `text.sm` quartet · `--pm-text-primary` · block-size `--pm-control-height-lg`, the row's least height *(a one-line row is as tall as a List's row, so a row of text is a full target and a table is no tighter than a list beside it)* · padding-block `calc((--pm-control-height-lg − --pm-control-height-sm − 1px) / 2)` *(what a small control leaves of the row, less the row's rule, so a row that holds a small Button, a Checkbox or a Menu trigger is as tall as a row of text)* · padding-inline `--pm-space-4`, the edge cells' outer side `--pm-table-edge` · border-bottom `1px solid --pm-border-subtle` · `max-inline-size: calc(--pm-space-10 × 3)`, the measure · `overflow-wrap: anywhere` *(a cell's maximum caps the width its column asks for, not the width it is given: a column of long text asks for the measure and wraps there, and a table with room to spare widens it. `anywhere` breaks only a string longer than its column, such as an address or a hash, so it never widens the page)* |
| numeric cell/header | `text-align: var(--pm-numeric-align)` · `font-variant-numeric: var(--pm-font-numeric)` *(figures align in the column's own font; a mono-personality theme gets `slashed-zero` from the token. The side is the system's choice, `overrides.numeric.align`: `end` by default, so the ones line up, or `start`, where the column's label begins. Tabular figures stay either way)* |
| foot cell | the body cell's block size and padding, with the header cell's type (`text.xs` quartet + `text-transform: var(--pm-overline-case)` · `--pm-text-secondary`) and its border mirrored: border-**top** `1px solid --pm-border-default`, no border-bottom · `numeric` applies as in the body, because a total uses the column's figures *(totals for numeric columns)* |
| interactive row hover | bg `--pm-bg-subtle` · `cursor: pointer` |
| selected row | bg `--pm-selection-surface`; selected + hover `--pm-selection-surface-hover` *(selection is its own colour family, not the hover wash; it overrides plain hover. With a hue it has its own hover step. An achromatic system has none: its two selected surfaces are one colour, so a selected row looks the same under the pointer. The fill is the selected surface, not `--pm-selection-bg`: a row's cells hold text in every role, and controls, and the contrast law holds every text role on the selected surface. An achromatic system draws `--pm-selection-bg` as its ink, the colour of primary text)* |
| sticky header | `position: sticky; top: 0` + border-bottom draws the edge (no shadow, so flat themes do not gain one) · `z-index` `--pm-z-raise` over the rows · the wrapper and each row group after the header `isolation: isolate` *(a positioned box paints over an earlier positioned box, and the rows come after the header: a Checkbox's box and DataTable's detail are positioned, so without the lift each is drawn across the header as it scrolls under it. The wrapper's isolation keeps the lift inside the table, so the header is not raised over the page. A row group's isolation keeps a part that a member in a cell raises, as SplitButton raises its focused half, under the header)* |
| wrapper | `container-type: inline-size` · `overflow-x: auto` once it overflows *(container-first responsiveness: the wrapper decides whether the table scrolls, and declaring it a container lets the table respond to its width)* · `margin-inline: calc(−1 × --pm-surface-bleed)` · `max-inline-size: calc(100% + 2 × --pm-surface-bleed)` *(inside a Card the table reaches the card's edges; anywhere else the bleed is nothing)* |
| edge cells | the first and last header, body and foot cell of a row: padding-inline-start and padding-inline-end `--pm-table-edge`, which is `max(--pm-inset-pane, --pm-surface-bleed)` *(the edge is the frame the table sits in, a Card or a page's panel: the content clears its corner and keeps the inset the content of the surfaces around it keeps. Inside a Card the edge cells take the card's inset, so the first column's text starts where the card's title does. The columns between them keep the cell's own padding)* |
| table | `inline-size: 100%` · `min-inline-size: max-content` · `--pm-surface-bleed: --pm-space-0`, so a Table or a List in a cell stays inside the cell *(scroll instead of squeezing: the table is never narrower than its columns' own widths, a column of long text asking for no more than the body cell's measure, and the wrapper scrolls when they do not fit. A word, an id or a figure never breaks inside itself, and a column of text never runs a word a line. When the columns fit, the room left over is shared among them. Adaptation changes layout, never content, so no cell is hidden. Column priority is rejected; see `data-table.md`)* |

The table's minimum is its columns' own widths **at every width**, and the body cell's
measure keeps that minimum short. The browser's automatic table layout, with no minimum,
shrinks the columns that can wrap until the table fits: a column of text runs one word a
line and an id breaks inside itself, beside badge columns at their full width, and the table
often scrolls all the same. With the minimum, a prose column wraps at the measure instead,
and a table pans only when its columns at that measure do not fit. No breakpoint decides
it: the same rule holds in a phone's column and in a desktop's.

The container is the **wrapper**, not the window. A table in a dashboard's narrow column
is just as cramped on a 27-inch monitor, and a media query cannot detect that. A member
adapts to its container, never the viewport (`docs/layout.md`).

The last body row keeps its border, which forms the table's bottom edge. Above a
`Table.Foot` it drops that border, because the foot's stronger top rule is the edge and
two lines together would form a seam (the header uses a single bottom rule for the same
reason). No zebra striping; row borders separate rows at every density. No outer border
or radius: the table is content, not a card, and ListPage decides what surface it sits
on.

A Card publishes its inset as `--pm-surface-bleed` (`card.md`). A Table that is the card's
child reaches the card's edges, so its rules cross the whole card, and its edge cells take the
card's inset. A padding patch on the Card or on a layout between them, an `Inline` and a `Grid`
set the bleed to nothing, so only a table that spans the card reaches its edges.

## States

| Entry | Render | Expect |
| --- | --- | --- |
| basic 3×4 | header + rows | — |
| numeric column | `numeric` | `data-numeric` |
| sortable unsorted | `sortable` | `aria-sort` absent |
| sorted asc / desc | `sortDirection` | `aria-sort="ascending"/"descending"` |
| interactive rows | `interactive` | `data-interactive` |
| selected row | `selected` | `data-selected` |
| sticky header | `stickyHeader` + tall body | `data-sticky-header` |
| visible caption | `caption` + `captionVisible` | a `<caption>` above the table, and the table named |
| totals | `Table.Foot` under a numeric column | `<tfoot>`, top rule, figures aligned |

`requiredSelectors`: `[data-interactive]:hover`, `[data-selected]`,
`[data-sortable]:hover`, `:focus-visible` (sortable header buttons).

## Motion

Row hover/selection background over `--pm-motion-duration-control` ×
`--pm-motion-easing-standard`. Sort icon swap: `fade` at control duration. Nothing
else; tables do not animate their data.

## Icons

`sort`, `sort-asc`, `sort-desc` (decorative; `aria-sort` is the semantic).

## A11y

Native `<table>` semantics end to end.

**The table carries its own name, and `caption` gives it.** `caption` renders a real
`<caption>` as the first child of the `<table>`. That is where a table's name belongs, and
it is the name a screen reader uses when it lists the tables on a page. `label` is a
*different* name, on purpose, and it does not name the table: other members take `label`
as their accessible name, and Table does not. `label` names the scroll region, which exists
only while the columns overflow, so a table with a `label` and no `caption` that fits has
no name at all and announces as "table". A page's main table under a PageHeader can live
with that. A chart twin cannot: a dashboard renders several charts, each with a twin, and
an uncaptioned twin announces only as "table". A table that should be found by its name
takes `caption`, and `label` as well when it may scroll. On iOS and Android the table is one
accessibility element with no scroll region of its own, so its name there is `caption`, or
`label` when it has no caption.

By default the caption is announced but not drawn (`captionVisible` draws it), because
the table's name is usually already on screen, in a PageHeader above it or in the chart
it is the twin of. Drawing it again would repeat it. The assemblies follow this:
`DataTable` takes its caption from the `label` it already requires, and `ChartTwin` takes
its caption from its chart.

Sortable headers wrap their label in a real `<button>` (full header hit area), with
`aria-sort` on the `<th>`. Interactive rows: when the action is navigation, the row's
primary cell contains the actual link or button. Row `onClick` only enlarges the target
and is never the only path. A click anywhere on an interactive row calls its `onClick`,
except on a control in a cell. A press on a link, a button, a field, a `label`, an element
with a widget role or any other focusable element in the row is that control's, and the
row's `onClick` does not run, so a cell's own action never opens the row as well. A press on
a cell, or on a cell's text, is the row's. A press that reaches the row from outside its
markup is not the row's either: React and Solid pass an event from a portal to the component
that holds it, so a menu opened from a cell would otherwise open the row too
(`rowOwnsPress` in the engine).
The wrapper is focusable with `tabindex="0"` only when it actually overflows (so it can be
scrolled by keyboard), with `role="region"` + `aria-label` from the nearest
PageHeader/ListPage title.

```contract
role table table
name table from caption when visible caption
click activates on row when interactive rows
```

## Agent

An agent reads which columns sort, the column the table is sorted by and its direction, and asks
for a sort by a column. The state names and values are DataTable's, so an agent reads both tables
the same way: `columns` lists each sortable header as a choice, `sort-key` is the sorted column's
id, or `null` while no column is sorted, and `sort-direction` is `asc`, `desc`, or empty while no
column is sorted. A header's markup carries no key, so a column's id is its label, and a repeated
label takes ` (2)` after it. The headers are the caller's parts and the caller holds the sort, so
the table reads all three from its own sortable headers and their `aria-sort`.

`sort` presses the column's sort control once, as a person's press does, so the caller's `onSort`
runs and the caller decides the order: a caller that reverses a sorted column and starts a new one
ascending sorts by a column ascending on the first press and descending on the second. An agent
reads `sort-key` and `sort-direction` afterwards to learn what the caller chose. A press the
caller does not answer changes nothing, and the step still succeeds, because the press is all a
person can do either. DataTable asks for a direction instead (`sort-ascending`,
`sort-descending`), because it calls its caller's `onSortChange` with the sort it is given.

A Table with no sortable header is listed with an empty `columns`, and `sort` refuses every
column. It is listed, and not left out, because a handle registers once and the caller can add
sortable headers after the table mounts. The Table a DataTable draws registers nothing: the
DataTable is listed in its place. A table inside one of the DataTable's cells is the
application's, and registers. The cells are the caller's, so the members in them are listed
within the Table.

```agent
state sort-key id
state sort-direction text
state columns choices
action sort id presses sort
```
