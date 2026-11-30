---
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
---

`FormField` gives its label an id for every kind of control and names a field control with it
through `aria-labelledby`, unless the control is named already. A `NumberInput` in a `FormField`
no longer logs React Aria's missing-label warning, and its steppers are named with the field's
label ("Increase Seats").
