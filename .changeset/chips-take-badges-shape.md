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

`TagInput`'s and `MultiSelect`'s chips take Badge's shape, so a value reads the same as a chip in a
field and as a Badge in a table, and the chip's corner sits inside the field's. At standard density:

| | Before | After |
| --- | --- | --- |
| a chip's corner, and its remove button's | a pill (`--pm-radius-pill`) | Badge's, `--pm-radius-detail` (4px in the reference system) |
| a chip's height | 28px (`--pm-control-height-sm` less `--pm-space-2`) | 24px (less `--pm-space-3`) |
| a chip's label inset | 4px (`--pm-space-2`) | 8px (`--pm-space-3`), Badge's |
| the remove button | inside the chip's inset | in the chip's end, square at the chip's inner height (22px); its hit area is still 32px |
| the room between chips, and between lines of chips | 2px (`--pm-space-1`) | 4px (`--pm-space-2`) |
| the field's block padding | 2px | 4px (`--pm-space-2`), the same as its inline padding; 2px at `sm` |

A chip stands the field's padding from the field's edge on every side, and the same distance from
the next chip. The SwiftUI and Compose chips take `radius.detail` in place of the pill and keep
their own measure.
