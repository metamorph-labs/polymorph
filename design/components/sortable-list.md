# SortableList

A SortableList is a list a person puts in order: priorities, the columns of a table, the
sections of a page, a playlist, the steps of a checklist. Its rows read as a List's do, from the
same fields, and each row has a handle at its start that moves it. A row moves by a drag of its
handle, by the keys on its handle, or by a press on its handle and then on a Move up or Move down
Button, and all three end in one `onChange` with the new order of ids. It is not List, whose
order is the application's and whose rows are read, followed or picked. It is not DataTable,
whose sort orders rows by a column's values; here the order is the person's and no value decides
it. It is not Tree, whose rows nest. A SortableList moves one row at a time within one list: it
does not move a row to another list, it does not nest rows, and it does not move several rows
at once. There is no substrate and no drag library: the moves are the engine's
(`attachSortable` in `@polymorph/engine`), which every renderer shares, and the HTML drag and
drop API is not used, because it has no touch path and draws its own picture of the row.

A row that moves to another list is a card on a Board (`board.md`): named columns, each a list,
whose cards move within a column and between columns by the same three ways, through the same
engine. A Board with one column is not offered, because one list is a SortableList, and a
SortableList takes nothing from Board: its props, its keys and its rows stay as they are.

## Anatomy

```
[root]
  [list — <ul role="list" aria-label>]
    [item — <li data-sortable-item>]*
      [handle — <button aria-pressed>] [leading?] [text: [title] [description?]]
      [end?: [meta?] [trailing?]] | [moves: [Move up] [Move down]] (the held row, not dragged)
    [slot] (a drag only)
  [instructions — hidden] [status — role="status"]
```

## API

```ts
interface SortableListItem {
  id: string // the row's stable id, which the order is written in
  title: string // the row's name, and the name its handle is given from
  description?: string // one supporting line under the title, two lines at most
  meta?: string // a short trailing fact the application has already formatted
  leading?: ReactNode // one mark before the text: an Avatar, an Icon or an Image
  trailing?: ReactNode // one governed member after the text: a Badge, a Button, a Menu or a Switch
  disabled?: boolean // the row cannot be moved; it moves only as the rows around it do
}

interface SortableListMessages {
  handle: (title: string) => string // a row's handle; default "Move {title}"
  instructions: string // how the handle is used, read after its name
  moveUp: string // the held row's Button that moves it one place up; default "Move up"
  moveDown: string // the held row's Button that moves it one place down; default "Move down"
  lifted: (title: string, position: number, count: number) => string // said when a row is lifted
  moved: (title: string, position: number, count: number) => string // said each time the held row moves
  dropped: (title: string, position: number, count: number) => string // said when the held row is dropped
  cancelled: (title: string, position: number, count: number) => string // said when it is put back
}

interface SortableListProps {
  label: string // names the list for a reader: "Column order", not "List"
  items: SortableListItem[] // the rows, as data with stable ids, in the order they start in
  value?: readonly string[] // the order, as ids; controlled when given
  onChange?: (order: string[]) => void // the new order of every row's id, when a move changes it
  disabled?: boolean // no row moves: every handle is disabled
  messages?: SortableListMessages // the words the list says itself, every key or none
}
```

The rows are data and not children, because the list draws each row's handle, its held state
and its Move Buttons, and the order is written in the rows' ids. `value` is read through the
rows: an id no item has is passed over, and an item the order leaves out follows the rest, so a
row the application adds appears at the end until the application places it. Without `value`
the list holds the order, starting from the order of `items`. `onChange` runs once per move that
changes the order, on the drop, and not while the row is held: a row put back, or dropped where
it was, calls nothing.

Attributes: the root has `data-disabled` when the list is disabled. A row that cannot move has
`data-disabled`. The held row has `data-lifted`, and `data-dragging` while a pointer drags it.
The slot has `data-visible` while it is shown. A row springing to its place after a drop has
`data-settling`, `held` on the row that was dropped. A list at rest carries none of these.

## Moving a row

Each of the three ways moves the same held row, and the rows in the document do not move while
it is held: every row is drawn where it will land with `translate`, so focus stays on the handle
and a framework redraws nothing until the drop. The drop writes the new order once, through
`onChange`, and the rows spring from where they were drawn to their new places.

