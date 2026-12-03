---
'@polymorph/engine': minor
---

A quarter writes its year where two quarters would otherwise read alike, as a month does: five
quarters from the first of one year to the first of the next read `Q1 2025` to `Q1 2026`, on the
axis, in the tooltip, the live region and the table twin. Three quarters across a new year still
read `Q3`, `Q4`, `Q1`. The catalog places the year: `ChartMessages.quarter` is now
`(quarter: number, year?: number) => string`, and the engine gives the year as the second
argument only where it is needed. A host's own `quarter` that takes the quarter only keeps working
and writes no year. A host adds the year by taking the second argument and writing it where its
language puts a year when it is given, for example
``(quarter, year) => (year === undefined ? `T${quarter}` : `T${quarter} ${year}`)``. The SwiftUI and Compose charts are unchanged: a date
on a native axis writes no year, and `PMChartMessages.quarter` takes the quarter only.
