---
'@polymorph/recipes': patch
'@polymorph/engine': patch
'@polymorph/theme': patch
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
'@polymorph/tools': patch
---

The base layer and the theme sheets are in the cascade layer `polymorph-base`, so an app's own
stylesheets outweigh them.

`base.css` (every vocabulary's copy, Angular's `@polymorph/angular-ui/base.css`, the copy
`polymorph add` writes and the no-build `polymorph.css`) and every theme sheet (the Vite plugin's,
`theme.css` and `pairings/` from `polymorph add`, `polymorph theme emit`, `installThemeCSS` and the
no-build `themes/*.css`) put their rules in `@layer polymorph-base { … }`. A rule in no layer
outweighs a rule in a layer, whatever its specificity and wherever it loads. Every member's
stylesheet is in no layer, so members look as they did.

- **An app moving to Polymorph one screen at a time** no longer needs a workaround such as
  `html body { … }` or leaving out the base layer: its own rules for `body`, headings, paragraphs,
  lists, `box-sizing`, `::selection` and `color-scheme` win over Polymorph's on the screens not yet
  moved. What those screens leave to the browser's defaults, the base layer still sets.
- **An app whose stylesheets declare cascade layers**, Tailwind's among them, names
  `polymorph-base` before its own, so the base layer stays under all of them whatever loads first:
  `@layer polymorph-base;` above `@import "tailwindcss";`. Without the line, a layer named before
  Polymorph's sheets load loses to the base layer, as it lost to the unlayered base before.
- **An app wholly on Polymorph** sees no change unless the page also loads a stylesheet with rules
  for those elements or for `color-scheme`, such as a library's reset or a page's own `<style>` on
  a page with no build. Such a rule used to lose to the base layer or the theme sheet where it
  loaded first or had a lower specificity, and now wins. Remove the rule, or put it in a layer of
  its own named before `polymorph-base`, to keep Polymorph's value.

A member's title, description, error, hint, list and code block now set their own margin, as
the base layer set them before, so an app's rule for a bare `p`, `h2`, `ul` or `pre` does not
reach them. Each theme sheet is 26 bytes larger.
