---
"@polymorph/native": patch
---

Compose: a touch on a chart's plot that the page then scrolls leaves the chart as it was. A chart
read the position under a finger from the moment it went down, so a person who scrolled a page
by dragging across a chart left a readout pinned over it. Once a scrolling parent takes the
touch, the reading returns to what it was before the touch, and lifting the finger selects
nothing, as a pressed control lets go when the page scrolls under it. A tap, a drag along the
plot that no parent takes, the long press of a brush and the keys read as before.
