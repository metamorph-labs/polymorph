---
'@polymorph/recipes': patch
'@polymorph/native': patch
---

FilterBar with `fold`, while wide, lines up its filters' labels: each filter sits at the top of
its line, where it was centred, so a FormField around a Slider that shows its value, taller by
that line, no longer puts its label above the others. The SwiftUI and Compose FilterBar now lay
out a wide bar that folds as the web does: each filter a compact field of one width
(`space.10 × 2`), or the width it needs when it cannot be that narrow, at the top of its line. On
Android each filter took the whole line on a tablet before, and the filters stacked.
