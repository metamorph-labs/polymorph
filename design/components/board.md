# Board

A Board is a set of named columns, each a list of cards, in which a person moves a card within
its column and from one column to another: the stages of work on a kanban board, the statuses of
issues, the lanes of a plan, or two lists side by side, such as the stops of a trip and the ideas
not yet planned. Its cards read as SortableList's rows do, from the same fields, and each card
has a handle at its start that moves it. A card can also open, as a List item does: its title is
then a link or a button that takes a press anywhere on the card but its handle and its trailing
part. A card moves by a drag of its handle, by the keys on its handle, or by a press on its
handle and then on the Buttons the held card draws, and all three end in one `onChange` with
where every card is and the move that changed it. It is not
SortableList, which puts one list in order: a Board with one column is not offered, and one
list is a SortableList. It is not TransferList, which chooses a subset of options with Buttons
and whose order is not the person's. It is not DataTable's grouping, whose rows are grouped by a
value the application holds and are never moved by hand. It is not Tree, whose rows nest. A
Board moves one card at a time; it does not move a column, it does not nest cards, and it does
not move several cards at once. There is no substrate and no drag library: the moves are the
engine's (`attachBoard` in `@polymorph/engine`), which every renderer shares, and the HTML drag
and drop API is not used, for SortableList's reasons: it has no touch path and draws its own
picture of the card.

## Anatomy

```
[root — role="group" aria-label]
  [board] (scrolls sideways when the columns do not fit)
    [column — <section>]*
      [header: [title — <h2>] [count] [trailing?]]
      [list — <ul role="list" aria-labelledby>]
        [card — <li data-board-item>]*
          [handle — <button aria-pressed>] [leading?] [text: [title — <a> | <button> | text] [description?]]
          [end?: [meta?] [trailing?]] | [moves: [previous] [Move up] [Move down] [next]] (the held card, not dragged)
      [empty?] (a column with no card)
      [slot] (a drag only)
  [instructions — hidden] [status — role="status"]
```

## API

```ts
interface BoardItem {
  id: string // the card's stable id, unique on the board, which `value` is written in
  title: string // the card's name, the name its handle is given from, and the name of its link or button
  description?: string // one supporting line under the title, two lines at most
  meta?: string // a short trailing fact the application has already formatted
  href?: string // the card opens a page: the title is an `<a href>` whose target covers the card
  onSelect?: () => void // the card is picked: without `href` the title is a `<button>` whose target covers the card; with `href` it is also called on every click of the link
  leading?: ReactNode // one mark before the text: an Avatar, an Icon or an Image; not a control
  trailing?: ReactNode // one governed member after the text: a Badge, a Button, a Menu, a Switch, or an Inline of a few of them
  disabled?: boolean // the card cannot be moved; it moves only as the cards around it do
}

interface BoardColumn {
  id: string // the column's stable id, unique on the board and never a card's id
  title: string // the column's name: its heading, and the name of its list
  items: BoardItem[] // the cards it starts with, in order
  trailing?: ReactNode // one governed member at the header's end: a Button or a Menu
  disabled?: boolean // no card enters it, leaves it or moves in it
}

interface BoardMove {
  id: string // the card that moved
  from: { column: string; index: number } // where it was, the index counted from 0
  to: { column: string; index: number } // where it is now
}

interface BoardMessages {
  handle: (title: string) => string // a card's handle; default "Move {title}"
  instructions: string // how the handle is used, read after its name
  moveUp: string // the held card's Button that moves it one place up; default "Move up"
  moveDown: string // the one that moves it one place down; default "Move down"
  movePrevious: string // the one that moves it to the column before; default "Move to the previous column"
  moveNext: string // the one that moves it to the column after; default "Move to the next column"
  moveTo: (column: string) => string // the move to a named column, which a phone's menu and a screen reader's actions offer; default "Move to {column}"
  empty: string // the line a column with no card shows; default "No cards"
  count: (count: number) => string // the count beside a column's title; default "{count}"
  lifted: (title: string, column: string, position: number, count: number) => string // said when a card is lifted
  moved: (title: string, column: string, position: number, count: number) => string // said each time the held card moves
  dropped: (title: string, column: string, position: number, count: number) => string // said when it is dropped
  cancelled: (title: string, column: string, position: number, count: number) => string // said when it is put back
}

type BoardHeadingLevel = 2 | 3 | 4

interface BoardProps {
  label: string // names the board for a reader: "Sprint 14", not "Board"
  columns: BoardColumn[] // the columns, in order, each with the cards it starts with
  value?: Readonly<Record<string, readonly string[]>> // each column's card ids, in order; controlled when given
  onChange?: (value: Record<string, string[]>, move: BoardMove) => void // where every card is, and the move, when a move changes it
  onNavigate?: (href: string) => void // the routing seam for the cards with an `href` (`link.md` §Routing)
  orientation?: 'horizontal' | 'vertical' // side by side (default), or stacked; a narrow board stacks either way
  headingLevel?: BoardHeadingLevel // the columns' titles' element: 2 renders `<h2>` (default), 3 `<h3>`, 4 `<h4>`
  disabled?: boolean // no card moves: every handle is disabled
  messages?: BoardMessages // the words the board says itself, every key or none
}
```

