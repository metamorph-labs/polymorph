---
'@polymorph/native': patch
---

Compose: `PMChatThread` draws the app's `empty` state when `children` composes no turn, as when
it is absent. A thread handed an empty list of turns drew a blank box; the web member already
counted its turns. SwiftUI still draws `empty` only for a `nil` `children`.
