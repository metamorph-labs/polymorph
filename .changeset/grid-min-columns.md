---
'@polymorph/recipes': patch
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
---

`Grid` takes `minColumns`, `1 | 2 | 3 | 4`, a floor under the columns the container chooses: a
grid of thumbnails stays two or three across on a phone, and its cells grow narrower to fit. It is
never more than `columns`, and a floor of one, the default, is the ladder alone. A grid with a floor
keeps every cell in its track, so a last cell alone on its row no longer takes the whole row. The
grid carries `data-min-columns` when the floor is two or more.
