---
'@polymorph/engine': minor
'@polymorph/recipes': minor
'@polymorph/react-ui': minor
'@polymorph/vue-ui': minor
'@polymorph/svelte-ui': minor
'@polymorph/solid-ui': minor
'@polymorph/angular-ui': minor
'@polymorph/elements-ui': minor
---

A horizontal BarChart's height follows its categories. Its frame takes its `size`'s height at
least, as before, and past it a row per category (`--pm-chart-height-row`: one line of the axis
label and `space-4`, 30.75px at standard density), so a chart of twelve bars is taller than one of
three and names every bar instead of every other one. Grouped and stacked bars count their
categories, not their series. A vertical chart, and a chart with no rows, keeps its size's height.
The frame carries the count as `data-rows`, and the engine's `barChartModel` gives it as `rows`.
A layout that set a horizontal chart's `size` to fit its bars now gets at least that height; one
that relied on a fixed height for many bars gets a taller chart. The SwiftUI and Compose charts are
unchanged.
