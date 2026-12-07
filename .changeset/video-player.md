---
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
'@polymorph/recipes': patch
'@polymorph/engine': patch
'@polymorph/react': patch
'@polymorph/vue': patch
'@polymorph/svelte': patch
'@polymorph/solid': patch
'@polymorph/angular': patch
---

`VideoPlayer` plays one video with the player's own controls on a bar over the bottom of the
picture: play and pause, a scrubber that shows what the browser holds, mute and volume, captions
from WebVTT tracks in the locale's language, and full screen where the page can fill it. The bar
fades while the video plays and the pointer rests, and stays while the keyboard is in the player.
Space and K play and pause, the arrows seek and change the volume, and M, C and F mute, show the
captions and fill the screen. Starting one player pauses any other VideoPlayer or AudioPlayer.

The engine's video conventions (`videoKey`, `captionTrackIndex`, `followCaptions`,
`bufferedEnd`, `volumeText`, `canFillScreen`, `fillsScreen`, `toggleFillScreen`) decide these
once for every renderer. Five icon roles are new in every foundation: `volume`, `muted`,
`captions`, `fullscreen` and `fullscreen-exit`.
