---
'@polymorph/engine': patch
'@polymorph/react': patch
'@polymorph/vue': patch
'@polymorph/svelte': patch
'@polymorph/solid': patch
---

Adds `motionDuration(name, element?)` to `@polymorph/engine/motion`, re-exported from the React,
Vue, Svelte and Solid `motion` entries beside `prefersReducedMotion`. It returns one duration
class's current value in ms (`'surface'`, `'surfaceExit'`, …), read from its
`--pm-motion-duration-*` token on the element, or on the document's root without one, and 0 at the
`none` temperament, where no theme reaches and where there is no document. A `<Bespoke>` zone uses
it for an animation it starts itself, such as `element.animate`, so the animation follows the
temperament; an Angular zone imports it from `@polymorph/engine/motion`.
