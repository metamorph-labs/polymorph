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

Card takes `media`: a picture at the top of the card, edge to edge and clipped to the card's
corners, such as an Image or a Carousel of Images. The title and the children keep the card's
padding under it, and a padding patch pads them and leaves the media edge to edge. In a linked
card, a media part that holds controls (a Carousel's Buttons, its dots and its swipe) keeps them
operable: the stretched link covers the body, and a press on the media that lands on none of its
controls opens the card, with its modifier keys. A media part with no control, such as one
Image, stays under the link. The card carries `data-media`; the parts carry
`data-card-part="media"` and `data-card-part="body"`. The SwiftUI and Compose Card take the same
prop (`media`), and a tap on the picture opens the card.

The linked card's focus mark now follows its link alone (`:has(.cover:focus-visible)`), so a
control in the media draws its own mark and the card none. A linked card without media holds no
control, so nothing changes for one. Cards without `media` draw as before.
