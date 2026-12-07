---
'@polymorph/engine': patch
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
'@polymorph/recipes': patch
---

`SortableList` is a list a person puts in order, such as the columns of a table, priorities or a
playlist. Each row has a handle. A row moves by a drag of the handle with a mouse, a finger or a
pen, by the keys on the handle (Space or Enter lifts, the arrow keys move, Space or Enter drops,
Escape puts back), or by a press on the handle and then on the Move up and Move down Buttons the
held row draws. All three call `onChange` once with the new order of ids. The order is
controlled by `value` or held by the list. A row with `disabled` does not move, and `disabled` on
the list stops every row. Every move is announced, in words `messages` replaces. An agent reads
the order and moves a row with `move`. The engine exports the moves as `attachSortable`,
`moveSortableRow` and `sortableOrder`, which every framework's SortableList uses.
