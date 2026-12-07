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

`Avatar` takes an optional `status`, `online`, `away`, `busy` or `offline`, and draws it as a mark
on the circle's edge: a disc, a half disc, a disc crossed by a bar or an open ring, so the status
reads by shape as well as colour. The mark scales with `size` and has a ring in the surface colour,
so it stays legible on a picture. Its words ("Online", "Away", "Busy", "Offline") come from the
new `messages` prop and join the avatar's name; beside a visible name they are read aloud instead
of being hidden with the avatar. An Avatar without `status` renders as before. The native
contracts carry the two props; the SwiftUI and Compose members draw the mark in a later release.
