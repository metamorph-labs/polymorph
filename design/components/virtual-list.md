# VirtualList

A VirtualList is a long list of items of one kind that draws only the rows in view: an inbox, an
activity feed, a log of records, search results that keep loading. It takes its items as data,
owns its scroll region, and draws the rows in view and a few past each edge, so a list of ten
thousand costs what a list of thirty does. A row reads as a List item: the same fields, the same
recipe, the same press. There is no substrate: a scroll container, a `<ul>` of rows that the
engine's window (`virtualWindow`) places, and the EmptyState and Skeleton members.

It is not List, which draws every item it is given and takes its items as children. A List is
right for the tens of items a screen holds; a VirtualList is right where the application does not
bound the list, or bounds it in thousands. A product moves from one to the other by passing its
items' fields as data: `id`, `title`, `description`, `meta`, `href` and `current` are List.Item's.
It is not DataTable, which compares the same fields down its columns and pages its rows, and it is
not LogView, which shows lines of output on a code surface and follows the newest one.

## Anatomy

```
[root]
  [viewport — the scroll region; a tab stop, role region, named by label, while it scrolls]
    [list <ul role="list" aria-label aria-busy?>]
      [row <li aria-setsize aria-posinset data-interactive? data-current?>]*   the rows in view, a few past each edge, and the row that holds focus
        [leading?] [text: [title — <a> | <button> | text] [description?]] [end: [meta]]?
    [placeholders aria-hidden — three rows of Skeleton lines]?   while loading
    [status role="status" — messages.loading while loading, empty otherwise]
  | [EmptyState]   with no rows, nothing loading and an emptyState
```

## API

```ts
interface VirtualListItem {
  id: string                // unique in the list and the same on every render: the row's key, and what onSelect reports
  title: string             // the row's name, and the accessible name of its link or button
  description?: string      // one supporting line under the title; two lines at most, then an ellipsis
  meta?: string             // a short trailing fact the application has already formatted: a time, a count
  href?: string             // the row navigates: the title is a link whose target covers the row
  current?: boolean         // the row whose page or detail is open; at most one per list
}

interface VirtualListProps {
  label: string                                   // names the list for a reader: "Inbox", not "List"
  items: VirtualListItem[]                        // the rows, in order; the list draws the ones in view
  onSelect?: (id: string) => void                 // a row is picked; every row without an href is then a button
  onNavigate?: (href: string) => void             // the routing seam for the rows with an href (link.md §Routing)
  leading?: (item: VirtualListItem) => ReactNode  // one mark before a row's text: an Avatar or an Icon, not a control
  hasMore?: boolean                               // there are more rows than items holds
  loading?: boolean                               // more rows are loading; with none, the first rows are
  onLoadMore?: () => void                         // asks for more once the last row is drawn, while hasMore and not loading
  emptyState: EmptyStateProps | null              // required; null where the page owns the empty case
  messages?: {                                    // the localization seam
    loading: string                               // what the list says while rows load; default "Loading"
  }
}
```

Attributes: the root carries `data-position`, the place of the first row in view counted from 0,
which a scroll changes and an agent reads; `data-loading` while rows load; and `data-empty` while
it draws its EmptyState. The list carries `data-windowed` once the window has measured its first
rows and places them, which no prop sets. A row carries `aria-setsize` and `aria-posinset`,
`data-interactive` when it navigates or is picked, and `data-current` when it is the current row
that navigates or is picked, as List's item does. The rest state is a list that is neither
loading nor empty.

**The rows are List's items.** A row takes List.Item's fields as data and draws them with List's
recipe, so a VirtualList and a List read the same. A row with an `href` is a link and a row of a
list that takes `onSelect` is a button, whose target covers the row; a row that is neither is
read. `onSelect` is the list's and reports the row's id, because ten thousand rows each holding
its own function would draw every row again whenever the application renders. A list either
picks its rows or does not: a row with an `href` navigates and also reports `onSelect`, as a List
item with both does.

**A row has no trailing control.** A List item may hold a Button, a Menu or a Switch after its
text. A row of a VirtualList holds its `meta` there and nothing else: a control on every row of
a long list is a second tab stop per row, and an action on a row belongs to the page the row
opens or to a selection DataTable keeps. A trailing Badge's words are the row's `meta`.

**It fills the box it is given.** The list owns its scroll region for LogView's reason: it is
read in a box, and only the rows of that box are drawn. It fills its container (ScrollArea's
contract), so the application gives it a bounded height: a pane, a panel or a page region. A
region in a container with no height of its own is never taller than the window
(`100dvh`), so it still draws only the rows of one screen. There is no prop for the height,
as LogView has none.

