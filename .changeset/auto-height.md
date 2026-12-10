---
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
'@polymorph/recipes': patch
---

A new member, `AutoHeight`, in the `layout` tier: a wrapper that eases from its old height to its
new one when its content changes for a reason the product passes as `when` (an error, a step, a
load state). The height moves only after an update in which `when` changed, compared with
`Object.is`; any other change of the content's height lands at once. The content is laid out at
its final size at once and stays interactive while the height moves, the wrapper clips only while
it moves, and at rest it is a block box at its content's height that draws nothing. A change under
4px, the `none` temperament and reduced motion land at once, and a first mount never moves. It is
opt-in: no other member uses it. SwiftUI and Compose do not render it yet.
