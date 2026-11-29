---
'@polymorph/engine': patch
---

Focus that has lost its place no longer lands in a toast. When a dialog closes after the control
that opened it has left the page, focus goes to the nearest focusable element of the page, and
passes over the notifications, which a reader enters with F8. A confirm that removed its row and
showed a toast put focus on the toast.
