---
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
'@polymorph/recipes': patch
---

A new member, `Listbox`: a list of options that stays open on the page, from which a person
chooses one or, with `multiple`, several. It takes Select's `options`, groups and disabled options
included, holds a value, posts it under `name` and takes a FormField's label. It has one tab stop,
the arrows, Home, End and typeahead to move, Space to choose, Shift for a run and Control or
Command with A for every option. Eight rows show, and the list scrolls inside its box.
