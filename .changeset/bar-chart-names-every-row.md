---
'@polymorph/engine': patch
---

A horizontal `BarChart` names every bar whose row has a line for its name. The engine counted the
side-by-side label gap between names stacked down the y axis, so a row had to be two and a half
lines tall to keep its name, and a chart of seven categories in the `md` frame named every other
bar. A line box holds its own leading, so stacked names now keep no gap between them, as the
Heatmap's row names keep none. A vertical chart's names, side by side along the x axis, keep the
gap. The SwiftUI and Compose charts are unchanged: they still keep the gap between stacked names.
