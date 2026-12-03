---
'@polymorph/react-ui': minor
'@polymorph/vue-ui': minor
'@polymorph/svelte-ui': minor
'@polymorph/solid-ui': minor
'@polymorph/angular-ui': minor
'@polymorph/elements-ui': minor
---

A `DataTable` column's `cell` receives the row's index in `data` as a second argument,
`cell(row, index)`, from `0`, for a cell that numbers its rows. A cell that takes the row alone
works as before. In Svelte the snippet takes it as its second parameter
(`{#snippet cell(row, index)}`); in Angular the template reads it from its `args`
(`<ng-template #cell let-row let-args="args">`, `args[1]`). The SwiftUI and Compose tables pass
the row only.
