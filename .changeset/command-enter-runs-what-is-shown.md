---
'@polymorph/react-ui': patch
---

Command's Enter runs the top command the query shows, however the text arrived. Text inserted in
one step, as a paste or dictation inserts it, left the highlight on a command the query had
hidden, and Enter ran that command. With nothing shown, nothing is highlighted, and Enter runs
nothing and keeps the query, where it cleared the field before.
