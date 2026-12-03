---
'@polymorph/engine': patch
---

A chart tells two periods apart. A band of dates is keyed by each band's value, not by its label,
so thirteen monthly bars from one December to the next are thirteen bands and React logs no
duplicate key. A date below a year writes its year only where two of the labels would otherwise
read alike across years, on the axis, in the tooltip, the live region and the table twin:
`Dec 2025` and `Dec 2026`, `Dec 5, 2025` and `Dec 5, 2026`, in the locale's own form. Dates that
only cross a new year read as before: twelve months from March to February are `Mar` to `Feb`.
Rows of calendar dates on a time axis are named at their own spacing where they are nearer together
than the ticks, so weekly rows on an axis that steps by the month read `Oct 6`, not four `Oct`s. A
quarter, which the catalog writes, still takes no year. The SwiftUI and Compose charts are
unchanged.
