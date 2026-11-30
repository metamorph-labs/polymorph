---
'@polymorph/native': patch
---

SwiftUI: a labelled `Button` in a `SettingsRow` keeps its own words as its accessible name, with
the row's label and description as its hint, where the row combined them into one element named
by the row's label. A `Select` in a row is one element named by the row, as before.
