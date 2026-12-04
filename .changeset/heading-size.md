---
'@polymorph/recipes': minor
'@polymorph/react-ui': minor
'@polymorph/vue-ui': minor
'@polymorph/svelte-ui': minor
'@polymorph/solid-ui': minor
'@polymorph/angular-ui': minor
'@polymorph/elements-ui': minor
'@polymorph/native': minor
---

`Heading` takes `size`, `'xl'`, `'lg'` or `'md'`, the step it is drawn at where that is not its
level's: `xl` is level 2's (`text.xl`), `lg` level 3's (`text.lg`) and `md` level 4's (`text.md`
at `text.xl`'s weight). The level still decides the element, `<h2>` to `<h4>`, and the page's
outline; the size decides only the drawn step. A section's heading in a narrow column or on a
card is a level 2 drawn at `md`, so an application no longer picks a lower level for its look and
breaks the outline. Without `size` a heading draws as before. A Heading given `size` carries
`data-size` beside its `data-level`.

SwiftUI's `PMHeadingProps` and Compose's take `size` after `id`, and draw the step of the level it
names. `@polymorph/react-ui` exports the `HeadingSize` type, and the `CardSize` type for Card's
`size`.
