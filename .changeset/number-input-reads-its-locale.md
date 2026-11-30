---
'@polymorph/engine': patch
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
---

`NumberInput` commits typed or pasted text only when it reads as one whole figure in the field's
locale, on every web renderer. A figure written another locale's way restores the committed number
and reports nothing, where it was read as another number: in American English `1.234,50` reported
1.2345. The Vue, Svelte, Solid, Angular and elements members read the browser's language after
mount, as React Aria does, and read and write the field in that locale when the field has no
`format`, where they read `1,234.50` as 1 and wrote 1234.5 without its grouping. The engine
exports the reading, `readsAsFigure(text, locale, format?)`.
