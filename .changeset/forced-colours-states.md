---
'@polymorph/recipes': patch
'@polymorph/rules': patch
---

Every state a member draws reads in a contrast theme (forced colours). A highlighted option, a
selected item, a checked box, a switch that is on, a pressed toggle, the chosen segment, the
active tab, a progress or meter fill and a slider's range are drawn with the system's
`Highlight` colours, and the current page, today and a table's selected row are framed in
`Highlight`. Before, the browser drew each of them like the part at rest. Lines and dots drawn
as a background (SplitPane's seam, DataTable's and AppShell's resize handles, Timeline's marks,
EventCalendar's present time, the streaming caret) are drawn too. A focused resize handle or
divider, and the focused segment of a date or time field, show their focus. A chart's legend
swatch and tooltip key keep their series colour, as the chart's marks do.

The convention is `conventions/forced.module.css`. `@polymorph/rules/stylelint` adds the
vocabulary rule `polymorph/forced-colors-states`, which reports a state rule that changes only
colour, background or shadow and has no forced-colours answer. `polymorph/token-values-only` now
reports a system colour (`Highlight`, `CanvasText`) outside `@media (forced-colors: active)` and
accepts it inside, so a vendored recipe that wrote a system colour elsewhere is reported.
