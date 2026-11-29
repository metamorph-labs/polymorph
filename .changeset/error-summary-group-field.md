---
'@polymorph/react-ui': patch
---

`ErrorSummary` moves focus into a field whose id is on a group. A `DateRangePicker` inside a
`FormField` puts the field's id on the group around its segments, and a group takes no focus, so
the summary's link scrolled to the field and left focus on the link. The link now focuses the
field's first control. The Vue, Svelte, Solid and Angular members and the element still focus only
the element with the id.