**Rows of unequal height.** A row is measured once it is drawn, and its height is kept by its
item's `id`. A row not yet drawn counts as the mean of the rows measured, so the scroll bar
spans every row from the first frame. Each row is placed by the window at the sum of the
heights above it. When a measurement, new items or a new width changes where rows are, the
window moves the scroll position by what changed above the first row in view, so that row stays
where the reader sees it: a row taller than its estimate, met while scrolling up, pushes nothing
in view. A new width measures every drawn row again and forgets the heights of the rest.

**Loading more.** `onLoadMore` is called once the last row is drawn, while `hasMore` is true
and `loading` false, and once for each length of `items`, as Combobox's paging is. The
application appends the next rows and sets `loading` while they come. The last row is drawn
a few rows before it is in view, so a reader who scrolls at a steady pace never meets the end
before the next rows. While `loading`, three placeholder rows follow the last row, the list is
`aria-busy`, and the status region says `messages.loading`. With no rows and `loading`, the
placeholders are the list. There is no "Load more" control: the list asks as its end is drawn,
whether a wheel, a key or a screen reader's cursor brought it there. A list whose application
loads windows on a press uses List with CursorPagination's `append` form.

**Empty.** With no rows and nothing loading, the list draws `EmptyState` from `emptyState` in
the region's place, as DataTable does. With `emptyState` `null`, it draws the empty list, named,
because the page around it draws its own (ListPage, SearchPage).

## Recipes (exact tokens)

