---
'@polymorph/engine': patch
'@polymorph/theme': patch
'@polymorph/recipes': patch
'@polymorph/elements-ui': patch
'@polymorph/native': patch
'@polymorph/tools': patch
---

Selected rows, days, commands and navigation items are one step deeper in every light theme that
has a hue. `selection.bg`, `selection.surface` and their hover steps are now the accent wash
placed past `bg.subtle` as well as past the surfaces. A navigation rail is `bg.subtle`, and in
light mode its current item had the rail's own lightness, so an accent with little chroma marked
nothing: in pebble/umber the selected fill moves from `#f8f4f0` to `#f0eae3`.

Dark themes do not change, and a system with no hue still selects with its ink. The wash law
holds `selection.bg` and `selection.bgHover` at least ΔL 0.025 past `bg.subtle`. Text on a
selected fill keeps its colour and still clears the contrast floors. The Swift, Kotlin and Dart
token sources carry the new values.

A guest pairing that pins a colour drawn on a selected fill is judged against the deeper fill and
may need its pin moved.