The columns and their cards are data and not children, because the board draws each card's
handle, its held state and its Buttons, and where each card is is written in the ids. `value` is
read through the columns, with SortableList's forgiving rules: each column's ids are read in
order, and an id no card has, an id already placed, or a column id no column has is passed over;
a card `value` does not place stays in the column whose `items` hold it, after the placed ones.
So a card the application adds appears at the end of its column until the application places
it, and a card can be moved between columns by `value` alone. Without `value` the board holds
where each card is, starting from each column's `items`; once a card has moved, what it holds
wins over `items`, so an application that also moves cards itself (an issue's status changed
from a menu) passes `value`. `onChange` runs once per move that changes anything, on the drop,
and not while the card is held: a card put back, or dropped where it was, calls nothing. `value`
in `onChange` names every column, those the move did not touch included, and `move.to.index` is
the card's index in its column after the move. Angular's output carries a callback's first
argument only (`docs/frameworks.md`), so an Angular Board's `change` is the value, and the move
is read by comparing it with the value before.

`href`, `onSelect` and `onNavigate` are List.Item's, with its names, types and meanings, and
are read as the next section says. `onNavigate` is the board's and not each card's: a board has
one router, and every member whose entries are data takes the router once, as Breadcrumbs,
Timeline and EventCalendar do. A click on a card's link that the browser would follow in this tab
goes to `onNavigate(href)` instead of the browser; without it, the application's navigation
takes it, and with neither the browser follows the link. A card has no `current`: a board shows
where work is, and a card's page or detail opens over or in place of the board, not beside it.

A column's count is the number of its cards, which the board writes beside its title from
`messages.count`. A column with no card shows `messages.empty` in a dashed area where a card can
land; there is no EmptyState inside a board. A board with no column draws nothing, and an
EmptyState stands in its place.

Attributes: the root has `data-orientation` and, when the board is disabled, `data-disabled`.
Each column has `data-board-column` and each card `data-board-item`, set to its id, so a page's
own shortcuts can tell which card focus is in. A column no card enters has `data-disabled`, and
the column a held card would land in from another column has `data-receiving`. A card that
cannot move has `data-disabled`. A card that opens has `data-interactive`, the name List, Table.Row
and Card use, and its link or button has `data-board-part="title"`. The held card has
`data-lifted`, and `data-dragging` while a pointer drags it. A column's slot has `data-visible`
while it is shown. A card springing to its place after a drop has `data-settling`, `held` on
the card that was dropped. A board at rest carries none of the states but `data-disabled`.

## The card that opens