| Part | Tokens |
| --- | --- |
| root | column · `inline-size: 100%` · `block-size: 100%` · `min-block-size: 0` |
| viewport | `flex: 1` · `min-block-size: 0` · `max-block-size: 100dvh` *(never taller than the window, in a container with no height)* · vertical scroll · `overflow-anchor: none` *(the window anchors, and two corrections of one change would double it)* · `scrollbar-gutter: stable` *(a bar that appears does not narrow the rows and wrap them anew)* · the shared focus ring, inside its edge |
| list | `position: relative` · no padding, no markers · `--pm-list-edge: --pm-space-4` *(a VirtualList owns its region, so it never reaches a Card's edges as a List does)* · its `block-size` is the sum of every row's height, written by the window |
| row | List's item, composed: row layout, centred, wrapping · gap `--pm-space-3` · padding-block `--pm-space-3` · padding-inline `--pm-list-edge` · min block-size `--pm-control-height-lg` · windowed, `position: absolute` across the list's width at the `inset-block-start` the window writes |
| rule | `1px solid --pm-border-subtle` above every row whose `aria-posinset` is not 1 *(List draws it between neighbours in the document, and a windowed row's neighbour may be out of view or not drawn)* |
| leading, text, title, primary, description, end, meta | List's, composed: title `text.sm` `--pm-text-primary`; description `text.xs` `--pm-text-secondary`, two lines at most; meta `text.xs` `--pm-text-secondary`, one line |
| interactive row, hover | List's: bg `--pm-bg-subtle` · `cursor: pointer` |
| current row | List's: bg `--pm-selection-surface`, with hover `--pm-selection-surface-hover` |
| focus | List's: the shared ring's tokens on the row whose title has focus, inside its edge |
| placeholders | column · each row: min block-size `--pm-control-height-lg` · padding `--pm-space-3` `--pm-space-4` · gap `--pm-space-2` · `Skeleton` `textStep="sm"` `width="half"` over `Skeleton` `textStep="xs"` `width="threeQuarters"` · the rule above each when rows precede them |
| status | visually hidden (`conventions/a11y`) |

## States

| Entry | Render | Expect |
| --- | --- | --- |
| an inbox | ten thousand rows picked with `onSelect`, a leading Avatar, a description and a meta, in a box | a bounded number of rows drawn; no `data-loading`, no `data-empty` |
| rows that navigate | two hundred rows with `href`, the first `current` | links; the first `aria-current="page"` |
| rows that are read | five hundred audit records, no `href` and no `onSelect` | no `data-interactive` |
| rows of unequal height | a thousand rows: a title alone, a title and a description, a title that wraps | each measured as it is drawn |
| loading more | six rows, `hasMore`, `loading` | `data-loading`; placeholders after the rows; `aria-busy` |
| loading | no rows, `hasMore`, `loading` | `data-loading`; the placeholders are the list |
| empty | no rows, an `emptyState` | `data-empty`; the EmptyState |
| narrow | the inbox in a 288px column | rows wrap; nothing scrolls sideways |

`requiredSelectors`: `[data-windowed]` (the window sets it once it has measured the list, which no
prop reaches), `[data-interactive]:hover` and `:focus-visible` (List's, which the row composes).

## Motion

None. A row appears where it belongs, because the window places it before the browser paints it,
and the scroll is the reader's: nothing scrolls on its own, and the window's corrections are
never animated, because a smooth correction under the reader's own scroll is a second motion
they did not make. A list under `prefers-reduced-motion` therefore draws the same.

## Icons

None of its own. A leading `Icon` is the application's choice of role, and the EmptyState's icon
is `emptyState.icon`.

## A11y

A `<ul role="list" aria-label>` of `<li>`, as List's. Its rows are not all in the document, so
each row says its place among all of them: `aria-posinset` counts from 1, and `aria-setsize` is
the number of rows, or `-1` while `hasMore` says more can load, which WAI-ARIA reads as a size
not yet known. A screen reader then says "Ada Okafor, 3 of 10,000" where the document holds
thirty rows.

**The keyboard.** List's model and LogView's, together. Each row that navigates or is picked is
one tab stop, its title's link or button, as on a List. Tab and Shift+Tab reach every row: the
window draws a few rows past each edge of the view, and focus on a row scrolls it into view,
which draws the next. The region is a tab stop while it scrolls, a `region` named by `label`
(ScrollArea's rule), so the arrow keys, Page Up, Page Down, Home and End scroll it, from the
region or from a row. A list whose rows are only read is reached the same way, by the region.
After End, Tab from the row that holds focus goes to the rows at the end, because the rows are
in the document in their order. Tab through forty rows is tested by `virtualListLaw` in
`@polymorph/conformance/virtual-list`, in every shell, and not by the contract fence: the contract
runner counts focus on a row as focus on the region that holds it, which is a tab stop too.

**Focus stays.** The row that holds focus is drawn wherever the reader scrolls, so focus never
falls to the page when its row leaves the view, and the row is the same element when it comes
back. Assistive technology that moves through the list moves focus or the reading cursor onto
drawn rows, and the region scrolls with it.

**What is not in the document is not on the page.** Find in page (Ctrl+F, ⌘F), a browser's
reader view, and a screen reader's list of links see only the rows drawn. A product whose
readers search its list gives it a search field of its own, and filters `items`, as SearchPage
does.

**Loading.** The status region says `messages.loading` while rows load, and the list is
`aria-busy`, so a screen reader waits for the rows rather than reading the placeholders, which
are hidden from it. The region is in the document from the first render, so its message is
announced.

```contract
role list list when an inbox
name list from label when an inbox
attr row aria-posinset=1 when an inbox
attr row aria-setsize=10000 when an inbox
attr viewport tabindex=0 when an inbox
attr link aria-current=page when rows that navigate
announces busy when loading more
announces live:polite "Loading" when loading more
```

## Agent

An agent reads the rows, those drawn and those not, and picks one. The items are data, so an
agent reads a row whether or not it is in the document. A long list would make every snapshot
long, so the list lists a window of at most the engine's `VIRTUAL_ROW_CAP` rows, from the first
row in view, as a chart lists its marks around its reading position. `rows` is the window's
records: each row's `id`, `title`, and its `description` and `meta` where it has them. `items`
lists the rows of the window a person can pick, each a choice whose id is the item's `id` and
whose label is its title: every row that navigates, and every row of a list that takes
`onSelect`. A row that is only read is not a choice, as on a List.

`position` is the place of the first row in view, counted from 0, which the root shows as
`data-position`. `count` is how many rows `items` holds, and `more` is `hasMore`. `read` scrolls
the list so that the row at a place is the first in view, as a person scrolls to it, so the rows
drawn and the window follow, and the list asks for more as it does for a person when the last
row is drawn. A place that is not a row throws. `current` is the id of the current row, or
`null`. `loading` is whether rows are loading.

`choose` scrolls the row an id names into view, waits for it to be drawn and presses its link or
button with its own click, so `onSelect` runs, and `onNavigate` routes a link or the browser
follows it, as for a person's press.

```agent
state rows list
state items choices
state current id
state position number as root data-position
state count number
state more boolean
state loading boolean as root data-loading
action read number sets position
action choose id presses title
```
