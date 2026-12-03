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

`DataTable` columns can be resized. Passing `columnWidths`, even as an empty record, gives each
column but a `fill` one a separator at its header's end, which a reader drags or moves with
SplitPane's keys: the arrows by two hundredths of the region, PageUp and PageDown by a tenth, Home
and End to the least and the most width. The table stores nothing: it calls
`onColumnWidthsChange` with the widths, in pixels by column key, when the reader lets go and after
each key step, and draws them once the application passes them back. Every column keeps at least
one of `--pm-space-10`, or its own width when that is less. Below a phone width there are no
separators and the columns take their own widths. `messages.resizeLabel` names a separator from
its column's header; the default is "Resize {header}".

The grid gives a header's separator the tab stop after the header's and leaves its keys to it.
`Table.Header` takes `end`, drawn in the cell after the content and the sort control, where
DataTable draws the separator. The engine exports `beginColumnDrag`, `columnDragWidth`,
`columnSpan`, `columnWidthForKey`, `endColumnDrag` and `markColumnSeparators`. On iOS and Android
`columnWidths`, `onColumnWidthsChange` and `resizeLabel` are fields of the contract the SwiftUI
and Compose tables do not draw.
