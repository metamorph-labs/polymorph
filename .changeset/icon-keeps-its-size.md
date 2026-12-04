---
'@polymorph/react': patch
'@polymorph/vue': patch
'@polymorph/svelte': patch
'@polymorph/solid': patch
'@polymorph/angular': patch
'@polymorph/elements': patch
---

An `Icon` is `flex: none`, so in a flex row it keeps its token size. Beside text that wraps, an
icon could shrink to a few pixels and no longer read as the same mark as the rows around it.