A card with an `href` or an `onSelect` opens; one with neither only reads, and draws its title
as text. One element takes the card's press: the title's `<a>` or `<button>`, stretched over the
card by a pseudo-element. The card is not a control of its own, so the title is one tab stop
with one name, after the handle's, and a trailing control is a separate stop after it.

- **The handle keeps its own press.** It is drawn above the stretched target, inside the card
  only, so it is never drawn above a held card that passes over it. A drag starts only on the
  handle, so a press on the title is never a drag.
- **A press that moves is not a press.** A pointer that presses the title and moves four pixels,
  or eight for a finger or a pen, before it lets go does not open the card: the engine stops that
  click before the card's own handlers, so a person who tries to move a card by its body does not
  open it. A tap on glass drifts further than a mouse's press, so a finger's tap that drifts a
  few pixels still opens the card. The browser does not drag the link (`draggable="false"`),
  because on a board a drag moves a card. A click from a key or from assistive technology always
  opens it.
- **The trailing control stays reachable.** It is drawn above the stretched target, as in a List
  item.
- **A trailing mark that is not a control is part of the card.** The card shows its hover and its
  pointer under a `Badge` as under its text, so a trailing box that holds no control takes no
  press of its own.
- **A trailing box that holds a control takes every press inside it.** The box takes them, and
  not only the control, because a control turns its own pointer events off in some states: a
  `Button` does while it is `loading`. A press on a busy or disabled control then lands on the
  box and does nothing, and never reaches the card's target under it. A mark beside a control in
  the same box, such as a card's Badges beside its Menu, is not part of the card either.
- **The leading mark is under the target.** A press on it is a press on the card.
- **The held card's Buttons are drawn above the target**, and a press on them moves the card.
- **Text under the target cannot be drag-selected.** List and Card accept the same cost for the
  same pattern.

`trailing` holds one governed member, as a List item's does. A card that shows several facts and
its commands passes an `Inline` of them, such as a priority Badge, a due day, an Avatar and a Menu
behind an overflow Button: one member, which the trailing box wraps on the card's end line where
the card is narrow. An application that also offers the card's commands on a right-click keeps
them in this Menu, because a card is data and not an element a ContextMenu wraps.

## Moving a card

Each of the three ways moves the same held card, and nothing in the document moves while it is
held: every card is drawn where it will land with `translate`, so focus stays on the handle and
a framework redraws nothing until the drop. The column the card would land in from another
column is given room at its end, as tall as the card, so its cards make room without leaving
the column. The drop writes every card's place once, through `onChange`, and the cards spring
from where they were drawn to their new places. A card that changed column is drawn anew there,
so its spring and its handle's focus follow its id.

- **A drag.** A pointer pressed on the handle lifts the card once it has moved four pixels, or
  eight for a finger or a pen, so a press that does not move is a press. The handle captures the
  pointer, and `touch-action: none` on the handle means a finger on it moves the card and not the
  page; a finger anywhere else in the card scrolls the page. The card follows the pointer
  anywhere on the board. The column nearest the pointer takes it: its cards make room and its
  slot is drawn where the card will land. Over a column no card enters, the card lands back where
  it started. Within 48 pixels of an edge of the board's sideways scroller, or of the region that
  scrolls the board up and down, that region scrolls, faster the nearer the edge. The card is
  never cut off. The columns do not scroll on their own, so a card that leaves its column is not
  cut off by it. Side by side, the board is a sideways scroller, and a box that scrolls on one
  axis cuts off what passes its edges on both, so the card stops at the board's edges when the
  pointer passes them and goes on following it when it comes back. Stacked, the board does not
  scroll, and the card follows the pointer past it. Releasing the pointer drops the card; a
  cancelled pointer puts it back, and so does Escape, wherever focus is, because a mouse press
  does not focus a button in Safari. After Escape the pointer moves nothing until it is
  released.
