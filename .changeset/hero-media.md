---
'@polymorph/recipes': patch
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
---

`Hero` takes `media`, one governed member, an Image or a VideoPlayer, drawn with the text. In a
Hero that opens at the start and is at least `48rem` wide, the media sits beside the text on the end
side, the two on equal halves; in a narrower Hero, and in a centred Hero at every width, it sits
under the actions. The Hero answers its own width, not the viewport's. A Hero without `media`
renders as before. The Hero carries `data-media` when it has media.
