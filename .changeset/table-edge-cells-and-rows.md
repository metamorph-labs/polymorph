---
'@polymorph/recipes': patch
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
---

A `Table`'s first and last cells in each row stand the pane inset in from the table's edges, and a
body row of text is as tall as a List's row. `DataTable` draws its table with this recipe, so it
changes the same way. At standard density:

| | Before | After |
| --- | --- | --- |
| first and last cells' outer side, header, body and foot | 12px | 16px (`--pm-inset-pane`), or the card's inset inside a Card |
| a body cell's block size | its content and 8px of padding above and below, 37px for one line | at least 40px (`--pm-control-height-lg`) |
| a body cell's block padding | 8px | 3.5px: what a small control leaves of the 40px row, less the row's 1px rule |
| a row that holds a small Button, Checkbox or Menu trigger | 49px | 40px, as tall as a row of text |
| a foot cell's block padding | 8px, as a header cell's | 3.5px, and at least 40px tall, as a body cell |

Inside a `Card`, a Table that is the card's child reaches the card's edges: its rules cross the
whole card, and its first and last cells take the card's inset, so the first column's text starts
where the card's title does. A Card publishes its inset as `--pm-surface-bleed`; a padding patch on
the Card, a padded layout, an `Inline` or a `Grid` between them sets it to nothing. A Table or a
List inside a cell stays inside the cell. The columns between the first and the last keep 12px.
The SwiftUI and Compose tables are unchanged.
