---
'@polymorph/native': patch
---

On Compose, `PMImageLoader.decoding` keeps each member's picture in that member's own state, so
a first screen's pictures are drawn once they decode, and a picture the decode cannot read is
drawn in Image's failed state instead of loading for ever. A member that asks for that picture
later asks the decode again.
