---
'@polymorph/native': patch
---

iOS: `PMAudioPlayer` reads `position`, a second the app asks the recording to move to, as a transcript's line does. The first value moves the recording once its file is read, and a change moves it again, held between the start and the end; the second the clock already shows is no change. A move never starts or pauses playback, and `onPositionChange` reports where it landed.
