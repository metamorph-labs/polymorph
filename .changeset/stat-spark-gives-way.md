---
'@polymorph/recipes': patch
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
---

A Stat's spark gives way to its value in a narrow card. Where the value does not fit beside the
spark even at its smallest step, `text.lg`, the spark is not drawn and the value is fitted to the
whole row, where it was scaled down beside the spark until it could not be read (a four-stat
Dashboard at 375 pixels drew its values at about 2 pixels). The spark's wrapper carries
`data-yielded` while it gives way, and it comes back when the card widens. The row keeps its
height, so a row of stats keeps one height. The SwiftUI and Compose Stats are unchanged.
