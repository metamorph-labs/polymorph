---
'@polymorph/recipes': patch
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
---

A `SplitButton` draws as one control on every page. Its halves' inner corners and the border on
their seam are now set under the group, so they win over Button's rules wherever a copy of
Button's recipe loads. Every recipe that composes Button carries one, and on a page that loaded
`Link`, `Pagination` or `CursorPagination` after `SplitButton`, both halves had four round
corners and a border on the seam, so the control read as two buttons.

In `solid` `accent`, the chevron half no longer draws the theme's gradient. It fills with the
colour the gradient ends on, `--pm-accent-gradient-to`, so the fill does not start again at the
seam. In a theme with no gradient that colour is the accent fill, and nothing changes. The
SwiftUI and Compose members are unchanged.
