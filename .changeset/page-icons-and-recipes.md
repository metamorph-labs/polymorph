---
'@polymorph/engine': patch
'@polymorph/react': patch
'@polymorph/vue': patch
'@polymorph/svelte': patch
'@polymorph/solid': patch
'@polymorph/elements-ui': patch
'@polymorph/tools': patch
---

A page ships the icons and the recipes it uses, and nothing an application writes changes.

- **A build keeps the drawings of the icon roles its code names.** A foundation holds a drawing
  for every house role, about 5 kB of every page that draws one icon. In an application built with
  Vite and the React, Vue, Svelte or Solid packages, `polymorphTheme` now reads each module that
  stays in the build for the roles it names as strings, keeps those drawings in the page's script
  and writes the others into a chunk. A role no module names, one that arrives as data while the
  page runs, fetches that chunk once and draws when it arrives; a fetch that fails is tried twice
  more, further apart, and reports no error. A page rendered on a server holds every glyph in its
  markup, and in React, Vue and Solid a hydration keeps the server's drawing of such a role, with
  no mismatch, until its own arrives. `houseIcons: 'all'` keeps every drawing in the script, for
  an application whose icons mostly arrive as data. A server's build, the dev server, a build
  that bundles the custom elements or the run-time screen, an Angular application and a Next.js
  application hold every drawing, as before. New from `@polymorph/engine`: `iconDrawing`,
  `leftOutIcons`, `iconsLeftOut` and `iconsAwaited`. The Vue and Svelte
  gateways now draw again when a brand set is registered after they drew, as Solid's does.
- **A page with no build fetches the recipes of the members it draws.** `dist/cdn/` gains
  `polymorph-base.css` (the base layer, the host rule and the rules for an element that has not
  rendered, half a kilobyte) and a stylesheet beside each chunk that holds recipes, which the chunk
  loads and waits for before its elements render. A page that links `polymorph-base.css` in place
  of `polymorph.css` loads about 7 kB of CSS for one Button, theme included, where it loaded 61 kB.
  `polymorph.css` is unchanged apart from one custom property, and a page that links it fetches no
  other stylesheet. `polymorph init --framework elements` writes a page that links
  `polymorph-base.css`. A page that loads `polymorph-all.js`, or whose content policy refuses a
  stylesheet a script adds, links `polymorph.css`.
