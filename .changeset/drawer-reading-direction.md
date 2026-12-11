---
'@polymorph/recipes': patch
---

AppShell's phone drawer follows the reading direction. In a page read right to left the closed
drawer lies past the right edge and slides in from there, the side it is pinned to; before, it
sat one width in from the right edge and slid across the page. A Skeleton's sweep runs from the
right in a page read right to left. The direction is read from `dir` on an ancestor, as
Calendar reads it.
