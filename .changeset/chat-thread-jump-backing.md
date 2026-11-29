---
'@polymorph/react-ui': patch
'@polymorph/recipes': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
'@polymorph/native': patch
---

`ChatThread`'s "Jump to latest" control stands on an opaque backing (`bg.overlay` at the control
radius with the transient shadow), as Lightbox's controls do. The outline Button had no fill, so
the turn under it showed through its label.
