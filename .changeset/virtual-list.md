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

A new member, `VirtualList`, draws a long list of rows, such as an inbox of ten thousand messages,
and keeps in the page only the rows in view and a few on each side. Rows may differ in height: each
is measured when it is drawn, and the rows in view do not move while rows above them are measured.
It asks for more rows with `onLoadMore` when its last row is drawn, shows placeholder rows while
they load, and shows its `emptyState` when there are none. Each row says its place in the whole
list, a focused row stays in the page while it scrolls out of view, and an agent reads rows that
are not drawn and chooses one. The engine exports the window it uses, `virtualWindow`, so every
framework's member draws the same rows.
