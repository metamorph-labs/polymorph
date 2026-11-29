---
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
'@polymorph/recipes': patch
---

An Image with no size given now draws a picture that has no size of its own, such as an SVG with a
view box and no width or height, as wide as its container at the picture's ratio. Before, the
frame was the picture's own box, which such a picture does not have, and it was drawn at 0 by 0.
Lightbox draws its pictures through Image, so such a picture now fills the window as far as its
ratio allows, where the dialog opened empty before. The frame carries `data-sizeless` while it
holds one. A picture with a size of its own draws as before.
