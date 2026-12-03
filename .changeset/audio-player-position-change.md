---
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
'@polymorph/native': patch
---

`AudioPlayer` takes an optional `onPositionChange(seconds)`, called with the position its clock
shows, in whole seconds, each time that changes: once a second as the recording plays, each second
the scrubber passes as a person moves it, and the length at the end. It is not called for the
position the player is first drawn at, and a pause does not call it. It adds no timer: it follows
the clock the player already draws. Vue emits `positionChange`, Svelte and Solid take
`onPositionChange`, Angular binds `(positionChange)`, and an element dispatches
`poly-position-change` with the seconds as its `detail`. On iOS and Android `PMAudioPlayerProps`
takes `onPositionChange` and the SwiftUI and Compose players call it the same way.
