---
'@polymorph/native': patch
---

More fixes to the SwiftUI members that the native demo apps found. An optional slot of a
generated view-builder initialiser written `if let x { … }` is absent while `x` is, so a
MasterDetailPage on a phone draws its list, not a way back over an empty detail. A Stat's spark
gives way where the value would not fit beside it at `text.lg`, as on the web. EmptyState's two
actions wrap. A List item's meta goes under its title where the row cannot hold both, and a list
wider than MasterDetailPage's column no longer pushes the title off the screen. A Toast is drawn
over a sheet a member presents (Drawer, Dialog, ConfirmDialog, Lightbox). A LogView in
MasterDetailPage's detail takes the detail's height, so it opens at its newest line and follows.
A read-only PasswordInput, NumberInput and Input, and NumberInput's field, publish an element the
height of their box. Inline gives each child its own width while the row holds them all, so a
Dashboard header in landscape no longer cuts its actions.
