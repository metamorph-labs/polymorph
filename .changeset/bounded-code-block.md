---
'@polymorph/recipes': patch
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
'@polymorph/native': patch
---

`CopyButton` takes `showLabel`. With it, the button draws its `label` as words beside the glyph,
and `copiedLabel` in their place while the confirmation shows. The button keeps one width in both
states, and its name stays `label`. Use it where copying is what the reader came to do, such as a
setup prompt or an API key shown once; keep the glyph alone beside the content it copies. Without
`showLabel` the button is drawn as before.

`CodeBlock` takes four optional props, and a block without them is drawn as before:

- `wrap` wraps long lines inside the block, breaking a word longer than the line, instead of
  scrolling sideways. It is for prose, such as a prompt.
- `maxLines` caps the block at that many lines. Past them the code scrolls down inside the block,
  which is then a named region and a tab stop, as a wide block is.
- `fill` makes the block as tall as its parent gives it, such as a grid row it shares with a
  taller neighbour, and scrolls the code past that height. Only the height comes from the parent:
  the block is as wide as its code in a parent sized by its content, as a block that does not
  fill is, and as wide as the cell in a Grid. In a parent that sets no height it shows two lines.
  The React types refuse `fill` beside `maxLines`; elsewhere the cap holds when both are given.
- `title` draws a header above the code, outside its scroll: the title, and, when `copyable`, the
  copy control as a `CopyButton` that shows its words (`copyLabel`, `copiedLabel`). The region is
  named by `label`, else by the title.

A copyable block with `maxLines` or `fill` draws that header too, with the `CopyButton` alone and
no title when it is given none, because its vertical scrollbar runs where the corner control would
sit. A copyable block with neither keeps the corner control.

A `Bespoke` zone that is a `Grid`'s own child is now the grid's cell: it takes the column every
child takes and still paints nothing. Before, its children each took one of the Grid's twelve
tracks. Elsewhere a zone still draws no box. On iOS and Android a zone of several views in a Grid
is one cell too, its views one under another; on Android they were drawn over one another.

The SwiftUI and Compose members draw `showLabel`, `wrap`, `maxLines`, `fill` and `title`.
