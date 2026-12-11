---
'@polymorph/engine': patch
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
---

Every member that routes its clicks through `onNavigate` (Link, `AppShell.NavItem`, Breadcrumbs,
SectionNav, a linked Card, Citation and the others) asks one test in every web renderer: a click
with the primary button and no modifier key, on a link that opens in this tab (no `target`, or
`_self`), that no other handler has taken. A click on a link with another `target`, such as
`_blank`, stays the browser's in the Vue, Svelte, Solid, Angular and element members too, as it
already did in React's. The engine exports the test as `clickNavigatesHere(event)`.
