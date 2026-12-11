---
'@polymorph/native': patch
---

iOS: a `PMImage` with a box (`aspectRatio`, or `width` and `height`) publishes its box as its accessibility frame. A picture that covers its box used to publish the uncut picture's frame, which reached past the box, and past the screen when the box was as wide as the screen, so VoiceOver drew its focus there.
