---
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
'@polymorph/recipes': patch
---

SiteHeader is new: the bar at the top of a public site's pages, with the brand linking home, the
site's first-level links and the actions at its end. A link with `items` is a disclosure button
that shows a panel of links under it, and Escape, a press outside or focus leaving the group
closes it. Below a `48rem` header the links move behind one menu button, which opens them in a
Drawer from the start edge; a container query makes the switch, so the first paint is right.
`current` names the page by its id, `sticky` holds the bar at the top of the window, `onNavigate`
routes the brand and every link, and `messages` replaces the words the header writes itself.
