---
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
'@polymorph/recipes': patch
---

`FeatureGrid` is new: what a product offers, as a grid of short points under a page's `Hero`.
Each feature is a heading at the level `headingLevel` gives and a sentence or two, with an
optional icon above them that a screen reader skips. `columns` is a ceiling of two, three or
four, as on `Grid`. A feature with `href` makes its title a link, which `onNavigate` routes.
