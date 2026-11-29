---
"@polymorph/native": patch
---

DataTable and Table on iOS and Android. A cell the app draws itself takes the body cell's type
step on iOS, as Table's cells do, so a RelativeTime in the list form is the size of the cells
beside it, not a size larger. On iOS DataTable and on Android DataTable and Table, the list is drawn wherever
the table's own width is under 600 points (dp), as in a narrow column of a tablet's window, not
only in a compact window, so a table's columns no longer break every header inside a word in a
narrow region. A row's name on iOS and Android leaves out a column the app draws, which is read
as what it draws: a row with a date column drawn as "in 6 days" is no longer announced with the
date the column sorts by.
