---
"@polymorph/native": patch
---

The SwiftUI chart members show the web's numbers and take the web's keys. What changes on iOS:

- A time axis spans the engine's nice'd domain with its ticks, on the local calendar's days,
  Sundays, months, quarters and years, as d3's time scale places them, so the first and the last
  row may sit in from the plot's ends, as on the web. Its labels, and every row's label in the
  readout, the spoken reading and the twin, take the granularity of the tick step, and a stated
  granularity sets the tick count when the axis sets none. Before, Swift Charts chose the dates and
  the plot ran from the first row to the last.
- A value axis over values that are all the same widens as the engine's does: both ends by the
  value, or by 1 at zero, so one observation sits in the middle of the plot.
- Band, edge, column and row labels are thinned by the engine's estimate of their width, at an
  even stride with the first and the last kept; a label at an end of a continuous axis, and a
  band label wider than the room beside its band, starts or ends at the plot's end, and the label
  crowding it gives way; the labels a line's end and an annotation draw are placed above their
  mark, or below it where the plot has no room above, and dropped where they would collide, as on
  the web. An end label is `text.secondary`.
- A stacked BarChart's segments are parted by the 2-point surface gap, which was not drawn, and
  each stack's top is at its total; a bar's thickness is taken from the plot, not the whole chart.
- The keys are the web's: Home and End go to the first and the last position; BarChart's first
  Down lands on the first series and its first Up on the last, and the walked series stays as Left
  and Right move; a radar's Left and Right go around its spokes; a heatmap's arrows stop at the
  row's ends; Up and Down move nothing on LineChart, AreaChart, Histogram, DonutChart, FunnelChart
  and Treemap; a key that is not the chart's (Escape with nothing read, Space and Return without
  `onSelect`) is left to the page; keyboard focus leaving the plot clears the reading. VoiceOver's
  swipes walk every position in reading order, so every mark of a heatmap, a scatter and a radar
  is reached.
- The brush: the first Shift and arrow lands on an end, a range extends from where the reader
  moved, Return commits it once and only across two rows, Space never commits, a committed range
  stays on the plot until Escape or the next range, and a range built on other rows is no range.
  Charts that share a `syncId` move each other's readings, and a chart that appears later starts
  with none.
- `onSelect` reports nothing where the plot draws nothing: a BarChart series walked to a gap, a
  DonutChart segment whose value is not a number, a ScatterChart mark with no x, y or size. A tap
  on a ScatterChart or a RadarChart reads only a mark within the least hit area.
- DonutChart's share is written to one decimal place; a Treemap tile takes a plate where the
  engine's fit test finds room; a heatmap's first row for a cell wins and its scale legend shows
  only over measured cells; a flat Histogram sample's bar fills the plot; a stacked bar below zero
  keeps its data end at its value and a zero segment above another draws nothing; one signed
  series takes the polarity colours in a diverging stack too; a bubble below zero takes its signed
  root; the quarter a catalog's `quarter` is handed is a whole number; a timestamp with no offset
  reads as local time.
- An empty chart says its summary and its sentence to VoiceOver, and a readout with no series to
  show is not drawn. Reduce Motion removes the refetch fade.

No prop is added or changed.
