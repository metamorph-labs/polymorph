---
'@polymorph/engine': patch
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
'@polymorph/recipes': patch
'@polymorph/native': patch
---

AppShell takes `compactNavigation`, `'drawer'` or `'bar'`. `'drawer'` is the default and draws what
a phone drew before. `'bar'` draws the NavItems the app already passes in `sidebar` as a bar along
the frame's foot below the drawer breakpoint, in place of the drawer: each item its glyph over its
label, the current one in the selection treatment, its `end` at the glyph's top end. The bar holds
one to five NavItems and no `sidebarFooter`; a rail with more, or with a foot, stays the drawer on a
phone, so no destination and no account control is lost. At frame widths nothing changes. The
root carries `data-bar` while the phone's navigation is the bar. A frame that wants the bar and
has an account in a UserCard foot moves the account to `topbar.trailing`.

On iOS the bar is the system's tab bar (a `TabView` with one tab per NavItem, each tab keeping its
own navigation stack), and on Android Material's `NavigationBar` inside the pairing's Material
bridge. Both platforms now have `AppShell.NavItem` (`PMAppShell.NavItem` in SwiftUI,
`PMAppShellNavItem` in Compose), the rail's row, which is how the bar reads the destinations:
`sidebar` takes NavItems on every platform. A rail of other views keeps working and stays the
drawer.

The engine exports `railFitsBar` and `APP_SHELL_BAR_MOST`, the count every renderer uses.
