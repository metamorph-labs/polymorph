---
'@polymorph/recipes': patch
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
---

`AppShell.NavGroup`'s label carries a NavItem's 1px border, drawn in no colour, so its words
start where a row's glyph and text do: 21px from the rail's edge at standard density, where they
started at 20px.

On a phone, in a window narrower than `30rem`, a `Breadcrumbs` trail in AppShell's topbar draws
the current page alone, so the topbar keeps one row. Before, the trail took the topbar's first row
and the actions a second. The topbar sets `--pm-trail: folded` and Breadcrumbs' recipe answers it;
a trail anywhere else draws every crumb. The leading slot gives up its room before the bar wraps,
down to the menu button and one shortened crumb, and it clips along the line, so words that still
do not fit end at the slot and are not drawn over the actions. The page under the bar draws its
own title and its way back. No prop is added. The SwiftUI and Compose shells are unchanged.
