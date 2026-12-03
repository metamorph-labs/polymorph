---
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
'@polymorph/native': patch
---

Below its breakpoint, a ConversationPage whose aside arrives after the page is drawn opens the
aside's drawer, which takes focus by Drawer's policy and gives it back to the composer when it
closes. An aside the page is drawn with stays behind its toggle, as before. SwiftUI and Compose
open their drawer the same way.
