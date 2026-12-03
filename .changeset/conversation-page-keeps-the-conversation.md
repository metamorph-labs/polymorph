---
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
'@polymorph/angular': patch
'@polymorph/recipes': patch
---

ConversationPage keeps its thread and composer when the aside arrives, leaves or moves between
the split and the drawer: a draft the application does not hold, the focus in the composer and
the thread's scroll position stay. The page's body is always a SplitPane, and a SplitPane whose
`end` holds nothing (`null`, `undefined` or a boolean in React, an empty `end` slot elsewhere)
draws its start pane alone, with no separator, filling the split. Its floors are measured again
when the separator arrives. In the Angular foundation, `watchMeasured` compares a watched list
value by value, so an effect that watches several values, one of them read from a slot, runs when
one of them changes and not after every render.
