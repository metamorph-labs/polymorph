---
'@polymorph/native': patch
---

SwiftUI: `PMTreemap`'s plot is one accessibility element, as every other chart's is. VoiceOver
reads the chart's label, then the tile at the reading position (its group, its label, its value
and its share) or the summary with nothing read. Its swipe up and down walk the tiles in reading
order, and with `onSelect` its double tap selects the tile read. A tile is no longer an element of
its own, because a small item's tile is smaller than a hit target and its area is its value. A tap
still reads a tile, and a tap on the tile read still calls `onSelect`.
