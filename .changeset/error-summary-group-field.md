---
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
---

`ErrorSummary` moves focus into a field whose id is on a group, in every web renderer. A
`DateRangePicker` inside a `FormField` puts the field's id on the group around its segments, and a
group takes no focus, so the summary's link scrolled to the field and left focus on the link. The
link now focuses the field's first control.
