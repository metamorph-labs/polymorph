---
'@polymorph/native': patch
---

iOS: VoiceOver offers a `PMBoard` card's moves and a `PMSortableList` row's moves in the order their context menus list them: Move up, Move down, then Move to each column in the board's order. UIKit lists a SwiftUI view's accessibility actions last first, so VoiceOver used to offer the last move first.
