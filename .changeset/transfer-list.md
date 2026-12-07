---
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
'@polymorph/recipes': patch
---

A new member, `TransferList`: two lists side by side, the options not chosen and the chosen ones,
with Add, Add all, Remove and Remove all between them. Each list is a Listbox of several choices,
Enter or a double press moves one option, a move is announced, and the value is reported in
options order. Below a container width of `36rem` the lists stack. It does not filter, reorder
or take a dragged option.
