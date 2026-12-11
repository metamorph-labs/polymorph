---
'@polymorph/native': patch
---

Android: `PMAudioPlayer` reads `position`, in seconds: a change to a second other than the one the player shows seeks the app's engine there, fraction and all, held within the recording, once the engine has reported the file's length. The move is reported through `onPositionChange` and neither plays nor pauses.
