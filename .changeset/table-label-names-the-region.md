---
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/native': patch
---

Table's documentation says which name is which: `caption` is the table's accessible name, and
`label` names the scroll region, which exists only while the columns overflow. On iOS and
Android `label` names the table when it has no `caption`, as before.
