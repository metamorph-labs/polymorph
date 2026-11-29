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

`Slider`'s track asks for `--pm-space-10` × 2, so a `FormField` holding a Slider in a row that sizes
its items to their content, such as a wrapping filter row, is that wide instead of its label's
width (33px in an 800px row). In a narrower box the slider still shrinks to the box. SwiftUI's
Slider takes the same width as its ideal, and Compose's as its least width when a parent measures
its intrinsic width. The states fixtures gain an entry with the Slider in a `FormField`.
