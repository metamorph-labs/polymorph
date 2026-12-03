---
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
---

A FormField's label targets a PhoneInput's number with `for`, so a press on the label puts focus
in the number. PhoneInput declares itself a `field` control to FormField (`controlKind`), as Input
does; the label still names the group and the number, and the description and error still reach
the group and both controls. Before, the label named the group by association alone and a press
on it did nothing.
