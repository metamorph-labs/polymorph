---
'@polymorph/native': patch
---

A `submit` Button in an AuthPage's card fills the card's width on iOS and Android, as the web's
archetype stretches it. Before, the SwiftUI and Compose AuthPage drew it at its label's width
unless the app put it in a Stack.

What changes for an existing app: a `submit` Button placed directly in a native AuthPage is as
wide as the card. A Button of another type keeps its width.
