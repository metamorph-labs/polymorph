---
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
---

`SearchInput` takes `autoFocus`, Input's prop with Input's meaning: the field takes focus as it
mounts, for a surface the person has just opened, such as a search page that stands in for a
command palette. It is never for a field on a page that has just loaded. Without it nothing
changes. The element takes it as the `auto-focus` attribute or the `autoFocus` property.
