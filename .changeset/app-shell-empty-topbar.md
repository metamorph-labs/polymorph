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

AppShell no longer draws a topbar that holds nothing. The page draws its title, and the topbar
holds the app's `leading` and `trailing` slots and the drawer's `menu` button. A frame given no
`topbar` slot now draws no band across its top at frame widths with the rail, and on a phone with
the bar: the content region starts at the frame's top. With `navigation="top"` the topbar is drawn
as before, because it continues the navigation's row, and on a phone with the drawer it is drawn
for its `menu` button.

What changes for an existing app: a frame that passes no `topbar` at all loses the empty 56px band
at desktop widths, so its pages start 56px higher. A frame that wants the band back passes what
belongs in it (a search field, Breadcrumbs, the account). The topbar's grid row is now `auto` and
the topbar carries the `--pm-shell-topbar-height` minimum itself, so a drawn topbar is the same
height as before.

On iOS the navigation bar of the tab bar's root page is hidden when the topbar holds no slot, and
on Android the topbar is not drawn when it holds no slot and has no menu button.
