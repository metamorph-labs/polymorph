---
'@polymorph/recipes': patch
---

A page printed from inside AppShell prints whole. In print the frame and its content region grow
to the page, and the rail, the topbar, the banner and the dock are left out; before, the print
held one screenful, because only the content region scrolled. A DetailPage's aside that stays in
view and an EventCalendar's hours also print whole instead of being cut at their height on
screen. Backgrounds follow the browser's print setting.
