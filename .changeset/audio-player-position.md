---
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
---

`AudioPlayer` takes `position`, in seconds, to move the recording from the application: a
press on a transcript's line or a chapter. A change to a second other than the one the player
shows moves the recording, as the scrubber does; passing back the second `onPositionChange`
reported changes nothing. The value is held within the recording, and a move asked for before the
file's metadata has loaded is made once it has, unless `src` changes first. A move neither
starts nor pauses playback, and `onPositionChange` reports it. A change while a person drags the
scrubber moves nothing, and the drag drops a move the file has not yet taken.
