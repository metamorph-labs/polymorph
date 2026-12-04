---
'@polymorph/recipes': patch
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
---

A `Banner`'s `action` box is one small control tall (`--pm-control-height-sm`, 32px at standard
density) and sets the message's text step, `text.sm`. A `Link` action, which takes the step it
stands in, was drawn in the page's body text beside the smaller message and sat above the centre line the
icon and the dismiss button share; it is now in the message's step on that line. A Button action
is unchanged, because it sets its own height and text.
