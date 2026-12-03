---
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
---

Command reports its query. `onQueryChange` (Vue's `@query-change`, Angular's `(queryChange)`,
the element's `poly-query-change`) is called with the field's text as the palette opens, where it
is empty, and on every change after. With `filter={false}`, an application
filters `items` by it, so a palette whose commands the application finds itself now works.
