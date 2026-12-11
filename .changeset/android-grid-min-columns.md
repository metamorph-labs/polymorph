---
'@polymorph/native': patch
---

Android: `PMGrid` reads `minColumns`, a floor under its column ladder: below `44rem` the Grid draws at least that many columns, never more than `columns`, at every font scale. Without it the Grid draws as before.
