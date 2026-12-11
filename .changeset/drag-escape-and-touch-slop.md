---
'@polymorph/engine': patch
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
---

`SortableList` and `Board` take Escape during a pointer drag wherever focus is, as in Safari,
where a mouse press does not focus the handle, and the pointer's next move no longer lifts the
item again. A row or card held by a press is put back by Escape when focus is on nothing, and
the list takes Escape before the page's own listeners, so a dialog around it stays open. A
finger's or a pen's press becomes a drag after eight pixels, not four, so a tap that drifts is
still a press, and a tap on a Board card's title that drifts still opens it. An agent's move
while a person holds an item puts that item back and says so. A Board side by side draws a
dragged card inside its box, which scrolls sideways and so cuts off what passes its edges.
