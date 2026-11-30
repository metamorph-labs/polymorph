---
'@polymorph/engine': patch
---

`measureLayout` asks a control for its hit area only once every scrolling region around it shows
all of it. A control cut by a region's edge, with its centre still in view, was measured by the
part in view and reported as a `small-target`. It is now scrolled into its region first, as a
control outside the window already was, and the region is put back afterwards.
