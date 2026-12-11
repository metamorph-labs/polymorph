---
'@polymorph/engine': patch
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
---

A streaming Markdown reply parses only its open tail. `parseMarkdown(text, { reuse: true })` keeps
the closed blocks of an earlier parse whose text the new text extends and parses from the last
block boundary on, and returns the same block objects for the blocks it kept, so a renderer draws
only the blocks that changed. The result equals a whole parse of the same text. Markdown on every
web renderer parses this way.
