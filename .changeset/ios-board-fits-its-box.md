---
'@polymorph/native': patch
---

iOS: a `PMBoard` given less height than its columns scrolls up and down inside that box, as a `List` does, so its first column's header stays at the top of the box. Before, the board was drawn over the box's top and bottom edges, and its first header could not be reached. In a page's scroll view the board is still as tall as its columns.
