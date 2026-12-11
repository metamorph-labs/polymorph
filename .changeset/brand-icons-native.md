---
'@polymorph/native': patch
---

iOS and Android apps draw their own drawing for an icon role without editing Polymorph: in SwiftUI
`.pmBrandIcons([...], filled: [...])` at the root, in Compose
`ProvidePMBrandIcons(mapOf(...), filled = ...)`. Members keep taking `PMIconRole`, and a role the
set does not name draws its house glyph. Rating draws a brand's star only when the filled drawing
is given too. A brand's own named icons are web only.
