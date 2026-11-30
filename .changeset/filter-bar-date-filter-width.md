---
'@polymorph/recipes': patch
---

A FilterBar with `fold="narrow"` keeps a filter that holds a date field (DatePicker,
DateRangePicker, TimeInput and the other fields whose segments carry `data-segment`) at its own
width while the filters are in the row. At the compact width a range of two dates overflowed its
field and was drawn over the next filter. Every other filter keeps the compact width.
