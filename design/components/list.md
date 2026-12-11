# List

A List is a column of items of one kind, such as notifications, search results, accounts or
the records beside a detail pane. Each item has a title, and may have a leading mark, a line of
supporting text, a trailing fact and a trailing control. An item is read, or it navigates, or
it is picked. It is not Table: a table compares the same fields down its columns, and a list
item is read as one thing. It is the form a table's rows take where there is no width for
columns. It is not Menu, whose items are commands behind a trigger, and it is not Timeline,
whose entries are past events in order, each drawn on a rail with its time. There is no substrate: a `<ul>`
of rows.

## Anatomy

```
[List — <ul aria-label>]
  [List.Item — <li>]*
    [leading?] [text: [title — <a> | <button> | text] [description?]] [end?: [meta?] [trailing?] [more?]]
    [tray?: [action — <button>]* ] — one per edge that has an action, on the web only
```

`more` is the row's menu of actions: a Menu behind a ghost icon-only Button, drawn when the item
has any action. Each `tray` holds the buttons a touch swipe shows at one edge of the row.

## API

| Component | Prop | Type | Notes |
| --- | --- | --- | --- |
| `List` | `label` | `string` required | names the list for a reader: "Notifications", not "List". A page often has several lists, and a reader tells them apart by name |
| | `children` | `List.Item`s | |
| `List.Item` | `title` | `string` required | the item's name, and the accessible name of its link or button |
| | `description` | `string` | supporting text under the title. On the web it wraps to two lines at most and ends in an ellipsis; the whole text stays in the document, so it stays the item's description to assistive technology. The SwiftUI and Compose rows draw it whole |
| | `meta` | `string` | a short trailing fact the application has already formatted: a time, a count, a size |
| | `href` | `string` | the item navigates: the title is an `<a href>` whose target covers the row |
| | `onNavigate` | `(href: string) => void` | with `href` only: the routing seam (`link.md` §Routing). A click the browser would follow in this tab goes to `onNavigate(href)` instead of the browser |
| | `onSelect` | `() => void` | the item is picked. Without `href` the title is a `<button>` whose target covers the row. With `href` it is also called on every click of the link, one that opens a new tab included, so a router uses `onNavigate` there |
| | `current` | `boolean` | the item whose page or detail is open. At most one per list. It has no effect on an item that is only read |
| | `leading` | `ReactNode` | one mark before the text: an `Avatar`, an `Icon` or an `Image`. Not a control, because the row's target covers it |
| | `trailing` | `ReactNode` | one governed member after the text: a `Badge`, a `Button`, a `Menu` or a `Switch`. A control stays above the row's target and takes its own press, and in no state lets one through to the row. A press on a mark that is not a control is a press on the row |
| | `leadingActions` | `ListItemAction[]` | the actions at the row's start edge: the left, and the right on a page read right to left. A swipe toward the row's end shows them on a touch screen and on a phone (the section below) |
| | `trailingActions` | `ListItemAction[]` | the actions at the row's end edge. A swipe toward the row's start shows them. The destructive action of a row goes here, as it does in the platforms' own rows |
| | `actionsLabel` | `(title: string) => string` | the accessible name of the control that opens the row's menu of actions; default `` (title) => `More actions for ${title}` `` *(the localisation seam. A function, because the title is data and the sentence around it comes from the message catalogue. The name holds the title because a list holds one such control per row, and a screen reader that lists a page's buttons reads each name without its row)* |

```ts
interface ListItemAction {
  id: string // stable across renders; an agent runs an action by it
  label: string // the words of its menu entry and of its button in the swipe
  icon?: IconRole // drawn in the menu entry and above the label in the swipe
  tone?: 'neutral' | 'danger' // danger for an action that destroys something
  disabled?: boolean // listed in the menu, disabled; left out of the swipe
  onSelect: () => void
}
```

An action is Toolbar's command without `pressed`, and Menu's command entry with an `id`, so an
application can pass one list to a List.Item, a Toolbar and a Menu. Pass one or two actions per
edge: a swipe shows the first three enabled actions of an edge, and the row's menu lists every
action, so a fourth is reached through the menu alone.

