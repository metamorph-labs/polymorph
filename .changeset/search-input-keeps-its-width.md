---
'@polymorph/recipes': patch
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
---

A `SearchInput` with a `shortcut` is as wide focused as at rest. While the field has focus the
shortcut hint is hidden and keeps its room in the field, where it used to leave the layout: in a
`FilterBar`, the field went from 194.6px to 173px on focus and every filter after it moved 21.6px.
The hint is still removed while the field holds a value, so the clear button takes its place, and
while it is disabled. `data-shortcut` is still present only while the hint shows.
