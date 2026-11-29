---
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
---

AppShell starts a new page at its top: a new `transitionKey` scrolls the content region, the
frame's scroll container, back to the top, which a router's own scroll restoration cannot reach.
The first page keeps the scroll the browser gave it. An app that scrolled `main` to the top itself
on each page change can drop it.

A window that narrows past the drawer breakpoint now draws the rail closed at once, as the drawer it
has become, instead of showing it over the page while it slides away.
