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

Image takes `onClick`. With it the frame is a `<button type="button">` named by `alt`, with the
shared focus mark on its edge and at least the hit target's size, and it carries `data-pressable`.
A Lightbox or a Dialog that takes an Image as its `trigger` hands it the press, as it hands one
to a Button, so `<Lightbox trigger={<Image … />}>` opens from the picture. A pressable Image with
an empty `alt` warns in development. The SwiftUI and Compose Image take `onClick` too, and read
the overlay's opening action as Button does, so an Image is a Lightbox's trigger there as well.
An Image without `onClick` draws as before.
