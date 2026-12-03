---
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
---

Card gives React's development warnings in every renderer: a linked card whose cover covers a
control, which cannot then be reached, and a Card inside another Card or inside a ListPage's
panelled body, as cards do not nest. A production build says nothing.
