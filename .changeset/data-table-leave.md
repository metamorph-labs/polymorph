---
'@polymorph/engine': minor
'@polymorph/react-ui': minor
'@polymorph/vue-ui': minor
'@polymorph/svelte-ui': minor
'@polymorph/solid-ui': minor
'@polymorph/angular-ui': minor
'@polymorph/elements-ui': minor
'@polymorph/recipes': minor
'@polymorph/native': patch
---

A `DataTable` column may take a `hideOrder`. In a `fit` table that does not fit once its fill
columns are at their floor, such columns leave one at a time, the lowest order first, and of two
with the same order the one further along the row first; they come back in the reverse order once
the table's own region has room for them. The sorted column never leaves; the first column leaves
like any other when it has a `hideOrder`, so a table whose first column is an id or a date keeps
the column that names its rows. A table that still does not fit pans. A column that has left is not drawn, header and cells
together, and its data is drawn nowhere else. In `scroll` no column leaves. A table whose columns
carry no `hideOrder` draws as before.

The agent bridge reads the columns that have left as `hidden`, by key. The engine exports
`fitTableColumns`, which every renderer's DataTable measures with. On iOS and Android
`hideOrder` is a field of the contract that the SwiftUI and Compose tables do not draw.
