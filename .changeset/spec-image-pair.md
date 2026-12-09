---
'@polymorph/spec': patch
'@polymorph/tools': patch
---

The screen spec check refuses an Image with `width` and no `height`, or `height` and no `width`.
Image reads the two together as the picture's ratio and ignores one alone, so such a screen drew
the picture at a size its author did not ask for.
