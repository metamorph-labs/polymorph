---
'@polymorph/engine': patch
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
'@polymorph/tools': patch
'@polymorph/mcp': patch
---

The layout measure reports `page-edge`: a member that draws a box, or a line of text, whose left
or right edge lies against the window, or against the inside of the page's `main` region where that
region paints, with no inset. AppShell's content region is such a region, so a screen composed
straight from controls under `contentLayout="full"` is reported against the rail's edge and the
window's. A bar across the region, an overlay and a region that pans are not reported.
`render_screen` and `measureLayout` from `@polymorph/engine/testing` return it.

In development, AppShell warns once when its `full` content region holds such a screen and no page
archetype, and names `contentLayout="page"` as the fix (`watchContentInset`).
