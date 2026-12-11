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
`orientation="vertical"` stacks the columns, and a board narrower than `36rem` stacks them
whatever its orientation. An agent reads the columns and their cards and moves a card to another
card's place or to a column's end.

It renders in React, Vue, Svelte, Solid, Angular and as `<poly-board>`. Angular's `change`
output carries the value alone, as every Angular output carries a callback's first argument.

The engine exports `attachBoard`, `moveBoardCard`, `boardPlacement` and `BOARD_REST`, with the
types `BoardStep`, `BoardMove`, `BoardPhase` and `BoardValue`, which each foundation re-exports.
SortableList's convention now shares its drag measures with Board's, and behaves as before.

The native contracts declare `PMBoardProps`, in Swift with `PMBoardRendering` and in Kotlin.
Board has no SwiftUI or Compose rendering yet, and the platform maps say how each phone will
draw it.
