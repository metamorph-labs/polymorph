---
'@polymorph/react-ui': patch
'@polymorph/recipes': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
'@polymorph/native': patch
---

`ApprovalCard` takes `tone="neutral"` for an everyday request, such as sending a message or adding
an event. The card is drawn on `bg.subtle` inside `border.default` with a `help` glyph, and keeps
its pending and decided faces and its accent approve Button. On iOS it is `tone: .neutral` and on
Android `tone = PMApprovalCardTone.Neutral`. The default is still `warning`, so an existing card
draws as before.
