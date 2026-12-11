---
'@polymorph/engine': patch
'@polymorph/recipes': patch
'@polymorph/react': patch
'@polymorph/react-ui': patch
'@polymorph/vue': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid': patch
'@polymorph/solid-ui': patch
'@polymorph/angular': patch
'@polymorph/angular-ui': patch
'@polymorph/elements': patch
'@polymorph/elements-ui': patch
'@polymorph/registry': patch
'@polymorph/shells': patch
'@polymorph/conformance': patch
'@polymorph/native': patch
---

A new member, `Board`, in the controls tier: named columns of cards a person moves within a
column and between columns, such as the stages of a kanban board or a list and another list.
A card moves by a drag of its handle, by the keys on its handle (Space or Enter lifts, the
arrows move it in its column and to the columns beside it, Space or Enter drops, Escape puts it
back) or by a press on its handle and then on the four Buttons the held card draws. Each way ends
in one `onChange(value, move)` on the drop, with every column's card ids and the card's column
and index before and after. A column can be closed to every card, and a card can be fixed.

A card opens as a List item does: with an `href` its title is a link, and with an `onSelect`
alone a button, whose target covers the card but its handle and its trailing part. A drag starts
only on the handle, and a press on the title that moves does not open the card. The board's
`onNavigate` takes the cards' links, as Breadcrumbs' does. A card's `trailing` part can be an
`Inline` of a few members, such as its Badges and a Menu of its commands.

The columns share the board's width equally, each at least 224 pixels wide at the standard
density, so four fit beside each other in an AppShell at 1280 pixels; below that the board
scrolls sideways. `orientation="vertical"` stacks the columns, and a board narrower than `36rem`
stacks them whatever its orientation. An agent reads the columns and their cards, moves a card
to another card's place or to a column's end, and opens a card.

It renders in React, Vue, Svelte, Solid, Angular and as `<poly-board>`. Angular's `change`
output carries the value alone, as every Angular output carries a callback's first argument.

The engine exports `attachBoard`, `moveBoardCard`, `chooseBoardCard`, `boardPlacement` and
`BOARD_REST`, with the
types `BoardStep`, `BoardMove`, `BoardPhase` and `BoardValue`, which each foundation re-exports.
SortableList's convention now shares its drag measures with Board's, and behaves as before.

The native contracts declare `PMBoardProps`, in Swift with `PMBoardRendering` and in Kotlin.
On iOS, `PMBoard` draws each column as a `List` in edit mode, where a card reorders by the
system's reorder control and moves to another column by the system's drag, and its context menu
and VoiceOver offer Move up, Move down and Move to each column. The drag needs no type declared in
the app's `Info.plist`, no other app reads it, and a board takes only its own cards. `messages.moveTo`
words the move to a named column on both phones; the web draws no such move.

Compose draws Board on Android, as stacked sections of one list on a phone and as columns side by side from `PMGeometry.expandedWidth` (840dp), with a drag on a card's handle and a menu of moves that a tap on the handle or a long press on the card opens and TalkBack offers as the card's actions.