- **The keys.** On the handle, Space or Enter lifts the card. ArrowUp and ArrowDown move it one
  place in its column, and Home and End to the column's first and last place. ArrowLeft and
  ArrowRight move it to the column before and the column after, in the reading direction, so in a
  right-to-left document ArrowLeft goes to the column after; it keeps its place, or goes to the
  end of a column that has fewer cards, and a column no card enters is passed over. The keys are
  the same in both orientations. Space or Enter drops the card and Escape puts it back where it
  was, also where focus is on nothing, as Safari leaves it after a mouse press on the handle;
  Escape in a field outside the board is the field's. The board takes Escape before the page's
  own listeners, so a dialog around it does not also close. Tab or any focus that leaves the
  board drops it where it is.
- **A press.** A press on the handle that does not drag (a click, a tap, or a press of Space or
  Enter) lifts the card, and the held card draws four Buttons in the place of its meta and its
  trailing part: Move to the previous column, Move up, Move down and Move to the next column.
  Each moves it once. A Button that cannot move the card, at the top, the bottom, or the first or
  last column that takes cards, is disabled. A second press on the handle, a press outside the
  held card, or focus leaving the board drops it. This is the way to move a card with a single
  pointer and no drag (WCAG 2.5.7).

  Four Buttons are drawn and not a "Move to" Menu with Move up and Move down. Every move is then
  one press, nothing opens over the board, and the Buttons are the held card's own parts, so
  focus never leaves the board while the card is held, which would drop it. A Menu would name the
  columns, which four arrows do not, and it would take a card past several columns at once; on a
  board of a few columns a press per column is short, and the live region names the column after
  every move. The four Buttons are 134 pixels wide with their gaps, which no card of a column of
  the least width, and no card on a phone, holds beside its title. So in a card narrower than a
  wide stacked board's (the Recipes) the Buttons take a line of their own under the text, the
  line the card's trailing part takes: a held card with a trailing part keeps its height, and one
  without grows by that line while it is held. The outer pair moves across columns and the inner
  pair within one; stacked, the outer pair turns to point up and down, chevrons beside the inner
  pair's arrows.

  The web draws no move to a named column, so it never says `messages.moveTo`. The key is in
  `BoardMessages` because the phones' menus and screen readers' actions name each column
  (On iOS and Android below), and one `messages` serves every platform.

A card that cannot move keeps its handle, disabled, so the cards stay aligned; the held card
passes it, and it moves only as the cards around it do. Every card of a column no card enters
cannot move, and the column is passed over by the keys and the Buttons and lands nothing under
a pointer. Cards of different heights take their own heights: a card makes room by the height of
the card that passes it. In a right-to-left document the handle is at the card's start, on the
right, and the first column is on the right.

A board redrawn while a card is held, because its cards changed, puts the card back and keeps
the new cards. An agent's move while a person holds a card puts that card back too, and the live
region says so, before the agent's card moves.

## Orientation

`horizontal` draws the columns side by side, sharing the board's width equally, each at least
`--pm-space-10` × 2 + `--pm-space-7` wide (224 pixels at the standard density) and at most
`--pm-space-10` × 4; when they do not fit at the least width, the board scrolls sideways and the
page does not. The least width puts four columns beside each other in the content of an AppShell
with its rail open in a 1280-pixel window, which is about 990 pixels wide, so a board of the usual
four stages fits a laptop without scrolling. A card in a column of the least width leaves its
title about 160 pixels beside the handle, two or three lines for an issue's title, and its
trailing part a line of its own under the text.

`vertical` stacks the columns, each as wide as the board, which is the form of a list moved to
another list. A board narrower than `36rem` (`docs/layout.md`) stacks its columns whatever its
orientation: there no more than two columns of the least width fit beside each other, so a board
of three or four would scroll sideways at once, and stacked every card is reached by the page's
own scroll. The line is the board's own width, not the viewport's, so a board in a narrow pane
stacks on a wide screen. Stacked, the Buttons that move a card to another column point up and
down.

