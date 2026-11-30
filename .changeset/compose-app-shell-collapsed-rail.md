---
'@polymorph/native': patch
---

Compose: in a collapsed rail, `PMAppShellNavItem` draws its glyph alone, centred at its own size, in
a fill `space.2` in from the rail's edges, and takes touches over the rail's whole width. Its label
is its content description, so TalkBack names the item as it does in the open rail, and its `end`
is read after the name and not drawn, as the web's collapsed item hides its label and `end` from
sight and keeps them for a screen reader. The collapsed rail keeps `space.2` at its sides, as the
web's does. Before, the label had no width in a collapsed rail and Android published no name for
the item, and the glyph was squeezed to a third of its size.

What changes for an existing app: content the app passes in a collapsed rail's `sidebar` or
`sidebarFooter` other than NavItems has 40dp of width where it had 24dp.
