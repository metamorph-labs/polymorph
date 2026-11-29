---
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
'@polymorph/recipes': patch
'@polymorph/native': patch
---

DetailPage takes `media`, the entity's picture: an Image, or a Carousel of them, drawn after the
back control and before the header at the width of the page's content box, at the picture's own
ratio, with the page's gutter above the header. It carries `data-detail-page-part="media"`. The
SwiftUI and Compose DetailPage draw it in the same place, in every load state. A page without
`media` draws as before.
