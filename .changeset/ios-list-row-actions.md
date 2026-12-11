---
'@polymorph/native': patch
---

iOS: `PMList.Item` draws `leadingActions` and `trailingActions` as the platform's swipe actions. A swipe toward the row's end shows the first three enabled leading actions, and a swipe toward its start the trailing ones; no full swipe runs an action. A long press opens a context menu that lists every action, a disabled one disabled, and VoiceOver offers the swipe actions as the row's actions. A `danger` action takes the destructive role. A `PMList` with an action draws its rows in a SwiftUI `List` that does not scroll and takes the room its rows take, so it stays in the screen's own scroll. A `PMList` without actions draws as before. iOS draws no `more` control and does not read `actionsLabel`.