- **A drag.** A pointer pressed on the handle lifts the row once it has moved four pixels, or
  eight for a finger or a pen, whose tap drifts further, so a press that does not move is a
  press. The handle captures the pointer, and `touch-action: none` on the handle means a finger
  on it moves the row and not the page; a finger anywhere else in the row scrolls the page. The
  row follows the pointer within the list, the rows it passes make room, and the slot is drawn
  where it will land. Near the top or the bottom of the scrolling container, within 48 pixels,
  the container scrolls, faster the nearer the edge. Releasing the pointer drops the row; a
  cancelled pointer puts it back, and so does Escape, wherever focus is, because a mouse press
  does not focus a button in Safari. After Escape the pointer moves nothing until it is
  released.
- **The keys.** On the handle, Space or Enter lifts the row, ArrowUp and ArrowDown move it one
  place, Home and End move it to the first and the last place, Space or Enter drops it and Escape
  puts it back where it was, also where focus is on nothing, as Safari leaves it after a mouse
  press on the handle; Escape in a field outside the list is the field's. The list takes Escape
  before the page's own listeners, so a dialog around it does not also close. Tab or any focus
  that leaves the list drops it where it is.
- **A press.** A press on the handle that does not drag (a click, a tap, or a press of Space or
  Enter) lifts the row, and the held row draws Move up and Move down Buttons where its meta and
  its trailing part were. Each moves it one place; at the top and the bottom the Button that
  cannot move it is disabled. A second press on the handle, a press outside the held row, or focus
  leaving the list drops it. This is the way to move a row with a single pointer and no drag
  (WCAG 2.5.7).

A row that cannot move keeps its handle in the row, disabled, so the rows stay aligned; the held
row passes it, and it moves only as the rows around it do. Rows of different heights take their
own heights: a row makes room by the height of the row that passes it. In a right-to-left
document the handle is at the row's start, on the right.

A list redrawn while a row is held, because its rows changed, puts the row back and keeps the
new rows. An agent's move while a person holds a row puts that row back too, and the live region
says so, before the agent's row moves.

## Recipes (exact tokens)

| Part | Tokens |
| --- | --- |
| root | `position: relative` · `margin-inline: calc(−1 × --pm-surface-bleed)` and `--pm-list-edge: max(--pm-space-4, --pm-surface-bleed)`, as in List, so inside a Card the rows reach the card's edges |
| list | a column with no gap · `position: relative`, the offset parent the engine measures the rows in |
| item | as List's row: row layout, centred, wrapping · gap `--pm-space-3` · padding-block `--pm-space-3` · padding-inline `calc(--pm-list-edge − --pm-space-2)` at the start and `--pm-list-edge` at the end, so the handle's own inset stands its glyph where List's text would start · min block-size `--pm-control-height-lg` |
| item rule | `inset 0 1px 0 0 --pm-border-subtle` as a shadow on every row after the first *(a border would make a row one pixel taller in some places than in others, and a row drawn first while it moves would change height)* |
| held item | `z-index: --pm-z-raise` · bg `--pm-bg-raised` · `--pm-radius-md` · `--pm-shadow-raised`; while a pointer drags it, `--pm-shadow-overlay` |
| dropped item, settling | `z-index: --pm-z-raise` · bg `--pm-bg-raised` · `--pm-radius-md`, until it lands |
| handle | width `--pm-control-height-sm` · the row's height less `--pm-space-2` above and below · `--pm-radius-sm` · glyph `--pm-text-muted` · hover glyph `--pm-text-primary` on `--pm-bg-subtle` · `touch-action: none` · `cursor: grab`, `grabbing` while dragging · the shared focus ring |
| held handle | glyph `--pm-accent-text` on `--pm-accent-subtle` |
| disabled handle | glyph `--pm-text-disabled` · `cursor: not-allowed` |
| text, title, description, meta | as in List: title `text.sm` `--pm-text-primary`; description and meta `text.xs` `--pm-text-secondary`; a description of two lines at most; a word longer than the row breaks |
| end | as in List: never shrinks · gap `--pm-space-3` · `margin-inline-start: auto` · hidden on the held row |
| moves | two ghost neutral `sm` icon-only Buttons · gap `--pm-space-1` · `margin-inline-start: auto` |
| slot | bg `--pm-bg-subtle` · `1px dashed --pm-border-default` · `--pm-radius-md` · the dragged row's height, where it will land |
| status | visually hidden |

