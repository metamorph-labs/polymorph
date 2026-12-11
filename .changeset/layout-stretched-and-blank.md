---
'@polymorph/engine': patch
'@polymorph/tools': patch
---

`measureLayout` from `@polymorph/engine/testing`, and the faults `render_screen` and
`polymorph render` return, report two more faults:

- `stretched-control`: a button or a link drawn as a button that a column stretches past 40rem
  and to more than three times its label's width. A control in a column no wider than 40rem, a
  phone form or a dialog's footer, fills it as before. A control another member draws, a row of
  an Accordion for one, is not measured. Put the control in a column that does not stretch it
  (a `Stack` with `align="start"`, an `Inline`), or in a `Grid` whose columns are its measure.
- `blank-region`: a picture that did not load, a frame whose page has loaded and draws nothing,
  or a member, or an element named as a picture, at least 48px each way that draws no text,
  picture, control or painted box. A frame not yet given its page, and a member that holds a
  live region (an empty ChatThread), are not measured.

`measureBlankRegions()` returns the second fault alone, for a check that reads a page for it
without moving focus.

An outline cut by the page's edge is no longer reported for a control inside a region that pans
along that axis, a tab strip for one: the region scrolls to it, and its own edge is still
measured.
