---
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
'@polymorph/recipes': patch
---

`ToggleGroup` is a new member: a row of chips any number of which may be on at once, applied
immediately, for filter chips over a list ("Open", "Mine", "Overdue") or the days a schedule
repeats on. Give it `options`, a `label` that names the group, and `value` and `onChange` (a list
of the values that are on, in options order). A chip that is on shows a check as well as the
accent colour, and the chips wrap at a phone's width. Use SegmentedControl when exactly one value
is always held, and CheckboxGroup when the choices answer a form's question.
