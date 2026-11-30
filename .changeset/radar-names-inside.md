---
'@polymorph/engine': patch
'@polymorph/recipes': patch
'@polymorph/native': patch
---

RadarChart draws its axis names inside its own box. The outer radius is now the largest that
leaves each name room past its spoke on both axes, where it was half the plot's shorter side, so
the top name no longer draws over whatever sits above a chart that is not in a padded panel. The
polygon is smaller by the room its names take: by a line and the 8px offset in a plot whose
height binds. The plot's svg no longer lets its overflow show. The SwiftUI and Compose
RadarCharts take the same radius from the same estimates.
