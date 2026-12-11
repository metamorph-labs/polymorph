---
'@polymorph/native': patch
---

iOS: `PMGrid` reads `minColumns`, a floor under its column ladder: a phone's Grid draws at least that many columns, and the middle band the larger of half the ceiling and the floor. A floor above `columns` is `columns`. Without it the Grid draws as before.
