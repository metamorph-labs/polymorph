---
'@polymorph/engine': minor
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
---

A press on a control in a clickable `Table.Row`, and so in a `DataTable` row with `onRowClick`, is
the control's alone: a link, a button, a switch, a field, a `label`, an element with a widget role
or any other focusable element no longer opens the row as well. A press that reaches the row from
a portal, such as a menu opened from a cell, does not open it either. A press on a cell or on a
cell's text opens the row as before. The engine exports `rowOwnsPress`, which every renderer's row
reads.