Attributes: an item that navigates or is picked has `data-interactive`, the name Table.Row and
Card use. The current item has `data-current`, and its link or button has `aria-current`:
`page` on a link, `true` on a button. An item that is only read carries neither, with
`current` or without: it has no link or button to carry `aria-current`, and a filled row would
say to the eye what nothing says to a screen reader.

An item with an action has `data-actions`. The engine's swipe writes `data-swipe="leading"` or
`"trailing"` on the item while a swipe shows that edge's tray, and removes it when the tray has
closed. The row's menu box has `data-list-part="more"`, and each tray `data-swipe-tray="leading"`
or `"trailing"`. An item with no action renders as it does without these props, attribute for
attribute.

A List picks one item at most. A set of picked rows with actions on the set is DataTable's
selection, and a set of choices in a form is CheckboxGroup.

A list has no groups of its own. A grouped list is several Lists, each under its own
`Heading`, because a group is a list with a name and a List already has one.

An empty list draws nothing. A view with nothing to show is an EmptyState, which the
application renders in the list's place. A list that loads further windows puts a
`CursorPagination` with `mode="append"` under it.

## The interactive item

One element takes the row's press: the title's `<a>` or `<button>`, stretched over the row by
a pseudo-element. The row is not a control of its own, so there is one tab stop and one name
per item, and a trailing control is a second, separate stop.

- **The trailing control stays reachable.** It is drawn above the stretched target. Card's
  stretched link covers its whole surface and has no such part, which is why a card with inner
  controls is refused there and a list item with one is not.
- **A trailing mark that is not a control is part of the row.** The row shows its hover fill
  and its pointer under a `Badge` as under its text, so a trailing box that holds no control
  takes no press of its own (`pointer-events: none`).
- **A trailing box that holds a control takes every press inside it.** The box takes them, and
  not only the control, because a control turns its own pointer events off in some states: a
  `Button` does while it is `loading`. A press on a busy or disabled control then lands on the
  box and does nothing, and never reaches the row's target under it. A mark beside a control
  in the same box is not part of the row either.
- **The leading mark is under the target.** A press on it is a press on the row.
- **Text under the target cannot be drag-selected.** Card accepts the same cost for the same
  pattern.

## Actions on a row

A row's actions are commands on the thing the row stands for: archive a message, pin a thread,
delete a file. They are not the row's own press, which reads, navigates or picks.

**Every action is in the row's menu.** On the web, an item with any action draws a `more`
control in its end box, after `trailing`: a `Menu` behind a `Button` with `variant="ghost"`,
`tone="neutral"`, `size="sm"`, `iconOnly` and the `overflow` icon, named by
`actionsLabel(title)`. The menu lists the leading actions and then the trailing ones, each as a
command entry with its label, icon, tone and disabled state, and opens aligned to the row's end.
This is the path for the keyboard, the mouse, a screen reader and an agent, and it is there at
every width and on every pointer. The control is a second tab stop in the row, as a trailing
control is, and it stays above the row's target, so a press on it never reaches the row.

**A touch swipe shows an edge's actions.** On a touch screen and with a pen, a horizontal drag on
the row slides its content and shows the tray of the edge it uncovers: a swipe toward the row's
start shows the trailing actions at its end, and a swipe toward its end shows the leading actions
at its start. Right to left, both mirror. A tray holds the first three enabled actions of its
edge, the first at the row's edge. The engine's convention takes the gesture
(`packages/engine/src/conventions/swipe-actions.ts`), and every renderer calls it.

- **The axis is decided in the first pixels.** A drag becomes a swipe once it has moved 8 pixels
  and more across than down; one that moves more down is the page's scroll. The row sets
  `touch-action: pan-y pinch-zoom`, so the page still scrolls and zooms under a finger on it, and
  the browser gives the row only the sideways moves.
- **Release decides.** A swipe released past half of the tray's width, or flicked toward it,
  leaves the tray open; any other release closes it. The content never moves further than the
  tray is wide, and an edge with no enabled action does not move.
