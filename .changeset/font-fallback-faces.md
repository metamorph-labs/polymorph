---
'@polymorph/engine': patch
'@polymorph/theme': patch
'@polymorph/elements-ui': patch
'@polymorph/cli': patch
'@polymorph/tools': patch
---

The theme's stylesheet writes a fallback face for each web font a pairing names: an `@font-face`
rule that draws Arial, Times New Roman or Courier New scaled to the web font's mean advance and set
to its ascent, descent and line gap. Each font stack names it right after its web font, so text
laid out before the web font arrives keeps its line breaks when it swaps in. A system document's
font slot takes optional `metrics` (`{ unitsPerEm, ascent, descent, lineGap, xWidthAvg }`, as
Capsize writes them) for a family the house catalogue does not measure; without them, the slot's
stack is as it was. The token document and the native sources do not change. A sheet compiled by
`polymorph add` or `polymorph init` gets the faces from `polymorph update`.
