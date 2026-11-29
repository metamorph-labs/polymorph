---
'@polymorph/engine': patch
'@polymorph/mcp': patch
'@polymorph/tools': patch
---

`@polymorph/engine/testing` exports `measureLayout`, the layout measure `pnpm layout` and
`render_screen` run. A screen test in Vitest's browser mode calls it in the page it rendered
into, at the window it set with `page.viewport`, and gets the page's layout faults: a page or
region that scrolls sideways, text a box cuts, a control a box hides, a small control beside
another, two members that touch, a focus mark that cannot be seen. `docs/consuming.md`, "Layout
faults", has an example.

The measure reports a new fault, `broken-figure`: a number, with its sign, currency or unit, laid
over more than one line. `render_screen` reports it too. A screen that answered with no fault can
now answer with one where a member breaks a figure too wide for it.
