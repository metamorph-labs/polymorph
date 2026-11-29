---
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
---

Link, Card's link, `List.Item`, SectionNav and Breadcrumbs route a click through the application's
navigation given to `PageTransitions` in Vue, Svelte, Solid and Angular, and in the elements, which
draw the Solid members, as they do in React and as `AppShell.NavItem` already did: a member with no `navigate` of its own hands a click
that would navigate this tab to the application's router instead of the browser. A member's own
`navigate` still wins, and with neither the browser follows the link. In every renderer, React
included, a crumb chosen from Breadcrumbs' overflow does the same, where it opened the address
before.
