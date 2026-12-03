---
'@polymorph/recipes': patch
---

In a FilterBar with `fold="narrow"`, a filter that is or holds a SegmentedControl or a RadioGroup
keeps its own width in the row, as a date field does, so its options are no longer cut to a letter
and an ellipsis at the compact width.
