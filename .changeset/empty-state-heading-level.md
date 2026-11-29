---
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
'@polymorph/native': patch
---

`EmptyState` takes `headingLevel` (2, 3 or 4, default 2), as Card does: the title's element and
the level a screen reader announces, never its look. An empty state inside a section titled at
level 2 takes 3. On iOS it is the heading level VoiceOver reads; Android's headings have no level,
so it is recorded in the member's identifier. An EmptyState without it draws as before.
