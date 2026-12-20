---
'@polymorph/screen': patch
---

`createScreen` and `checkScreen` draw and check a screen a design project wrote. They take the
design project's `blocks` and `assets` by id, and `state`, the id of the state to draw, which is
the first the screen declares when absent; `update` takes all three. A placed block is drawn from
its tree, an asset as the text given, and what another state shows as nothing in its place, so
every path outside a placed block is the document's own. The state's data fills each input the
host's data leaves out. A block or an asset the host does not give is a fault, and a fault inside
a placed block is at the placement. Each `ScreenNode` carries its element's lasting `id`.
`checkScreen` checks each state the screen declares, or `state` alone.
