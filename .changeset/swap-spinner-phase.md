---
'@polymorph/engine': patch
---

A spinner that leaves in a swap goes on turning from where it was. The leaving copy is a new
element, and its turn started again from the first frame. `swapContent` now starts the copy's own
animations from the time its value was first shown.