## On iOS and Android

The columns, the cards, `value` and `onChange` are the same, so a board moved on a phone draws
the same on the web. On a phone, and in a compact window, the columns are stacked, each under its
title, on both platforms: that is how each platform draws grouped rows a person reorders (iOS
Reminders' sections, an Android list with headers), and it is the web's narrow form. In a regular
window (iOS) or an expanded one (Android), a `horizontal` board draws its columns side by side,
scrolling sideways.

- **iOS.** A `List` for each column, always in edit mode, as SortableList's is, under the
  column's header; stacked, and side by side in a horizontal `ScrollView` in a regular window and
  a board at least `36rem` wide. Each column's list is as tall as its cards and does not scroll;
  the board is as tall as its columns where the box it is given lets it be, as in a page's scroll
  view, and scrolls up and down inside a box that is shorter, as a `List` does, so its first
  header is never drawn above the box. A card reorders within its column by its `ForEach`'s
  `onMove` and the system's reorder control. A long press lifts it in the system's drag, by
  `draggable` with its id and the board's own mark as a `Transferable` that only the app's own
  process reads, so no other app and no text field takes a card. Its type is the dynamic type of
  a MIME type of its own, which conforms to data alone and needs no declaration in the app's
  `Info.plist`. Another
  column's `ForEach` takes the card between its cards by `onInsert`, which moves the cards aside;
  the column's header, the room around its list and its empty line take it at the column's end, by
  `dropDestination`. A board takes only a card it lifted, so a card dropped on another board on the
  same screen goes back to where it was. Each column is a list of its own because one `List` with
  a `Section` per column does not move a row from one section to another, and a `ForEach`'s
  `dropDestination` takes no drop beside `onMove`. The card's context menu and VoiceOver's custom
  actions offer Move up, Move down and Move to {column}, named by `messages.moveUp`,
  `messages.moveDown` and `messages.moveTo`. Each column's title is a heading at `headingLevel`
  for VoiceOver.
- **Android.** One `LazyColumn` whose columns are sections of a fixed header row and their cards.
  Side by side, which also needs the board to be at least `36rem` wide, the columns are a `Row`
  that scrolls sideways in a board that scrolls up and down, because a `LazyRow` drops a column
  scrolled out of view while a card from it is held. The board takes a drag from a card's handle
  with the pointer input SortableList's rendering uses, so the drag goes on across the headers
  and the columns: `dragAndDropSource` and `dragAndDropTarget` carry a drag between apps, and do
  not move a lazy list's rows aside as a card passes them. A tap on the handle, or a long press
  on the card, opens the card's moves as a menu, Move up, Move down and Move to {column}, named by
  `messages.moveUp`, `messages.moveDown` and `messages.moveTo`, which TalkBack offers as the
  card's custom actions; `messages.handle` names the long press. A drag's drop says `moved` too.

On both, a screen reader moves a card with its actions, each of which says `moved`, so no card is
lifted, dropped or put back, and the instructions have no phone form, nor the handle's name on
iOS; on Android `headingLevel` has none either, because a section header is a header without a
level.

A card that opens is a row whose tap opens it, as a List item's is on each platform: the tap
calls the card's `onSelect`, and with an `href` it routes as Breadcrumbs' crumbs do, through the
board's `onNavigate` with the `href`, else the environment's URL opener (iOS) or the URI handler
(Android). The row's press covers the card but its trailing part, where an enabled control takes
its own press, and the drag stays on the reorder control (iOS) or the handle (Android), so a tap
on the card is never a drag. The open is the row's default action for VoiceOver and TalkBack, and
the moves stay custom actions beside it. A card that only reads takes no tap.

## Recipes (exact tokens)

| Part | Tokens |
| --- | --- |
| root | `container-type: inline-size` · full width · `position: relative` |
| board | a row of columns · gap `--pm-space-5` · `align-items: stretch`, so the columns are as tall as the tallest · `overflow-x: auto`, which cuts off on both axes, so the engine draws a dragged card inside the board's box · padding-block-end `--pm-space-2`, room for the held card's shadow and a scrollbar |
| board, stacked (`vertical`, or narrower than `36rem`) | a column of columns · gap `--pm-space-5` · no scroller |
| column | `flex: 1 0` (`--pm-space-10` × 2 + `--pm-space-7`), so the columns share the board's width equally · at most `--pm-space-10` × 4 · stacked, the board's width · column · gap `--pm-space-3` · padding `--pm-space-3` · bg `--pm-bg-subtle` · `--pm-radius-lg` · `position: relative`, the slot's containing block |
| header | row · centred · gap `--pm-space-2` · min block-size `--pm-control-height-sm` · padding-inline-start `--pm-space-2` |
| title | the section-heading recipe: `text.xs` · the overline case (`--pm-overline-case`) · its tracking · `--pm-text-secondary` · a word longer than the column breaks |
| count | `text.xs` · `--pm-font-numeric` · `--pm-text-muted` |
| column trailing | `margin-inline-start: auto` |
| list | a column of cards · gap `--pm-space-3` · `position: relative`, the offset parent the engine measures the cards in |
| card | row layout, wrapping, aligned to the start: the handle and the leading mark sit on the title's first line, because a card's text often runs to several lines · gap `--pm-space-3` · padding-block `--pm-space-3` · padding-inline `--pm-space-2` at the start and `--pm-space-4` at the end, so the handle's own inset stands its glyph off the edge · min block-size `--pm-control-height-lg` · bg `--pm-bg-surface` · 1px `--pm-border-subtle` · `--pm-radius-md` · `isolation: isolate`, so the handle is raised above the title's target inside its card only |
| card that opens (`data-interactive`) | `cursor: pointer` · hover, unless held: border `--pm-border-default` |
| title that opens | a link with no underline, or a button with no box, drawn as the title · `::after` absolutely placed over the whole card, the press target · its own ring suppressed · `draggable="false"` |
| card, the title focused | the shared ring's tokens on the card, at the system's offset (`outline-offset: --pm-focus-offset`), as on Card's covering link |
| held card | `z-index: --pm-z-raise` · bg `--pm-bg-raised` · border `transparent` · `--pm-shadow-raised`; while a pointer drags it, `--pm-shadow-overlay` |
| dropped card, settling | `z-index: --pm-z-raise` · bg `--pm-bg-raised`, until it lands |
| handle | SortableList's handle, as a square of `--pm-control-height-sm` centred on the title's first line · `position: relative` · `z-index: --pm-z-raise`, above the title's target · `--pm-radius-sm` · glyph `--pm-text-muted` · hover glyph `--pm-text-primary` on `--pm-bg-subtle` · `touch-action: none` · `cursor: grab`, `grabbing` while dragging · the shared focus ring |
| held handle | glyph `--pm-accent-text` on `--pm-accent-subtle` |
| disabled handle | glyph `--pm-text-disabled` · `cursor: not-allowed` |
| text, title, description, meta | as in SortableList: title `text.sm` `--pm-text-primary`; description and meta `text.xs` `--pm-text-secondary`; a description of two lines at most; the text grows from `--pm-space-10` × 2, or from what the card leaves beside the handle and a leading mark of up to the handle's width where that is less, so the text stays on the handle's line; a word longer than the card breaks |
| leading | as tall as the title's first line, a taller mark centred on it |
| end | a line of its own under the text (`flex-basis: 100%`) when it holds a trailing part · its parts at the card's end, centred on each other · gap `--pm-space-3` · wraps, a row gap of `--pm-space-2`, so it is never wider than the card · at least as tall as the title's first line · an end with a meta alone stands beside the text where the two fit (`margin-inline-start: auto`), and takes a line of its own where they do not · hidden on the card held by a press or the keys; a card a pointer drags keeps it |
| trailing | `position: relative`, above the title's target · shrinks on its line, so an Inline in it wraps · `pointer-events: none` unless it holds a control (`a`, `button`, `input`, `select`, `textarea`, `label`, `summary`, `[tabindex]`), when it takes every press inside it |
| moves | four ghost neutral `sm` icon-only Buttons on a line of their own under the text, at the card's end, where the end's line is · gap `--pm-space-1` · `position: relative`, above the title's target |
| a stacked board at least `30rem` wide (`vertical`) | each card is a row of the board's width, as a SortableList row: the end and the moves stand beside the text where they fit (`margin-inline-start: auto`), the moves centred on the title's first line, and take a line of their own at the card's end where they do not |
| empty | centred · min block-size `--pm-control-height-lg` · padding `--pm-space-3` · 1px dashed `--pm-border-default` · `--pm-radius-md` · `text.sm` `--pm-text-muted` · hidden while the column is receiving, where the slot stands in its place |
| slot | 1px dashed `--pm-border-strong` · `--pm-radius-md` · the dragged card's height, inset as the list is, where it will land |
| status | visually hidden |

## States

| Entry | Render | Expect |
| --- | --- | --- |
| default — a kanban board of four columns | four columns of short cards | handles `aria-pressed="false"` |
| cards with more — a description, a meta, a leading Avatar and a trailing Badge | three columns | the trailing members keep their own tab stops |
| cards that open — each title opens the card, with its Badge and its Menu at the end | cards with `href`, one with `onSelect`, a trailing `Inline` of a Badge and a Menu, and `onNavigate` | links and a button with `data-board-part="title"`; the cards `data-interactive` |
| an empty column — it shows where a card can land | one column with no card | its `messages.empty` line |
| a column with an action — an add Button at each header's end | `trailing` on each column | — |
| vertical — two lists stacked, a list to another list | `orientation="vertical"` | root `data-orientation="vertical"` |
| a fixed card and a closed column — one card cannot move and no card enters Done | a card `disabled` and a column `disabled` | the card and the column `data-disabled` |
| disabled — no card moves | `disabled` | root `data-disabled` |
| controlled — the application holds where each card is | `value` and `onChange` | — |
| lifted — a card held, with its Move Buttons | the second card's handle pressed | `data-lifted`, the four Buttons |
| a long title — it wraps, so the board does not widen the page | one unbroken title | no sideways scroll beyond the board's own |
| empty — an EmptyState stands in its place | no columns | renders nothing |

`requiredSelectors`: `:hover` (a handle's and a card's that opens), `:focus-visible` (a handle's and a title's), `[data-lifted]`, `[data-dragging]`,
`[data-settling='held']`, `[data-visible]`, `[data-receiving]`. A drag, a receiving column and a
settling card exist only during a gesture, so no entry reaches them.

## Motion

The cards move on `sortablelist.reflow` by reference (the `default` spring on `translate`), on
both axes: the cards making room for the held one, the held card moving by a key or a Button,
within its column or to another, and every card springing from where it was drawn to its place
after the drop. A spring starts from where the card is on screen and keeps its speed, so a card
that is moving when the next key comes is never drawn twice. The dragged card follows the pointer
with no motion. The room a receiving column is given and the empty line it hides appear at once:
the column is where the card will land, and its cards spring to make room. Under reduced motion,
or the `none` temperament, every card is drawn at its place at once. The handle's hover, the
hover of a card that opens and the held card's surface use the shared colour feedback
(`stateFeedback`). Nothing scales: a card that opens does not grow under the pointer, because it
moves only when a person moves it.

## Icons

`drag` on each handle, decorative, as the handle is named by its `aria-label`. `up` and `down`
on the held card's Move up and Move down, and `previous` and `next` on its Buttons that move it
to the column before and after, each named by its message. The set has no directional pair for
the columns, so `previous` and `next` are mirrored in a right-to-left document, and turned to
point up and down where the columns are stacked.

## A11y

The root is a group named by `label`. Each column is a `<section>` with no name of its own, so
the board is not a run of landmarks; its title is a heading at `headingLevel`, so a screen reader
moves between columns by heading. The column's
cards are a `<ul role="list">` named by the same title, so a reader hears the column's name and
its card count when entering it; the role is written because a browser drops a list's semantics
when its markers are removed. The count beside the title is hidden from the tree, because the
list says it. A column with no card says `messages.empty` after its heading.

Each card's handle is a `<button>` named "Move {title}", the card's first tab stop, described by
the instructions, a hidden element every handle's `aria-describedby` names. The handle is a
toggle: `aria-pressed` is true while its card is held. The title, the description and the meta
follow the handle in reading order. The title of a card that opens is a real `<a href>` or
`<button>`, named by the title text, the card's second tab stop; Enter on it opens the card, and
Space on its button does too. A card that only reads has no second stop. A trailing control keeps
its own name and tab stop, in a card and in a column's header.

Each lift, move, drop and put-back is said in one `role="status"` region, with the card's title,
its column's title, its position in that column and the column's count ("Fix the sign-in loop
moved to In progress, position 2 of 4."), from `messages`. The region is in the document before
the first move, so its first message is heard. Focus stays on the handle through every move. The
handle is the same element after a drop within its column; after a drop in another column the
card is drawn anew there and its handle takes focus, so a reader stays on the card. A Button that
becomes disabled at an end passes focus to the handle first.

```contract
role root group
name root from label
role list list
attr handle aria-pressed=false when default
attr handle aria-describedby when default
attr held aria-pressed=true when lifted
key Enter activates on handle when default
key Space activates on handle when default
key ArrowDown nothing on handle when default
key ArrowRight nothing on handle when default
key Escape activates on held when lifted
announces live:polite when default
role title link when cards that open
name title from children when cards that open
key Enter activates on title when cards that open
```

## Agent

An agent reads where every card is, moves a card and opens one. `columns` lists every column in
order, each with its id, its title, whether it is disabled and its cards in order, each card
with its id, its title and whether it is disabled. `places` lists everywhere a card can be named
for a move: every card, by its id with its title as the label, then every column, by its id
with its title as the label. `move` takes two ids among `places`, the card to move and where it
goes: a card, whose place it takes, or a column, whose end it goes to. `["fix-login",
"review-copy"]` moves Fix the sign-in loop to where Review the copy is, in Review the copy's
column, and the cards from there make room; `["fix-login", "done"]` moves it to the end of
Done, which is how a card reaches a column with no card. A card already where it is sent changes
nothing. The move commits as a drop does, so it calls `onChange` once with where every card is
and the move, and a controlled board changes when the application passes the new `value`. A card
that cannot move, a card of a column no card enters and such a column are disabled places,
refused in either position, so an agent does not move a fixed card and does not name one as the
place to take; it names the card next to it, or the column.

`cards` lists the cards that open, in the board's order, each by its id with its title as the
label; a card that only reads is not among them, as a List item that is only read is not a
choice. `choose` takes the id of one and presses its title's link or button with its own click,
as List's `choose` presses an item's, so the card's `onSelect` runs and the board's `onNavigate`
routes a link, or the browser follows it and the page the agent acts on is left, as for a
person's press. A card that cannot move still opens, so `cards` marks none disabled.

A disabled board lists no action, as every disabled member: an agent reads it and neither moves
nor opens a card on it. The Move Buttons are the member's own parts and are drawn only while a
card is held, so the member withholds nothing else; a trailing control in a card or a column's
header is the application's and registers on its own.

```agent
state columns list
state places choices
state cards choices
state disabled boolean
action move ids among places calls onChange
action choose id among cards presses title when cards that open
```
