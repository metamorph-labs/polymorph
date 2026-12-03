---
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/recipes': patch
'@polymorph/native': patch
---

SplitPane's `end` is optional. A split with no `end` draws its start pane alone, as one whose
`end` holds nothing does, and a renderer whose slots cannot hold nothing (Svelte's snippets,
Solid's children) leaves it out. A stacked split with no end gives its one pane the whole box,
with no room kept for a seam. SwiftUI and Compose draw the start pane alone, with no divider and
no dots, when `end` is `nil` or `null`.

In SwiftUI, `end` now comes after `label` in the arguments of `PMSplitPane` and
`PMSplitPaneProps`, because the generated initialisers take the required arguments first: a call
that wrote `end` before `label` writes it after.
