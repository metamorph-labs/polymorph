---
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
'@polymorph/recipes': patch
'@polymorph/native': patch
---

Skeleton takes the shape of what it stands for. A `rect` takes `aspectRatio` in place of `size`:
width over height, the ratio Image takes, so a picture's placeholder is the picture's box and
nothing moves when the picture arrives. It is as wide as `width` gives (the full width by
default) and carries `data-ratio`. `width` also takes a share of the width that holds the
skeleton: `'quarter'`, `'third'`, `'half'`, `'twoThirds'` or `'threeQuarters'`, so a paragraph's
placeholder can end on a shorter line. The SwiftUI and Compose Skeleton take the same values
(`PMSkeletonWidth.twoThirds`, `aspectRatio`). Existing calls draw as before.
