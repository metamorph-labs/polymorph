---
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
'@polymorph/recipes': patch
---

SiteFooter is new: the foot of a public site's pages, with the brand and a short line, columns of
links and a closing row. Each column is a navigation landmark named by its heading, at the level
`headingLevel` sets. The closing row holds a note, the `legal` links and a control at its `end`.
The columns share one row on a wide footer, two on a tablet's width and one on a phone's, and
`onNavigate` routes the brand and every link.
