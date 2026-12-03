---
'@polymorph/engine': patch
'@polymorph/native': patch
---

An axis along x whose ticks the scale chooses (a time or linear x, a horizontal BarChart's values)
draws its labels at an even stride, the first and the last kept, where two neighbours would come
nearer than the label gap, so two dates at a phone's width no longer read as one. Every tick and
gridline stays. Compose charts leave out the same labels, and so do SwiftUI's time and linear x
axes.
