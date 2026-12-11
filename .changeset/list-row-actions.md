---
'@polymorph/engine': patch
'@polymorph/recipes': patch
'@polymorph/react': patch
'@polymorph/react-ui': patch
'@polymorph/vue': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid': patch
'@polymorph/solid-ui': patch
'@polymorph/angular': patch
'@polymorph/angular-ui': patch
'@polymorph/elements': patch
'@polymorph/elements-ui': patch
'@polymorph/native': patch
---

`List.Item` takes a row's actions: `leadingActions` and `trailingActions`, each a list of
`ListItemAction` (`{ id, label, icon?, tone?, disabled?, onSelect }`), and `actionsLabel`, the
name of the control that lists them (`More actions for <title>` by default). A row with an action
draws a "More actions" menu in its end box, after `trailing`, that lists every action, leading
first. On a touch screen a sideways swipe on the row shows the first three enabled actions of the
edge it uncovers, and a press on one runs it. A full swipe runs nothing. A row without actions
renders as it did. The engine exports the swipe as `attachSwipeActions`, with `swipeTrayActions`,
`listActions` and `runListAction`. An agent reads every row's actions in the List's `actions`
state and runs one with `run`; a `danger` action asks a person first. On a page with no build,
`<poly-list-item>`'s actions without an `onSelect` dispatch `poly-leading-actions-select` and
`poly-trailing-actions-select`, because the row's own `onSelect` is `poly-select`. On iOS the
actions are the platform's swipe actions with a context menu and VoiceOver's actions, and on
Android a swipe shows them, with a long-press menu and TalkBack's actions; neither runs an action
on a full swipe.
