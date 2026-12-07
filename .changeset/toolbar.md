---
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
'@polymorph/recipes': patch
'@polymorph/engine': patch
---

A new member, `Toolbar`: a labelled row of commands that is one tab stop. Use it where a screen
puts a row of Buttons above the thing they act on, such as a document's formatting, a table's
selected rows or an open message. Pass `label` and `items`, each a command with an `id`, a
`label`, an optional `icon` (the command then draws its icon alone), `pressed` for a toggle,
`tone="danger"`, `disabled` and `onSelect`, or `{ kind: 'separator' }` between groups. The arrow
keys, Home and End move between the commands in the reading direction, and the commands that do
not fit the container move into a "More" Menu at the row's end, named by `overflowLabel`. The
engine exports the measure every renderer uses, `toolbarFit` and `watchToolbarFit`.
