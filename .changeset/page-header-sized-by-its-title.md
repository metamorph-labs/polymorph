---
'@polymorph/recipes': patch
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
---

`PageHeader`'s text and `DetailPage`'s identity are as wide as their title on one line at
least, and take the room the actions leave. A description, or DetailPage's `meta` row, adds
nothing to that width: it fills the column and wraps there. So:

- The actions keep their place beside a long description, where the description pushed them
  under the title.
- A title that fits beside the actions stays on one line. One that does not takes the whole line,
  and the actions go under it. Before, DetailPage's identity grew from a basis of three of
  `--pm-space-10`, so a title of three words wrapped beside its actions on a page with room for it
  on one line, and a long title wrapped beside them.
- With a description, or a `meta` row, the text column is at least two and a half of
  `--pm-space-10` wide (240px at standard density), or the whole row where that is narrower, so on
  a phone a wide action goes under the text and does not leave the description three words to a
  line. One icon button still fits beside it.

With `titleEdit`, the field opens in the title's own cell: the `<h1>`, clipped to nothing for
the eye and still read by a screen reader, keeps the width it asked for beside the edit control,
and the field fills that width. The header asks for the same width with the field open or closed,
so the actions do not move when the field opens. No prop changes. The SwiftUI and Compose headers
are unchanged.
