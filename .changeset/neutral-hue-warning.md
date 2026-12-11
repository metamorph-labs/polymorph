---
'@polymorph/engine': patch
'@polymorph/theme': patch
'@polymorph/cli': patch
'@polymorph/mcp': patch
'@polymorph/tools': patch
---

Admission warns about neutrals nobody chose. A palette that leaves `neutralHue` unset draws its
page, surfaces, borders and text at the accent's hue, so a plum accent gives lilac greys.
`admitTheme` now returns `warnings`, and gives one that names `neutralHue` and `neutralTint` where
a reader sees the hue: at a `neutralTint` of 0.005 or more, or under a system that tints its
surfaces. A warning never refuses a pairing. `polymorph theme validate` prints it, and
`propose_theme` and `save_theme` return it as `warnings`. Stating `neutralHue`, the accent's own
hue included, answers it.

The shipped palettes `amethyst`, `carmine`, `ember`, `orchid`, `petrol` and `umber` now state
`neutralHue` as their accent hue. Every colour they resolve is unchanged.
