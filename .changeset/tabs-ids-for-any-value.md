---
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
---

A Tabs value may be any text. A value with a space made a tab's id and its `aria-controls` hold
the space, so the tab named its panel by two ids, neither of them the panel's. Each id now holds
the value written as an id part, and `value`, `defaultValue` and `onChange` still give and
receive the application's own value.
