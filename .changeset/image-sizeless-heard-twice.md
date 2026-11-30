---
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
---

An Image with no size given keeps drawing a picture that has no size of its own (an SVG with a
view box only) at its container's width when the picture is heard to load a second time. A
picture the page already holds is settled when the Image mounts and then loaded as well, and the
second check measured the picture at the width the first had given it and took the fill away, so
a Lightbox opened on a picture shown in the page drew nothing. A picture with a size of its own
draws as before.
