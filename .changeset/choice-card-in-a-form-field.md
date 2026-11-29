---
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
'@polymorph/recipes': patch
'@polymorph/native': patch
---

`ChoiceCard` takes `invalid` and `id`, and a `FormField` governs it as it governs `RadioGroup`:
the field's label names the group, its error describes it and marks it invalid, and its `id` is on
the group, so an `ErrorSummary` link to a choice the form refused puts focus on the first card.
An invalid group draws every card that is not chosen in the danger border, on every platform.
