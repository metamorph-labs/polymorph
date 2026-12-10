---
'@polymorph/native': patch
---

SwiftUI `PMCard` given `href` without `label` stops at a failed `precondition` when it is first
drawn, as Compose's `PMCard` throws, instead of naming its link by the address, which VoiceOver
read out and which can carry a token.
