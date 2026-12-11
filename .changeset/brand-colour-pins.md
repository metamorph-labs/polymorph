---
'@polymorph/engine': patch
'@polymorph/theme': patch
'@polymorph/registry': patch
'@polymorph/cli': patch
'@polymorph/mcp': patch
'@polymorph/tools': patch
---

A palette can pin a brand's exact colours beyond the accent family. `pins.light` and `pins.dark`
now also take the page and the surfaces (`bg.app`, `bg.subtle`, `bg.surface`, `bg.raised`,
`bg.overlay`, `bg.inverse`), the neutral wash (`neutral.subtle`), the text roles (`text.primary`,
`text.secondary`, `text.muted`, `text.disabled`, `text.inverse`), the link colour (`accent.text`)
and the neutral borders (`border.subtle`, `border.default`, `border.strong`, `border.field`, each
opaque or `rgb(r g b / a)`). A pin replaces the derived value exactly, in the stylesheet, the token
document and the SwiftUI, Compose and Flutter sources. A role left derived follows it: a wash is
placed past a pinned surface, derived text and edges are kept legible on it, and the link's
underline is a pinned link colour. The contrast law holds a pin as it holds a derived value, and
admission refuses a failing pair with its measured value and the pin named.

`get_theme_axes` lists the roles as `pinRoles`, and the registry carries them. `propose_theme`
takes `pins`, writes them into the palette as given, and reads the accent hue from the pinned fill
and the neutral hue and tint from the pinned page; `polymorph theme propose` takes them as
`--pins <file>`. The system card and the `polymorph-theme` skill say that a brand's existing
palette is pinned, not approximated. `design/examples/damson/palette.json` is the worked example: a
cream page and a deep-plum dark mode.
