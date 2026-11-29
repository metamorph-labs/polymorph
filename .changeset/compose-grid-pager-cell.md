---
"@polymorph/native": patch
---

Compose: `PMGrid` no longer throws when a cell holds a Carousel, a lazy list or anything else
built on a `SubcomposeLayout`. A stretched row asked each cell for its intrinsic height, which
such a cell cannot answer. That cell is now measured at its own height, and the row's other cells
stretch to the tallest of them, so a Grid of cards that each hold a Carousel draws. Compose's
`PMDataTable` list form no longer throws when a parent asks for its intrinsic width: each row's
values are measured with no width to fill.
