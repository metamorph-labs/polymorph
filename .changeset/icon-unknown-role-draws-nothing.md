---
'@polymorph/engine': patch
'@polymorph/react': patch
'@polymorph/vue': patch
'@polymorph/svelte': patch
'@polymorph/solid': patch
'@polymorph/angular': patch
'@polymorph/elements': patch
---

An Icon whose name is not an icon role draws an empty glyph instead of throwing, so one unknown
name no longer takes the page around it down. Such a name is still a type error; it reaches an
Icon only around the types, through a cast, data or an element's attribute. A development build
warns once for each such name (`polymorph: Icon: "chart" is not an icon role…`). The engine
exports `sayUnknownGlyph`, which each foundation's glyph gateway calls with its own glyph table and
development warning, so a page that draws an icon does not ship the icon role data, and
`sayUnknownIconRole`, which says the same of a name the role data lacks.
