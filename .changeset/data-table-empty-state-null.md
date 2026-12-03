---
'@polymorph/react-ui': minor
'@polymorph/vue-ui': minor
'@polymorph/svelte-ui': minor
'@polymorph/solid-ui': minor
'@polymorph/angular-ui': minor
'@polymorph/elements-ui': minor
'@polymorph/native': minor
---

`DataTable`'s `emptyState` takes `null` where the page around the table owns the empty case, as
a ListPage or a SearchPage does with its own EmptyState. With no rows the table then keeps its
header over no rows and its name, and its root takes no `data-empty`. The prop stays required,
so every table still says what it shows with no rows; a table with an `emptyState` draws as
before. On iOS and Android the contract's `emptyState` is optional in type and keeps its place
in the initialiser, so a call that passes one compiles as before, and the SwiftUI and Compose
tables draw the header over no rows for `nil`.
