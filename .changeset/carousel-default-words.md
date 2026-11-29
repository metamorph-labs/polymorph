---
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
'@polymorph/native': patch
---

Carousel's `previousLabel` and `nextLabel` are optional. Without them the travel Buttons are named
"Previous slide" and "Next slide", the same words on every platform: on iOS and Android they are
`PMStrings.carouselPrevious` and `carouselNext`, which an app translates as it does every
default. A Carousel that passes its own names is unchanged.