## States

| Entry | Render | Expect |
| --- | --- | --- |
| default — the columns of a table, in the order a person set | five rows, titles only | handles `aria-pressed="false"` |
| a playlist — a description and a meta on each row | three rows with `description` and `meta` | — |
| a rota — a leading Avatar and a trailing Switch on each row | three rows | the Switch keeps its own tab stop |
| rows of different heights — a long description wraps to two lines | three rows, one with a long description and a trailing Badge | — |
| a fixed row — the first column cannot move | five rows, the first `disabled` | the first row `data-disabled` |
| disabled — no row moves | `disabled` | root `data-disabled` |
| controlled — the application holds the order | `value` and `onChange` | — |
| lifted — a row held, with its Move up and Move down | the second row pressed | `data-lifted`, the Move Buttons |
| a long title — it wraps, so the list does not widen the page | one unbroken title | no sideways scroll |
| empty — an EmptyState stands in its place | no items | renders nothing |

`requiredSelectors`: `:hover`, `:focus-visible`, `[data-lifted]`, `[data-dragging]`,
`[data-settling='held']`, `[data-visible]`. A drag and a settling row exist only during a
gesture, so no entry reaches them.

## Motion

`sortablelist.reflow` (the `default` spring on `translate`) moves the rows: the rows making room
for the held one, the held row moving by a key or a Button, and every row springing from where it
was drawn to its place after the drop. A spring starts from where the row is on screen and keeps
its speed, so a row that is moving when the next key comes is never drawn twice. The dragged row
follows the pointer with no motion. Under reduced motion, or the `none` temperament, every row is
drawn at its place at once. The handle's hover and the held row's surface use the shared colour
feedback (`stateFeedback`). Nothing scales.

## Icons

`drag` on each handle, decorative, as the handle is named by its `aria-label`. `up` and `down`
on the held row's Move Buttons, named by `messages.moveUp` and `messages.moveDown`.

## A11y

A `<ul role="list" aria-label>` of `<li>`, so a screen reader announces the list by name with its
row count. The role is written because a browser drops a list's semantics when its markers are
removed. Each row's handle is a `<button>` named "Move {title}", the row's one tab stop of its
own, described by the instructions, a hidden element every handle's `aria-describedby` names.
The handle is a toggle: `aria-pressed` is true while its row is held. The title, the description
and the meta follow the handle in reading order. A trailing control keeps its own name and tab
stop.

Each lift, move, drop and put-back is said in one `role="status"` region, with the row's title,
its position and the count ("Status moved to position 3 of 5."), from `messages`. The region is
in the document before the first move, so its first message is heard. Focus stays on the handle
through every move, and the handle is the same element after the drop, so a reader keeps their
place. A Move Button that becomes disabled at an end passes focus to the handle first.

```contract
role list list
name list from label
attr handle aria-pressed=false when default
attr handle aria-describedby when default
attr held aria-pressed=true when lifted
key Enter activates on handle when default
key Space activates on handle when default
key ArrowDown nothing on handle when default
key Escape activates on held when lifted
announces live:polite when default
```

## Agent

An agent reads the order and moves a row. `items` lists every row in the order drawn, each by
its id with its title as the label; a row that cannot move is a disabled choice. `move` takes two
ids, the row to move and the row whose place it takes: `["status", "name"]` moves Status to
where Name is, and Name and the rows after it make room. The move commits as a drop does, so it
calls `onChange` once with the new order, and a controlled list changes when the application
passes the new `value`. A disabled choice is refused in either place, so an agent does not move
a fixed row and does not name one as the place to take; it names the row next to it instead. A
disabled list lists no action. The Move Buttons are the member's own parts and are drawn only
while a row is held, so the member withholds nothing else.

```agent
state items choices
state disabled boolean
action move ids calls onChange
```
