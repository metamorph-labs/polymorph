---
'@polymorph/engine': minor
'@polymorph/native': patch
---

A chart annotation's label is drawn only in clear space, never over a mark. A rule's or a band's
label takes the first place inside the plot that is clear of the bars, lines, fills, markers and
points and of every label placed before it: above its rule at the plot's end, below it, then the
same at the plot's start; on a horizontal BarChart, beside the rule at the plot's top and then at
its bottom. A point's label takes the first of above the point, below it, and the plot's top over
it. A label is no longer dropped because another overlaps it; it moves to its next clear place.
Where a label has no clear place it is not drawn, its rule, band or point still is, and the tooltip
and the live region read it after the series, as a thinned axis label is read: a line's or a
band's at every reading (`Target 40`, `Usual 30–35`), a point's at the reading nearest it. A
LineChart's end labels, dropped where one would cover an annotation's label, are drawn more often,
because that label now keeps clear of the line. `AnnotationInk` has `unlabelled`, the keys of the
annotations whose label is not drawn; `AnnotationLabel.anchor` may be `'start'`;
`annotationLayers` takes what the member draws (`DataInk`) as an optional fifth argument; and the
BarChart, LineChart, AreaChart and ScatterChart readouts carry the notes. The Compose charts place
every label the same way and read one with no clear place in the readout and the spoken reading.
The SwiftUI charts place a line's and a band's label the same way on a vertical value axis and read
one with no clear place after the series; a horizontal BarChart's rule labels stay at the rule's
top, ending on it or starting past it, and a point's label stays above its point, where Swift
Charts places it.