- **A press on a tray's button runs its action and closes the tray.**
- **The tray closes on** a press anywhere outside it, Escape, the page scrolling, or focus moving
  outside the row. A press on the open row's content closes the tray and is not a press on the
  row: it neither follows the link nor picks the item, because the person was looking at the
  actions. A new swipe on an open row moves it from where it is.
- **A full swipe does not run an action.** A swipe released at any length leaves the tray open
  and runs nothing. A sideways drag is an inaccurate gesture, and on the web it is easy to make
  while scrolling, so a destructive action never runs from one.
- **A mouse does not swipe.** A mouse's drag on a row is left to the browser, and the menu is the
  mouse's path.

**The tray is not a second way in for assistive technology.** The menu already offers every
action, by name, to every person, so the tray's buttons are `tabindex="-1"` and the tray is
`aria-hidden="true"`. A closed tray is `visibility: hidden`, so it takes no press and no focus
and is not in the accessibility tree. An open one takes a finger's press. The tray's buttons are
never a tab stop, so no element hidden from a screen reader ever takes focus from the keyboard
(axe's `aria-hidden-focus`). A disabled action is not drawn in the tray: a slab under a finger
that does nothing when pressed reads as a fault, and the menu lists the action disabled.

**More than three.** A swipe shows the first three enabled actions of an edge, and the row's
menu lists them all. Three is what a phone's row holds beside a finger: on a 320-pixel phone
three buttons leave the row's content a third of its width.

**On iOS** the actions are the platform's own swipe actions. `PMList.Item` is an `HStack` inside
the `PMList`'s `VStack`, and SwiftUI's `swipeActions(edge:allowsFullSwipe:content:)` takes effect
only on a row of a SwiftUI `List`. An item with an action therefore lives in a SwiftUI `List`:
when one of its items has an action, `PMList` draws its rows in a `List` with
`.listStyle(.plain)`, each row, one with actions or not, with its own insets
(`listRowInsets(EdgeInsets())`), its separator hidden (`listRowSeparator(.hidden)`, because the
recipe's rule is the one drawn) and its background clear, and keeps its `VStack` otherwise. A
swipe moves a row's rule with its content, as it moves the platform's own separator. A `List`
takes the height it is offered rather than its rows' height, so each row reports its height and
the `List` takes their sum, as Board's columns do. From iOS 18 each item marks whether it has an
action with a container value, which `PMList` reads from its subviews (`Group(subviews:)`) before
it draws them, so each item is drawn once, and its `.task` and `.onAppear` run once. iOS 17 has
no container values: there the items report it through a preference once laid out, and the
`VStack` stays in the layout under the `List`, `.hidden()`, which draws nothing and leaves it out
of the accessibility tree, to give it its size, so each item is drawn twice. The `List` does not
scroll (`scrollDisabled`), so a `PMList` with actions sits in the screen's own scroll as one
without them does. Where nothing scrolls the page, as in an image rendered of the member, the
`VStack` is drawn.
`swipeActions(edge: .leading, allowsFullSwipe: false)` holds the first three enabled leading
actions and `edge: .trailing` the trailing ones, each a `Button` with its label and icon. iOS
draws a swipe action's label white whatever its style says, so each fill must hold white text in
both modes. A `danger` action is tinted with `danger.solid`, which the theme pairs with white
(`danger.contrast`). It takes no role in the swipe: a destructive role there removes the row from
the `List` at once, whatever the app's data says, and the row is to stay until the app's data
drops it. A `neutral` action is tinted with the fill the theme holds white text on in each mode:
`bg.inverse`, whose `text.inverse` is white, in light mode, and `neutral.subtle` in dark mode,
where `bg.inverse` is near white and Badge's soft neutral holds `text.secondary`, and so the
brighter near-white text, on `neutral.subtle`. The platform's own action fill is a pale grey in
light mode, under which a white label fails the contrast law. `allowsFullSwipe` is `false` on
both edges, for the web's reason. VoiceOver offers each swipe action as one of the row's actions in its rotor, which
`swipeActions` provides. The no-gesture path is `.contextMenu` on the row, which lists every action, leading
then trailing, with its disabled state and `role: .destructive` for `danger`: a long press, a
secondary click with a pointer, and the Keyboard's context menu open it. iOS draws no `more`
control: the platform's own rows have none, and the context menu and VoiceOver's actions are its
paths. A disabled action is in the context menu, disabled, and not among the swipe actions. iOS
does not read `actionsLabel`: VoiceOver names the context menu's own action, and each swipe action
by its label, so the field is declared undrawn on iOS (`packages/native/src/undrawn.ts`).

**On Android** the actions follow Material's swipe-to-reveal pattern. Material 3's
`SwipeToDismissBox` commits its action on a full swipe and has no open resting state, so it is not
used: the row's content is moved between two anchors on each edge with actions, closed and open
at the tray's width (`AnchoredDraggableState`, the platform's documented way to reveal actions),
and the open edge's tray moves in from that edge beside the content, at the row's height, as the
web's does. The tray is not drawn behind the content, because a List draws no surface of its own
to cover it with. A release past half of the tray's width, or a fling toward it, settles open,
and any other release closes, on the `list.swipe` spring. The row takes a horizontal drag only
where the content can move: a drag toward an edge with no enabled action is left to what holds
the row, so a pager or a row that scrolls sideways still moves under it.
`Modifier.anchoredDraggable` takes every horizontal drag past the touch slop, whether its anchors
let the content move or not, so the row's own drag feeds the state instead. A tray holds the first three enabled actions of its edge, each a button with its icon
above its label, filled as the web's tray buttons are, at least the 48dp hit target wide. A
press elsewhere in the List, another row's swipe, a scroll that moves the row, or a press on its
content closes it. TalkBack gets every action as one of the row's custom actions
(`semantics { customActions = … }`), leading then trailing, a disabled one left out, which is the
no-gesture path for a screen reader. A long press on the row, a secondary click with a pointer,
and the keyboard's context menu key open Menu's anchored panel on the row (`PMMenuPresentation`,
at the press's point), which lists every action, with its disabled state and the `danger` tone;
the long press's label for TalkBack (`onLongClickLabel`) is `actionsLabel(title)`. An item that
is only read and has actions takes keyboard focus, so the key reaches it. Android draws no `more`
control either, for the reason iOS does not. Right to left, the edges mirror, as the layout
direction does.

## Recipes (exact tokens)

| Part | Tokens |
| --- | --- |
| list | a column with no gap. Items are separated by `1px solid --pm-border-subtle`; the first item draws none, because the surface the list sits in is the outer boundary · `margin-inline: calc(−1 × --pm-surface-bleed)` *(inside a Card the list reaches the card's edges, so a row's rule and fill cross the whole card; anywhere else the bleed is nothing)* |
| item | row layout, centred, wrapping · gap `--pm-space-3` · padding-block `--pm-space-3` · padding-inline `--pm-list-edge`, which is `max(--pm-space-4, --pm-surface-bleed)`, so inside a Card a row's text starts where the card's title does · min block-size `--pm-control-height-lg`, so a one-line item is a full target · `--pm-surface-bleed: --pm-space-0`, so what a row holds stays inside the row |
| text column | grows from a measure of `min(calc(--pm-space-10 × 2), 60%)` and takes the free width · gap `--pm-space-1` · a word longer than the row breaks, so an item never widens its container |
| title | `text.sm` quartet · `--pm-text-primary` · no underline on a link |
| description | `text.xs` quartet · `--pm-text-secondary` · two lines at most, then an ellipsis (`-webkit-line-clamp: 2`) *(a description summarises the item, and the item is where the whole text is read; a third line makes a list of rows a list of paragraphs)* |
| end | the box around the meta and the trailing part, drawn when the item has either · a row · gap `--pm-space-3` · never shrinks · `margin-inline-start: auto` |
| meta | `text.xs` quartet · `--pm-text-secondary` · one line, never shrinks |
| leading, trailing | never shrink |
| interactive item, hover | bg `--pm-bg-subtle` · `cursor: pointer` |
| current item | bg `--pm-selection-surface` · with hover, `--pm-selection-surface-hover`, which is the same colour in an achromatic system · the text keeps its colours, because the contrast law holds every text role on the selected surface, and a trailing control is drawn on it too. Selection takes precedence over hover, as in Table (`README.md` §11) |
| focus | the shared ring's tokens on the item, drawn inside its edge at every system's offset (`outline-offset: calc(var(--pm-focus-width) * -1)`), because rows share their edges and a ring outside would be cut by the surface around the list |
| more | the box around the row's menu control, last in the end box · a row, never shrinks · positioned, so it is drawn above the row's target, and it takes every press inside it |
| item with actions | `touch-action: pan-y pinch-zoom` · while a swipe shows a tray (`data-swipe`), `overflow: clip`, so the content that slides out and the tray's hidden part are cut at the row's edge |
| tray | absolutely placed at its edge, the row's full height inside its rule (`inset-block: 0`) · a row of its buttons with a `1px` gap, which shows the row behind as a hairline between two fills · the trailing tray lays its buttons from the row's end (`row-reverse`), so the first action is at the edge · `visibility: hidden` unless the item's `data-swipe` names its edge |
| action | a column, centred · gap `--pm-space-1` · padding-inline `--pm-space-4` · min inline-size `--pm-control-height-lg` · `text.xs` quartet · icon `md` · no border, no radius: a tray's button is a slab of the row · `neutral`: bg `--pm-bg-inverse`, text `--pm-text-inverse` (Badge's solid neutral) · `danger`: bg `--pm-danger-solid`, text `--pm-danger-contrast` (Button's solid danger) · pressed: the danger fill takes `--pm-danger-solid-active` *(the inverse fill is the strongest neutral the contrast law holds a text role on, so a neutral action reads as a slab apart from the row; the inverse ramp has no pressed step, and a tray's press closes it at once)* |

**A row wraps.** The text column asks for its measure, two of `--pm-space-10` and never more
than three fifths of the row. Where the row cannot hold the measure beside the meta and the
trailing part, which never shrink, those two go to a line of their own at the row's end, and the
text takes the whole first line beside its leading part. In a row with room nothing wraps, and
the text takes what the others leave. Without the measure a narrow row leaves the text a word a
line, and a long word breaks inside itself. The meta and the trailing part are one box, the
`end` part, so they go to the next line together and never one without the other, and the box's
auto margin stands it at the row's end. SwiftUI's row keeps the trailing part beside the row,
outside the element that takes the row's press, so there the meta alone goes to the line of its
own.

**Inside a Card** the list reaches the card's edges, because a Card publishes its inset as
`--pm-surface-bleed` (`card.md`) and a row's side padding takes it. A padding patch on the Card
or on a layout between them, an `Inline` and a `Grid` set the bleed to nothing, so only a list
that spans the card reaches its edges.

**On Android**: an item that navigates or is picked is at least the 48dp hit target tall, where
the recipe's least height is `--pm-control-height-lg`. iOS holds it to its 44-point hit target the
same way. On both, the row's press covers the trailing part, as in the platform's own list rows, so
a press on a trailing mark is a press on the row and an enabled control takes its own. A disabled
control takes no press, so a press on one falls to the row, where the web's trailing box keeps it.

## States

| Entry | Render | Expect |
| --- | --- | --- |
| items that are read | 3 items: title, description, meta | no `data-interactive` |
| items that navigate | 3 items with `href`, leading `Avatar`, `meta` | links; `data-interactive` |
| the item of the open page is current | 3 items with `href`, the first `current` | first link `aria-current="page"` |
| items that are picked | 3 items with `onSelect`, the first `current` | buttons; first `aria-current="true"` |
| a trailing control | 3 items with `href` and a trailing `Button` or `Badge` | the control is reachable |
| a long title and description | one item with an unbroken 80-character title | wraps, no sideways scroll |
| actions | 3 items with `href`; trailing `Archive` and a `danger` `Delete`, leading `Pin`, and one item with a disabled action | each row's `more` control opens a menu of its actions; trays closed and hidden |
| items that are read, with actions | 2 items with no `href` or `onSelect`, each with trailing actions | the `more` control is the row's one control |

`requiredSelectors`: `[data-interactive]:hover`, `:focus-visible`, `[data-current]`.

## Motion

Hover and current use the shared colour feedback (`stateFeedback`). The row does not scale on
a press: it is as wide as its container, and a press scale on a surface that size reads as the
page moving. Nothing slides between items.

`list.swipe` (the `snappy` spring on `translate`) settles a swiped row: its content and its tray
spring from where the finger left them to open or to closed, and the item drops `data-swipe` once
the tray has closed. While the finger moves, the content and the tray follow it with no spring at
every setting, because a row that lags behind the hand is not a motion choice. At the `none`
temperament and under reduced motion the row is drawn at its place at once. The menu's panel and
entries take Menu's motion.

## Icons

A leading `Icon` is the application's choice of role. The `more` control draws `overflow`, as
every menu of a row's commands does. Each action's `icon` is drawn at `sm` in its menu entry and
at `md` above its label in the tray, where it is decorative: the label names the action.

## A11y

A `<ul aria-label>` of `<li>`, so a screen reader announces the list by name with its item
count. The title of an interactive item is a real `<a href>` or `<button>`, named by the title text; the
description and the meta follow it in reading order. The current item is marked by
`aria-current` and by a filled row as well as a colour. A trailing control keeps its own name
and its own tab stop.

A row's actions are a `menu` behind its `more` Button, which has `aria-haspopup="menu"` and
`aria-expanded`, and is named by `actionsLabel(title)`: "More actions for Ada Okafor", so each
row's control has a name of its own. Enter, Space or ArrowDown opens the menu with focus on its
first entry, and Escape closes it and puts focus back on the Button (Menu's contract). The
tray's buttons are `tabindex="-1"` in an `aria-hidden` tray, for the reason the section above
gives.

```contract
role root list
name root from label
attr link aria-current=page when the item of the open page is current
attr button aria-current=true when items that are picked
attr more aria-haspopup=menu when actions
key Enter opens on more when actions
attr tray aria-hidden=true when actions
attr action tabindex=-1 when actions
```

## Agent

An agent reads the items a person can pick and the current one, and picks an item. The
application composes the items as children, so the List holds no list of them: it reads them
from its own `<ul>` in the document, in document order. Each item that navigates or is picked is
a choice whose id is its `href`, or its title when it has none, and whose label is its title.
Two items that would share an id are each a choice, because each is a row a person presses: the
second takes ` (2)` after the id and the third ` (3)`. `current` is the id of the item whose link
or button carries `aria-current`, or `null` when none does.

An item that is only read is not a choice. It has no link or button, so a person cannot pick it,
and a disabled choice would say it is a control that is off, which nothing on the page says. It
is never current, as it carries no `aria-current`. Its title and its text are the List's text,
which `query`'s `text` matches. A List whose items are all read is listed with an empty `items`,
because a handle registers once and the application can add an item that is picked after the
List mounts.

`choose` presses the item's link or button with its own click, so `onSelect` runs, and
`onNavigate` routes a link or the browser follows it and the page the agent acts on is left, as
for a person's press. The current item stays a link or a button, so choosing it is allowed.

An agent reads every row's actions and runs one. The `actions` state lists each action of each
item that has one, in document order, the leading ones of a row before its trailing ones. An
action's id is its item's title and the action's own `id` joined by ` / ` (`Ada Okafor / archive`),
and its label is the action's label; a repeated id takes ` (2)` after it. A disabled action is a
disabled choice and is refused. A `danger`-toned action is marked destructive, so running it
waits for a person to confirm, as the hierarchy law asks of a destructive command. `run` calls
the action's own `onSelect`, as a person's choice of its menu entry does, without opening the
menu or a tray. The two kinds of choice are each named with `among`, because an item's id and an
action's id are read from different lists.

A trailing control (a Button, a Menu, a Switch) is the application's member: it registers on its
own and is listed `within` the List. The row's `more` control and its Menu are the List's own
parts, which hold the same actions the `actions` state lists, so the List withholds them: an
agent sees one way to each action where a person sees one row. The List withholds nothing else.

```agent
state items choices
state actions choices
state current id when items that are picked
action choose id among items presses title
action run id among actions calls onSelect
destructive option when tone=danger
withholds contents when actions
```
