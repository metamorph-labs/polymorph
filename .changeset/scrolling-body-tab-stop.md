---
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
'@polymorph/recipes': patch
---

A Dialog's, a Drawer's or a Popover sheet's body that scrolls is a tab stop while it overflows,
a `group` named by the title (by `label` for the Popover), and draws the focus mark inside its
edge. A reader who cannot point now reaches and scrolls a long body that holds no control, which
axe reported as `scrollable-region-focusable`. A body that fits is unchanged.
