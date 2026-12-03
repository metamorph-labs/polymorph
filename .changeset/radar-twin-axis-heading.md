---
'@polymorph/engine': patch
'@polymorph/native': patch
---

A RadarChart's table twin heads its column of axis names "Axis", where the heading was empty and a
screen reader had no name for the column (axe's `empty-table-header`). The words are the chart
catalog's new `axisColumn` key: a host that spreads `DEFAULT_CHART_MESSAGES` is unaffected, and a
host that writes its whole `ChartMessages` adds the key, because the catalog takes all keys or
none. A Heatmap with no `y.label` heads its twin's first column with the y field's name (`weekDay`
reads "Week day"), as a series chart heads its x column. The SwiftUI and Compose RadarCharts and
Heatmaps do the same, and `PMChartMessages` takes `axisColumn`.
