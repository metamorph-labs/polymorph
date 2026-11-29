---
'@polymorph/engine': patch
'@polymorph/react-ui': patch
'@polymorph/vue': patch
'@polymorph/svelte': patch
'@polymorph/solid': patch
'@polymorph/angular': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
---

`PageTransitions`, the provider an application mounts once, takes the application's router:
`onNavigate` in React, Svelte and Solid, `@navigate` in Vue, `(navigate)` in Angular. A member that
routes its clicks and has no `onNavigate` of its own hands a click that would navigate this tab to
it, in place of the browser; a member's own `onNavigate` still wins, and with neither the browser
follows the link. In React every member that routes through the shared click handler reads it
(Link, `AppShell.NavItem`, Card's link, `List.Item`, SectionNav, a Breadcrumbs crumb). In Vue,
Svelte, Solid, Angular and the elements, `AppShell.NavItem` reads it. The engine exports
`provideAppNavigation` and `appNavigation`, through which the provider gives it.
