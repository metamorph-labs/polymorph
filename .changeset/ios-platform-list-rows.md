---
'@polymorph/native': patch
---

iOS: the rows a member draws in a SwiftUI `List` keep their own insets, separators and backgrounds. This covers a `PMList` with actions, a scrolling `PMListbox` and `PMSortableList`, and a scrolling `PMBoard`'s columns. Each row reported its height with a modifier that hid those settings from UIKit's list, which then drew its own insets and separators. The rows were drawn taller than they reported, and the `List`, as tall as the reports, cut off its last rows. A row now reports its height from a clear background, which keeps the settings.
