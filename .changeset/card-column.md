---
'@polymorph/native': patch
---

The Compose Card lays several children one under another, as the web's block flow does and the
SwiftUI Card does. Before, its body was a `Box`, so two children given to one Card were drawn on
top of each other. A Card with one child draws as before; a Stack still gives several children a
gap.
