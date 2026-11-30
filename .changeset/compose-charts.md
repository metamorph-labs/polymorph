---
"@polymorph/native": minor
---

Compose: the chart tier draws on Android. BarChart, LineChart, AreaChart, DonutChart, Sparkline,
Histogram, ScatterChart, FunnelChart, Heatmap, RadarChart and Treemap were absent from the Android
platform map, which named a `Table` as their substitute; each is now `native`, drawn with
Compose's own layout and canvas, and an Android screen spec that names one is no longer a fault.

The numbers are the web's: the chart engine's arithmetic and the d3 arithmetic under it (scales and
their ticks, time intervals, stacks, bins, curves, arcs, the squarified tiling) are ported to
Kotlin once, and held to the engine by vectors the engine writes
(`node packages/native/bin/chart-vectors.js`). A chart's words go through the platform's own
number and date formats in the chart's `locale`, and its English through
`PMSpecDefault.chartMessages`, which a localized app replaces by passing `messages`; an app
formats a figure beside a chart as the chart does with `PMValueFormat.string(value, locale)`. A
currency's `currencyDisplay` is honoured, except that `name` writes the ISO code, because the
class library has no plural currency names. Each chart
has the web's frame, legend, readout and table twin; its plot is one focus stop whose keys walk
the reading, a touch reads the position under the finger and a second tap calls `onSelect`, and
every position is a node TalkBack reaches. LineChart and AreaChart brush with a long press and a
drag, or Shift and the arrows, and share a reading across `syncId`.

Nothing changes for an app that does not use a chart. An app that drew a `Table` in a chart's
place on Android can draw the chart.
