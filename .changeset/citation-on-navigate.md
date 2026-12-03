---
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
'@polymorph/native': patch
'@polymorph/registry': patch
---

`Citation` takes an optional `onNavigate(href)`, the routing seam Link has, for a source inside the
application. Given it, the mark opens in this tab, with no `target`, and a click with the primary
button and no modifier key goes to `onNavigate` with the source's `href` in place of the browser's
navigation; a click that opens a tab or a window stays the browser's. Without it the mark opens
its source in a new tab, as before. Vue listens with `@navigate`, Angular binds `(navigate)`, an
element dispatches `poly-navigate`. On iOS and Android `PMCitationProps` takes `onNavigate`, which
receives the tap in place of opening the address. A React Citation without `onNavigate` stays a
server component.
