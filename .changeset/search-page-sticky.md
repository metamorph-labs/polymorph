---
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
'@polymorph/recipes': patch
'@polymorph/native': patch
---

SearchPage takes `stickySearch`. With it, the search landmark, the field with its filters, stays
at the top of the box that scrolls while the results scroll under it, on the page's background,
and a result that takes focus is scrolled into view below it. The root carries
`data-sticky-search` and the measured `--pm-page-search-block`. Without the prop the page is
unchanged. The SwiftUI and Compose SearchPage take the prop and draw nothing for it: the field
scrolls with the page there.
