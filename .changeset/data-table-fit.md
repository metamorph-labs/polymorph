---
'@polymorph/react-ui': minor
'@polymorph/vue-ui': minor
'@polymorph/svelte-ui': minor
'@polymorph/solid-ui': minor
'@polymorph/angular-ui': minor
'@polymorph/elements-ui': minor
'@polymorph/recipes': minor
'@polymorph/native': patch
---

`DataTable` fits the width it is given. A column may say `width: 'fill'`: it takes the room the
other columns leave and wraps its text there. The new `overflow` prop says what the table does in
a container narrower than its columns: `'fit'`, the default, lets the fill columns give their room
up first, down to a floor of two of `--pm-space-10`, before the table pans; `'scroll'` keeps every
column at its own width and pans. Every other column keeps its own width, so a short value is
never broken to make room. A table written without `width` draws as before.

Each data header and cell now holds its content in one `<span>` box, which carries the column's
`data-width`; the root carries `data-overflow`. The types `DataTableColumnWidth` and
`DataTableOverflow` are exported. On iOS and Android the column's `width` and the table's
`overflow` are fields of the contract that the SwiftUI and Compose tables do not draw.
