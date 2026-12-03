---
'@polymorph/engine': patch
'@polymorph/native': patch
---

A LineChart drops its end labels where one would be drawn over a baseline's or an annotation's
label, which stays: a last value just above its target no longer prints over the target's name.
The end labels are one reading that the legend and the tooltip also carry, so the whole set drops,
as it does when two end labels would collide. The SwiftUI and Compose LineCharts do the same.
