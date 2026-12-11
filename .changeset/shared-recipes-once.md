---
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid': patch
'@polymorph/engine': patch
'@polymorph/elements-ui': patch
---

An application ships less CSS and less JavaScript, and nothing it writes changes.

- **Each recipe's rules reach an application once.** A recipe that composes from another (the focus
  convention, the motion conventions, Button's recipe under SplitButton's) was published with the
  other's rules written into its own stylesheet, so an application carried one copy for each member
  it imported: the React, Vue and Solid vocabularies' stylesheets held 990 kB of rules of which
  431 kB were distinct. A recipe's stylesheet now holds its own rules, and its module imports the
  stylesheet of each recipe it composes from before its own. The Svelte vocabulary ships its
  recipes compiled (`dist/recipes/`) and the Solid vocabulary's source form (the `solid` condition)
  names the recipes its browser build compiled, so an application that compiles those members no
  longer compiles their recipes. A member's rules follow the rules it composes from, as before. A
  page that also loaded a later member no longer has that member's copy of a shared rule after an
  earlier member's own rules.
- **A page that animates ships the motion values without their prose.** `MOTION_VALUES.patterns`
  from `@polymorph/engine/motion` holds the three numbers the engine reads from the patterns
  (`collapse.modes.resize.snapBelowPx`, `swap.distance`, `swap.overlap`) and no longer the text
  that describes each pattern. About 1.3 kB less on every page with an overlay or a presence.
- **A page with no build fetches the motion engine with the first member that uses it.** The chunk
  every elements page fetches no longer holds it, which is about 5.6 kB less JavaScript for a page
  such as one Button. `useDeparture` is exported from `@polymorph/solid` as before.
